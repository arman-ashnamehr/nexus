import "server-only";

import type {
  ApprovalDecision,
  ApprovalRequest,
  ApprovalStatus,
} from "@/lib/ai/approvals/approval-types";

type CreateApprovalInput = Pick<
  ApprovalRequest,
  "sdkApprovalId" | "executionId" | "toolCallId" | "toolName" | "signature"
>;

// Temporary process-local storage. This is not durable or production persistence.
const approvals = new Map<string, ApprovalRequest>();

function copyApproval(approval: ApprovalRequest): ApprovalRequest {
  return {
    ...approval,
    requestedAt: new Date(approval.requestedAt),
    decidedAt: approval.decidedAt ? new Date(approval.decidedAt) : null,
  };
}

export function createApprovalRequest(
  input: CreateApprovalInput,
): ApprovalRequest {
  const approval: ApprovalRequest = {
    ...input,
    id: crypto.randomUUID(),
    status: "pending",
    requestedAt: new Date(),
    decidedAt: null,
    decidedBy: null,
  };

  approvals.set(approval.id, approval);
  return copyApproval(approval);
}

export function findApprovalById(id: string): ApprovalRequest | null {
  const approval = approvals.get(id);
  return approval ? copyApproval(approval) : null;
}

export function removeApprovalRequest(id: string): boolean {
  return approvals.delete(id);
}

export function findApprovalsByExecutionId(
  executionId: string,
): ApprovalRequest[] {
  return [...approvals.values()]
    .filter((approval) => approval.executionId === executionId)
    .map(copyApproval);
}

export function recordApprovalDecision(
  id: string,
  decision: ApprovalDecision,
  decidedBy: string | null,
): ApprovalRequest | null {
  const approval = approvals.get(id);

  if (!approval || approval.status !== "pending") {
    return null;
  }

  const updatedApproval: ApprovalRequest = {
    ...approval,
    status: decision,
    decidedAt: new Date(),
    decidedBy,
  };

  approvals.set(id, updatedApproval);
  return copyApproval(updatedApproval);
}

export function updateApprovalStatus(
  id: string,
  status: Extract<ApprovalStatus, "expired" | "cancelled">,
): ApprovalRequest | null {
  const approval = approvals.get(id);

  if (!approval || approval.status !== "pending") {
    return null;
  }

  const updatedApproval: ApprovalRequest = {
    ...approval,
    status,
    decidedAt: new Date(),
  };

  approvals.set(id, updatedApproval);
  return copyApproval(updatedApproval);
}
