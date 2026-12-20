import { z } from "zod";

import { decideApproval } from "@/lib/ai/approvals/approval-manager";
import {
  findApprovalById,
  findApprovalsByExecutionId,
  createApprovalRequest,
  removeApprovalRequest,
} from "@/lib/ai/approvals/approval-repository";
import { resumeProjectAssistant } from "@/lib/ai/agents/resume-project-assistant";
import {
  claimExecutionForResumption,
  clearContinuationContext,
  findExecutionRecordById,
  saveContinuationContext,
  updateExecutionState,
} from "@/lib/ai/executions/execution-repository";
import {
  markExecutionCompleted,
  markExecutionFailed,
  markExecutionWaitingForApproval,
  normalizeExecutionSteps,
} from "@/lib/ai/executions/execution-state";
import type { ModelMessage } from "ai";

const approvalIdSchema = z.uuid();
const approvalDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

function getOutstandingApprovalIds(messages: ModelMessage[]): Set<string> {
  const requested = new Set<string>();
  const responded = new Set<string>();

  for (const message of messages) {
    if (message.role !== "assistant" && message.role !== "tool") {
      continue;
    }

    const content: unknown = message.content;
    if (!Array.isArray(content)) {
      continue;
    }

    for (const part of content) {
      if (typeof part !== "object" || part === null || !("type" in part)) {
        continue;
      }

      const expectedType =
        message.role === "assistant"
          ? "tool-approval-request"
          : "tool-approval-response";

      if (
        part.type !== expectedType ||
        !("approvalId" in part) ||
        typeof part.approvalId !== "string"
      ) {
        continue;
      }

      if (message.role === "assistant") {
        requested.add(part.approvalId);
      } else {
        responded.add(part.approvalId);
      }
    }
  }

  return new Set([...requested].filter((id) => !responded.has(id)));
}

function publicApproval(approval: {
  id: string;
  toolName: string;
  toolCallId: string;
  status: string;
  requestedAt: Date;
  decidedAt: Date | null;
}) {
  return {
    id: approval.id,
    toolName: approval.toolName,
    toolCallId: approval.toolCallId,
    status: approval.status,
    requestedAt: approval.requestedAt,
    decidedAt: approval.decidedAt,
  };
}

function publicExecution(state: {
  id: string;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  steps: unknown[];
  error: string | null;
}) {
  return {
    id: state.id,
    status: state.status,
    startedAt: state.startedAt,
    completedAt: state.completedAt,
    steps: state.steps,
    error: state.error,
  };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ approvalId: string }> },
) {
  const { approvalId } = await params;
  const idValidation = approvalIdSchema.safeParse(approvalId);

  if (!idValidation.success) {
    return Response.json({ error: "Invalid approval ID." }, { status: 400 });
  }

  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const validation = approvalDecisionSchema.safeParse(payload);

  if (!validation.success) {
    return Response.json(
      {
        error: "Invalid approval decision.",
        details: validation.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  try {
    const pendingApproval = findApprovalById(approvalId);

    if (pendingApproval?.status === "pending") {
      const executionRecord = findExecutionRecordById(
        pendingApproval.executionId,
      );

      if (
        !executionRecord ||
        executionRecord.state.status !== "waiting_for_approval" ||
        !executionRecord.continuationContext
      ) {
        return Response.json(
          { error: "Execution is not available to resume." },
          { status: 409 },
        );
      }
    }

    const result = decideApproval(approvalId, validation.data.decision);

    switch (result.outcome) {
      case "recorded":
        {
          const relatedApprovals = findApprovalsByExecutionId(
            result.approval.executionId,
          );
          const pendingApprovals = relatedApprovals.filter(
            (approval) => approval.status === "pending",
          );

          if (pendingApprovals.length > 0) {
            return Response.json({
              approval: publicApproval(result.approval),
              pendingApprovals: pendingApprovals.map(publicApproval),
            });
          }

          const claimed = claimExecutionForResumption(result.approval.executionId);
          if (!claimed || !claimed.continuationContext) {
            return Response.json(
              { error: "Execution is not available to resume." },
              { status: 409 },
            );
          }

          const createdApprovalIds: string[] = [];
          let execution = claimed.state;

          try {
            const outstandingIds = getOutstandingApprovalIds(
              claimed.continuationContext.messages,
            );
            const roundApprovals = relatedApprovals.filter((approval) =>
              outstandingIds.has(approval.sdkApprovalId),
            );

            if (
              outstandingIds.size === 0 ||
              roundApprovals.length !== outstandingIds.size ||
              roundApprovals.some((approval) => approval.status === "pending")
            ) {
              throw new Error("Approval round is inconsistent.");
            }

            const resumed = await resumeProjectAssistant({
              messages: claimed.continuationContext.messages,
              decisions: roundApprovals.map((approval) => ({
                sdkApprovalId: approval.sdkApprovalId,
                approved: approval.status === "approved",
                ...(approval.status === "rejected"
                  ? { reason: "The tool request was rejected." }
                  : {}),
              })),
            });
            const manualRequests = resumed.result.content.filter(
              (part) => part.type === "tool-approval-request" && !part.isAutomatic,
            );
            const steps = normalizeExecutionSteps(resumed.result.steps);

            if (manualRequests.length > 0) {
              const nextRound = manualRequests.map((requestPart) => {
                if (requestPart.type !== "tool-approval-request") {
                  throw new Error("Unexpected approval result type.");
                }
                const call = resumed.result.content.find(
                  (part) =>
                    part.type === "tool-call" &&
                    part.toolCallId === requestPart.toolCall.toolCallId,
                );
                if (!call || call.type !== "tool-call") {
                  throw new Error("Approval request has no matching tool call.");
                }
                return {
                  sdkApprovalId: requestPart.approvalId,
                  toolCallId: call.toolCallId,
                  toolName: call.toolName,
                  signature: requestPart.signature ?? null,
                };
              });

              const newApprovals = nextRound.map((input) => {
                const approval = createApprovalRequest({
                  ...input,
                  executionId: execution.id,
                });
                createdApprovalIds.push(approval.id);
                return approval;
              });
              execution = markExecutionWaitingForApproval(execution, steps);
              if (
                !saveContinuationContext(execution.id, { messages: resumed.messages }) ||
                !updateExecutionState(execution.id, execution)
              ) {
                throw new Error("Unable to persist resumed execution.");
              }
              return Response.json({
                execution: publicExecution(execution),
                pendingApprovals: newApprovals.map(publicApproval),
              });
            }

            execution = markExecutionCompleted(execution, steps);
            if (
              !saveContinuationContext(execution.id, { messages: resumed.messages }) ||
              !updateExecutionState(execution.id, execution)
            ) {
              throw new Error("Unable to persist resumed execution.");
            }
            return Response.json({
              answer: resumed.result.text,
              execution: publicExecution(execution),
            });
          } catch {
            for (const id of createdApprovalIds) removeApprovalRequest(id);
            clearContinuationContext(execution.id);
            execution = markExecutionFailed(
              execution,
              "Unable to resume the project assistant.",
            );
            updateExecutionState(execution.id, execution);
            return Response.json(
              { error: execution.error, execution: publicExecution(execution) },
              { status: 500 },
            );
          }
        }
      case "not_found":
        return Response.json({ error: "Approval request not found." }, { status: 404 });
      case "already_decided":
        return Response.json(
          { error: "Approval request is no longer pending." },
          { status: 409 },
        );
      case "invalid_decision":
        return Response.json({ error: "Invalid approval decision." }, { status: 400 });
    }
  } catch {
    return Response.json(
      { error: "Unable to record the approval decision." },
      { status: 500 },
    );
  }
}
