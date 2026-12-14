import { z } from "zod";

import { projectAssistant } from "@/lib/ai/agents/project-assistant";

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

  try {
    const result = await projectAssistant.generate({
      prompt: validationResult.data.question,
    });

    return Response.json({ answer: result.text });
  } catch {
    return Response.json(
      { error: "Unable to generate a project assistant response." },
      { status: 500 },
    );
  }
}
