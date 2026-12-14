import "server-only";

import { tool } from "ai";
import { z } from "zod";

const projectDetailsInputSchema = z.object({
  projectId: z
    .string()
    .trim()
    .min(1, "Project ID is required.")
    .max(100, "Project ID must not exceed 100 characters.")
    .describe("The ID of the sample project to look up."),
});

const projectDetailsOutputSchema = z.union([
  z.object({
    source: z.literal("sample_demo_data"),
    found: z.literal(true),
    project: z.object({
      projectId: z.string(),
      name: z.string(),
      description: z.string(),
      status: z.string(),
      createdAt: z.string(),
    }),
  }),
  z.object({
    source: z.literal("sample_demo_data"),
    found: z.literal(false),
    projectId: z.string(),
    message: z.string(),
  }),
  z.object({
    source: z.literal("sample_demo_data"),
    found: z.literal(false),
    error: z.literal("execution_failed"),
    message: z.string(),
  }),
]);

// This in-memory data is for demonstration only. It is not TaskFlow data and
// is not loaded from a database.
const sampleProjects = [
  {
    projectId: "project-demo-001",
    name: "Website Refresh",
    description: "A sample project to demonstrate read-only project lookup.",
    status: "in_progress",
    createdAt: "2026-01-15T09:00:00.000Z",
  },
] as const;

export const getProjectDetails = tool({
  description:
    "Look up the details of a project by its project ID when the user asks " +
    "about a specific project's name, description, status, or creation date. " +
    "This tool reads only the built-in sample/demo project data; it does not " +
    "access TaskFlow or a real project database. If the user has not provided " +
    "an ID, ask for it before calling this tool.",
  inputSchema: projectDetailsInputSchema,
  outputSchema: projectDetailsOutputSchema,
  execute: ({ projectId }) => {
    try {
      const project = sampleProjects.find(
        (sampleProject) => sampleProject.projectId === projectId,
      );

      if (!project) {
        return {
          source: "sample_demo_data" as const,
          found: false as const,
          projectId,
          message: `No sample project was found with ID "${projectId}".`,
        };
      }

      return {
        source: "sample_demo_data" as const,
        found: true as const,
        project,
      };
    } catch {
      return {
        source: "sample_demo_data" as const,
        found: false as const,
        error: "execution_failed" as const,
        message: "Project details could not be retrieved. Please try again.",
      };
    }
  },
});
