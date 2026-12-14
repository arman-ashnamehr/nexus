import { generateText, stepCountIs } from "ai";
import { z } from "zod";

import { chatModel } from "@/lib/ai/providers/openai";
import { projectTools } from "@/lib/ai/tools";
import { evaluateToolExecution } from "@/lib/ai/tools/execution-policy";

const projectInfoRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Question must be at least 3 characters long.")
    .max(1000, "Question must not exceed 1000 characters."),
});

export async function POST(request: Request) {
  console.log("request", Request);
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const validationResult = projectInfoRequestSchema.safeParse(payload);

  if (!validationResult.success) {
    return Response.json(
      {
        error: "Invalid question.",
        details: validationResult.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  try {
    const result = await generateText({
      model: chatModel,
      instructions:
        "You are Nexus, a project management assistant. " +
        "Use getProjectDetails when the user asks about a specific project and provides its ID. " +
        "Do not invent project details. Clearly explain when a project is not found. " +
        "Clearly identify sample/demo data as demonstration data. " +
        "Do not claim access to TaskFlow or real project databases.",
      prompt: validationResult.data.question,
      tools: projectTools,
      toolApproval: ({ toolCall }) => evaluateToolExecution(toolCall.toolName),
      stopWhen: stepCountIs(3),
    });

    return Response.json({ answer: result.text });
  } catch {
    return Response.json(
      { error: "Unable to generate a project information answer." },
      { status: 500 },
    );
  }
}
