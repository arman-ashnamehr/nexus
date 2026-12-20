import "server-only";

import { getProjectDetails } from "@/lib/ai/tools/projects/get-project-details";
import { createTask } from "@/lib/ai/tools/tasks/create-task";

export const projectTools = {
  getProjectDetails,
  createTask,
};
