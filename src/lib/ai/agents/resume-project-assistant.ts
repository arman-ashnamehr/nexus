import "server-only";

import type { ModelMessage, ToolApprovalResponse } from "ai";

import { projectAssistant } from "@/lib/ai/agents/project-assistant";

type ResumeProjectAssistantInput = {
  messages: ModelMessage[];
  decisions: Array<{
    sdkApprovalId: string;
    approved: boolean;
    reason?: string;
  }>;
};

export async function resumeProjectAssistant({
  messages,
  decisions,
}: ResumeProjectAssistantInput) {
  const approvalResponses: ToolApprovalResponse[] = decisions.map(
    ({ sdkApprovalId, approved, reason }) => ({
      type: "tool-approval-response",
      approvalId: sdkApprovalId,
      approved,
      ...(reason === undefined ? {} : { reason }),
    }),
  );

  const resumedMessages: ModelMessage[] = [
    ...messages,
    { role: "tool", content: approvalResponses },
  ];

  const result = await projectAssistant.generate({ messages: resumedMessages });

  return {
    result,
    messages: [...resumedMessages, ...result.responseMessages],
  };
}
