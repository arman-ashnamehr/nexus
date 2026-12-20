import { z } from "zod";
import type { ModelMessage } from "ai";

import { projectAssistant } from "@/lib/ai/agents/project-assistant";
import {
  createApprovalRequest,
  removeApprovalRequest,
} from "@/lib/ai/approvals/approval-repository";
import {
  createExecution,
  markExecutionCompleted,
  markExecutionFailed,
  markExecutionRunning,
  markExecutionWaitingForApproval,
  normalizeExecutionSteps,
} from "@/lib/ai/executions/execution-state";
import {
  clearContinuationContext,
  createExecutionRecord,
  saveContinuationContext,
  updateExecutionState,
} from "@/lib/ai/executions/execution-repository";

const projectAssistantRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Question must be at least 3 characters long.")
    .max(1000, "Question must not exceed 1000 characters."),
});

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const validationResult = projectAssistantRequestSchema.safeParse(payload);

  if (!validationResult.success) {
    return Response.json(
      {
        error: "Invalid question.",
        details: validationResult.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  let execution = markExecutionRunning(createExecution());
  const initialMessages: ModelMessage[] = [
    { role: "user", content: validationResult.data.question },
  ];
  const createdApprovalIds: string[] = [];
  let executionStored = false;

  try {
    createExecutionRecord(execution, { messages: initialMessages });
    executionStored = true;

    const result = await projectAssistant.generate({ messages: initialMessages });
    const manualApprovalRequests = result.content.filter(
      (part) => part.type === "tool-approval-request" && !part.isAutomatic,
    );
    const steps = normalizeExecutionSteps(result.steps);
    const continuationMessages: ModelMessage[] = [
      ...initialMessages,
      ...result.responseMessages,
    ];

    if (manualApprovalRequests.length > 0) {
      const approvalsToCreate = manualApprovalRequests.map((approvalRequest) => {
        if (approvalRequest.type !== "tool-approval-request") {
          throw new Error("Unexpected approval result type.");
        }

        const approvalToolCallId = approvalRequest.toolCall.toolCallId;
        const matchingToolCall = result.content.find(
          (part) =>
            part.type === "tool-call" &&
            part.toolCallId === approvalToolCallId,
        );

        if (!matchingToolCall || matchingToolCall.type !== "tool-call") {
          throw new Error("Approval request has no matching tool call.");
        }

        return {
          sdkApprovalId: approvalRequest.approvalId,
          toolCallId: matchingToolCall.toolCallId,
          toolName: matchingToolCall.toolName,
          signature: approvalRequest.signature ?? null,
        };
      });

      if (!saveContinuationContext(execution.id, { messages: continuationMessages })) {
        throw new Error("Execution record was not available to save continuation.");
      }

      const publicApprovals = approvalsToCreate.map((approvalInput) => {
        const approval = createApprovalRequest({
          ...approvalInput,
          executionId: execution.id,
        });
        createdApprovalIds.push(approval.id);

        return {
          id: approval.id,
          toolName: approval.toolName,
          status: approval.status,
          requestedAt: approval.requestedAt,
          toolCallId: approval.toolCallId,
        };
      });

      execution = markExecutionWaitingForApproval(execution, steps);

      if (!updateExecutionState(execution.id, execution)) {
        throw new Error("Execution record was not available to update.");
      }

      return Response.json({
        execution: {
          id: execution.id,
          status: execution.status,
          startedAt: execution.startedAt,
          completedAt: execution.completedAt,
          steps: execution.steps,
          error: execution.error,
        },
        pendingApprovals: publicApprovals,
      });
    }

    execution = markExecutionCompleted(execution, steps);

    if (!saveContinuationContext(execution.id, { messages: continuationMessages })) {
      throw new Error("Execution record was not available to save continuation.");
    }
    if (!updateExecutionState(execution.id, execution)) {
      throw new Error("Execution record was not available to update.");
    }

    return Response.json({
      answer: result.text,
      execution: {
        id: execution.id,
        status: execution.status,
        startedAt: execution.startedAt,
        completedAt: execution.completedAt,
        steps: execution.steps,
        error: execution.error,
      },
    });
  } catch {
    for (const approvalId of createdApprovalIds) {
      removeApprovalRequest(approvalId);
    }

    if (executionStored) {
      clearContinuationContext(execution.id);
    }

    execution = markExecutionFailed(
      execution,
      "Unable to generate a project assistant response.",
    );

    if (executionStored) {
      updateExecutionState(execution.id, execution);
    }

    return Response.json(
      {
        error: execution.error,
        execution,
      },
      { status: 500 },
    );
  }
}
