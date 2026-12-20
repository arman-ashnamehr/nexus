import "server-only";

import { tool } from "ai";
import { z } from "zod";

import { createDemoTask } from "@/lib/ai/tasks/task-repository";

const createTaskInputSchema = z.object({
  projectId: z
    .string()
    .trim()
    .min(1, "Project ID is required.")
    .max(100, "Project ID must not exceed 100 characters."),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(200, "Task title must not exceed 200 characters."),
  description: z
    .string()
    .trim()
    .max(1000, "Task description must not exceed 1000 characters.")
    .optional(),
});

const createTaskOutputSchema = z.union([
  z.object({
    source: z.literal("sample_demo_data"),
    created: z.literal(true),
    task: z.object({
      taskId: z.string(),
      projectId: z.string(),
      title: z.string(),
      description: z.string().optional(),
      status: z.literal("todo"),
      createdAt: z.string(),
    }),
  }),
  z.object({
    source: z.literal("sample_demo_data"),
    created: z.literal(false),
    message: z.string(),
  }),
]);

export const createTask = tool({
  description:
    "Create a task in the in-memory sample/demo project data when the user " +
    "requests task creation and provides the required project ID and title. " +
    "Only project-demo-001 is supported. The application handles required approval. " +
    "This does not create a TaskFlow task or write to a real project database.",
  inputSchema: createTaskInputSchema,
  outputSchema: createTaskOutputSchema,
  execute: ({ projectId, title, description }) => {
    const result = createDemoTask({ projectId, title, description });

    return {
      source: "sample_demo_data" as const,
      ...result,
    };
  },
});
