import "server-only";

import {
  findApprovalById,
  recordApprovalDecision,
} from "@/lib/ai/approvals/approval-repository";
import type {
  ApprovalRequest,
} from "@/lib/ai/approvals/approval-types";

export type ApprovalDecisionOutcome =
  | { outcome: "not_found" }
  | { outcome: "already_decided"; approval: ApprovalRequest }
  | { outcome: "invalid_decision" }
  | { outcome: "recorded"; approval: ApprovalRequest };

export function decideApproval(
  approvalId: string,
  decision: unknown,
  decidedBy: string | null = null,
): ApprovalDecisionOutcome {
  const approval = findApprovalById(approvalId);

  if (!approval) {
    return { outcome: "not_found" };
  }

  if (approval.status !== "pending") {
    return { outcome: "already_decided", approval };
  }

  if (decision !== "approved" && decision !== "rejected") {
    return { outcome: "invalid_decision" };
  }

  const updatedApproval = recordApprovalDecision(
    approvalId,
    decision,
    decidedBy,
  );

  if (!updatedApproval) {
    const currentApproval = findApprovalById(approvalId);
    return currentApproval
      ? { outcome: "already_decided", approval: currentApproval }
      : { outcome: "not_found" };
  }

  return { outcome: "recorded", approval: updatedApproval };
}
