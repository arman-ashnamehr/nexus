import "server-only";

const toolExecutionPolicies = {
  getProjectDetails: {
    enabled: true,
    classification: "read-only",
  },
} as const;

export function evaluateToolExecution(toolName: string) {
  console.log("toolName", toolName);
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

  return {
    type: "denied" as const,
    reason: "No explicit execution policy allows this tool.",
  };
}
