import "server-only";

const toolExecutionPolicies = {
  getProjectDetails: {
    enabled: true,
    classification: "read-only",
  },
  createTask: {
    enabled: true,
    classification: "mutation-requires-user-approval",
  },
} as const;

export function evaluateToolExecution(toolName: string) {
  if (
    toolName === "getProjectDetails" &&
    toolExecutionPolicies.getProjectDetails.enabled &&
    toolExecutionPolicies.getProjectDetails.classification === "read-only"
  ) {
    return {
      type: "approved" as const,
      reason:
        "This read-only demo tool is explicitly enabled by application policy.",
    };
  }

  if (
    toolName === "createTask" &&
    toolExecutionPolicies.createTask.enabled &&
    toolExecutionPolicies.createTask.classification ===
      "mutation-requires-user-approval"
  ) {
    return {
      type: "user-approval" as const,
      reason: "Creating a demo task requires explicit user approval.",
    };
  }

  return {
    type: "denied" as const,
    reason: "No explicit execution policy allows this tool.",
  };
}
