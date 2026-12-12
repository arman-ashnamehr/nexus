import { z } from "zod";

export const projectPlanRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please provide a more detailed project description.")
    .max(2000, "Project description must not exceed 2000 characters."),
});

export type ProjectPlanRequest = z.infer<typeof projectPlanRequestSchema>;

export const projectPlanSchema = z.object({
  projectName: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .describe("The name of the proposed project."),

  summary: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .describe("A concise summary of the project."),

  tasks: z
    .array(
      z.object({
        title: z
          .string()
          .trim()
          .min(1)
          .max(120)
          .describe("A clear, actionable task title."),

        description: z
          .string()
          .trim()
          .min(1)
          .max(500)
          .describe("What needs to be accomplished in this task."),

        priority: z
          .enum(["low", "medium", "high"])
          .describe("The task's priority."),
      }),
    )
    .min(1)
    .max(10),
});

export type ProjectPlan = z.infer<typeof projectPlanSchema>;
