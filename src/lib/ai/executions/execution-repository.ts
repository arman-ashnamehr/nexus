import "server-only";

import type { ModelMessage } from "ai";

import type { ExecutionState } from "@/lib/ai/executions/execution-state";
import { markExecutionRunning } from "@/lib/ai/executions/execution-state";

export type ExecutionContinuationContext = {
  messages: ModelMessage[];
};

export type ExecutionRecord = {
  state: ExecutionState;
  continuationContext: ExecutionContinuationContext | null;
};

// Temporary process-local storage; records are not durable or production persistence.
const executions = new Map<string, ExecutionRecord>();

function copyRecord(record: ExecutionRecord): ExecutionRecord {
  return structuredClone(record);
}

export function createExecutionRecord(
  state: ExecutionState,
  continuationContext: ExecutionContinuationContext,
): ExecutionRecord {
  const record = copyRecord({ state, continuationContext });
  executions.set(state.id, record);
  return copyRecord(record);
}

export function findExecutionRecordById(id: string): ExecutionRecord | null {
  const record = executions.get(id);
  return record ? copyRecord(record) : null;
}

export function updateExecutionState(
  id: string,
  state: ExecutionState,
): ExecutionRecord | null {
  const record = executions.get(id);

  if (!record || state.id !== id) {
    return null;
  }

  const updatedRecord = copyRecord({ ...record, state });
  executions.set(id, updatedRecord);
  return copyRecord(updatedRecord);
}

export function claimExecutionForResumption(
  id: string,
): ExecutionRecord | null {
  const record = executions.get(id);

  if (!record || record.state.status !== "waiting_for_approval") {
    return null;
  }

  const claimedRecord = copyRecord({
    ...record,
    state: markExecutionRunning(record.state),
  });
  executions.set(id, claimedRecord);
  return copyRecord(claimedRecord);
}

export function saveContinuationContext(
  id: string,
  continuationContext: ExecutionContinuationContext,
): ExecutionRecord | null {
  const record = executions.get(id);

  if (!record) {
    return null;
  }

  const updatedRecord = copyRecord({ ...record, continuationContext });
  executions.set(id, updatedRecord);
  return copyRecord(updatedRecord);
}

export function clearContinuationContext(id: string): ExecutionRecord | null {
  const record = executions.get(id);

  if (!record) {
    return null;
  }

  const updatedRecord = copyRecord({ ...record, continuationContext: null });
  executions.set(id, updatedRecord);
  return copyRecord(updatedRecord);
}

export function removeExecutionRecord(id: string): boolean {
  return executions.delete(id);
}
