import { ResolutionPresetId } from '../types/library';

export interface PendingBatchFile {
  uri: string;
  name: string;
}

export interface PendingBatch {
  files: PendingBatchFile[];
  resolution: ResolutionPresetId;
}

let pendingBatch: PendingBatch | null = null;

export function setPendingBatch(batch: PendingBatch) {
  pendingBatch = batch;
}

/** Reads and clears the pending batch — meant to be consumed exactly once by the batch screen. */
export function takePendingBatch(): PendingBatch | null {
  const batch = pendingBatch;
  pendingBatch = null;
  return batch;
}
