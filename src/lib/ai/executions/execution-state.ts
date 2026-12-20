import "server-only";

import type { FinishReason, StepResult, ToolSet } from "ai";

export type ExecutionStatus =
  | "pending"
  | "running"
  | "waiting_for_approval"
  | "completed"
  | "failed";

export type ExecutionStep = {
  stepNumber: number;
  text?: string;
  toolCalls: Array<{
    toolName: string;
    toolCallId: string;
  }>;
  finishReason: FinishReason;
};

export type ExecutionState = {
  id: string;
  status: ExecutionStatus;
  startedAt: Date;
  completedAt: Date | null;
  steps: ExecutionStep[];
  error: string | null;
};

export function createExecution(): ExecutionState {
  return {
    id: crypto.randomUUID(),
    status: "pending",
    startedAt: new Date(),
    completedAt: null,
    steps: [],
    error: null,
  };
}

export function markExecutionRunning(
  execution: ExecutionState,
): ExecutionState {
  return { ...execution, status: "running" };
}

export function markExecutionWaitingForApproval(
  execution: ExecutionState,
  steps: ExecutionStep[],
): ExecutionState {
  return { ...execution, status: "waiting_for_approval", steps };
}

export function markExecutionCompleted(
  execution: ExecutionState,
  steps: ExecutionStep[],
): ExecutionState {
  return {
    ...execution,
    status: "completed",
    completedAt: new Date(),
    steps,
  };
}

export function markExecutionFailed(
  execution: ExecutionState,
  error: string,
): ExecutionState {
  return {
    ...execution,
    status: "failed",
    completedAt: new Date(),
    error,
  };
}

export function normalizeExecutionSteps<T extends ToolSet>(
  steps: readonly StepResult<T>[],
): ExecutionStep[] {
  return steps.map((step) => ({
    stepNumber: step.stepNumber + 1,
    ...(step.text.length > 0 ? { text: step.text } : {}),
    toolCalls: step.toolCalls.map(({ toolName, toolCallId }) => ({
      toolName,
      toolCallId,
    })),
    finishReason: step.finishReason,
  }));
}
