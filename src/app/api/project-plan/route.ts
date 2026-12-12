import { generateText, NoObjectGeneratedError, Output } from "ai";

import {
  projectPlanRequestSchema,
  projectPlanSchema,
} from "@/features/project-plans/project-plan.schema";
import { chatModel } from "@/lib/ai/providers/openai";

export const maxDuration = 30;

export async function POST(request: Request) {
  // 1. Parse the incoming JSON body.
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  // 2. Validate the user's input.
  const validationResult = projectPlanRequestSchema.safeParse(payload);

  if (!validationResult.success) {
    return Response.json(
      {
        error: "Invalid project description.",
        details: validationResult.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  const { description } = validationResult.data;

  try {
    // 3. Generate a structured project plan.
    const result = await generateText({
      model: chatModel,

      instructions:
        "You are Nexus, an experienced project planning assistant. " +
        "Create practical, clear, and actionable project plans. " +
        "Break the project into logical tasks. " +
        "Assign priorities based on importance and dependencies. " +
        "Do not claim that any project or task has actually been created.",

      output: Output.object({
        schema: projectPlanSchema,
        name: "project_plan",
        description:
          "A project plan containing a project summary and actionable tasks.",
      }),

      prompt:
        "Create a project plan based on the following description:\n\n" +
        description,

      maxOutputTokens: 3000,
    });

    // 4. Return the validated structured result.
    return Response.json(result.output);
  } catch (error) {
    // 5. Handle structured-output generation failures.
    if (NoObjectGeneratedError.isInstance(error)) {
      console.error("Nexus failed to generate a valid project plan.", {
        cause: error.cause,
        finishReason: error.finishReason,
      });

      return Response.json(
        {
          error:
            "The AI could not generate a valid project plan. Please try again.",
        },
        { status: 502 },
      );
    }

    // 6. Handle unexpected provider or server errors.
    console.error("Project plan generation failed.", error);

    return Response.json(
      {
        error:
          "An unexpected error occurred while generating the project plan.",
      },
      { status: 500 },
    );
  }
}
