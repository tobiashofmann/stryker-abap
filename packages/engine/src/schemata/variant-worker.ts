// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Worker thread of the parallel variant check (generateSchemataAsync): builds its own copy of the project once, then
// checks batch after batch of variants and posts the issues of each batch back.
import { parentPort, workerData } from 'node:worker_threads';
import {
  Validator,
  VariantChecker,
  type VariantBatch,
  type VariantBatchResult,
  type VariantJob,
} from './variant-check.js';

const job = workerData as Omit<VariantJob, 'tasks'>;
const checker = new VariantChecker(new Validator(job.files, job.dependencies, job.version), job.bases);
parentPort!.on('message', (batch: VariantBatch) => {
  parentPort!.postMessage({ offset: batch.offset, issues: checker.check(batch.tasks) } satisfies VariantBatchResult);
});
