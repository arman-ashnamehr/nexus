import "server-only";

import { stepCountIs, ToolLoopAgent } from "ai";

import { chatModel } from "@/lib/ai/providers/openai";
import { projectTools } from "@/lib/ai/tools";
import { evaluateToolExecution } from "@/lib/ai/tools/execution-policy";

export const projectAssistant = new ToolLoopAgent({
  id: "project-assistant",
  //reuses the configured provider.
  model: chatModel,
  // Instructions describe available behavior; the application policy enforces approval.
  instructions:
    "You are Nexus, a project management assistant for sample/demo data. " +
    "Answer natural-language questions about project information and tasks. " +
    "Use getProjectDetails when the user asks about a specific project and provides its ID. " +
    "When the user requests task creation and provides a project ID and title, call createTask directly without asking for conversational confirmation. " +
    "The application and AI SDK handle the required human approval before execution. " +
    "Do not invent project details. Clearly explain when a project is not found. " +
    "If the user does not provide a project ID, ask them for it instead of guessing. " +
    "Clearly identify sample/demo data as demonstration data. " +
    "Do not claim access to TaskFlow or real project databases. " +
    "Only task creation for project-demo-001 is supported.",
  //projectTools reuses the existing registry.
  tools: projectTools,
  //evaluateToolExecution connects the agent to the existing execution policy.
  toolApproval: ({ toolCall }) => evaluateToolExecution(toolCall.toolName),
  stopWhen: stepCountIs(3),
});
