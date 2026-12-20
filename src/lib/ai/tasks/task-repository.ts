import "server-only";

export type DemoTask = {
  taskId: string;
  projectId: string;
  title: string;
  description?: string;
  status: "todo";
  createdAt: string;
};

const demoProjectId = "project-demo-001";

// Temporary process-local demo storage; tasks are not durable or TaskFlow data.
const tasks = new Map<string, DemoTask>();

export function createDemoTask(input: {
  projectId: string;
  title: string;
  description?: string;
}): { created: true; task: DemoTask } | { created: false; message: string } {
  if (input.projectId !== demoProjectId) {
    return {
      created: false,
      message: `Tasks can only be created for demo project ${demoProjectId}.`,
    };
  }

  const task: DemoTask = {
    taskId: crypto.randomUUID(),
    projectId: input.projectId,
    title: input.title,
    ...(input.description === undefined ?
      {}
    : { description: input.description }),
    status: "todo",
    createdAt: new Date().toISOString(),
  };

  tasks.set(task.taskId, task);
  return { created: true, task: { ...task } };
}
