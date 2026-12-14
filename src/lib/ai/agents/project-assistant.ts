import "server-only";

import { stepCountIs, ToolLoopAgent } from "ai";

import { chatModel } from "@/lib/ai/providers/openai";
import { projectTools } from "@/lib/ai/tools";
import { evaluateToolExecution } from "@/lib/ai/tools/execution-policy";

export const projectAssistant = new ToolLoopAgent({
  id: "project-assistant",
  //reuses the configured provider.
  model: chatModel,
  //The instructions establish read-only behavior and prohibit invented project details.
  instructions:
    "You are Nexus, a read-only project management assistant. " +
    "Answer natural-language questions about project information. " +
    "Use getProjectDetails when the user asks about a specific project and provides its ID. " +
    "Do not invent project details. Clearly explain when a project is not found. " +
    "If the user does not provide a project ID, ask them for it instead of guessing. " +
    "Clearly identify sample/demo data as demonstration data. " +
    "Do not claim access to TaskFlow or real project databases, and do not claim to make changes.",
  //projectTools reuses the existing registry.
  tools: projectTools,
  //evaluateToolExecution connects the agent to the existing execution policy.
  toolApproval: ({ toolCall }) => evaluateToolExecution(toolCall.toolName),
  stopWhen: stepCountIs(3),
});
