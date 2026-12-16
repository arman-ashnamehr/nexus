import { z } from "zod";

import { projectAssistant } from "@/lib/ai/agents/project-assistant";
import {
  createExecution,
  markExecutionCompleted,
  markExecutionFailed,
  markExecutionRunning,
  normalizeExecutionSteps,
} from "@/lib/ai/executions/execution-state";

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

  try {
    const result = await projectAssistant.generate({
      prompt: validationResult.data.question,
    });
    execution = markExecutionCompleted(
      execution,
      normalizeExecutionSteps(result.steps),
    );

    return Response.json({ answer: result.text, execution });
  } catch {
    execution = markExecutionFailed(
      execution,
      "Unable to generate a project assistant response.",
    );

    return Response.json(
      {
        error: execution.error,
        execution,
      },
      { status: 500 },
    );
  }
}
