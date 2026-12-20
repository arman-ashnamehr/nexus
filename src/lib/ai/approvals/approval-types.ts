export type ApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "expired"
  | "cancelled";

export type ApprovalDecision = Extract<ApprovalStatus, "approved" | "rejected">;

export type ApprovalRequest = {
  id: string;
  sdkApprovalId: string;
  executionId: string;
  toolCallId: string;
  toolName: string;
  signature: string | null;
  status: ApprovalStatus;
  requestedAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
};
