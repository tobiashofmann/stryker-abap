// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { MemoryFile, type Issue } from '@abaplint/core';
import { AbapProject, type AbapVersion } from '../parser/abap-project.js';
import type { AbapSourceFile } from '../source.js';

/** One variant to check: the base text of a file with `insert` in place of `start`…`end`. */
export interface VariantTask {
  /** Object type and name, e.g. `CLAS`, `ZCL_X` */
  readonly type: string;
  readonly name: string;
  /** File of the object that changes */
  readonly path: string;
  readonly start: number;
  readonly end: number;
  readonly insert: string;
}

/** What the variant check needs: the project, the base text of every changed file, and the variants. */
export interface VariantJob {
  readonly files: readonly AbapSourceFile[];
  readonly dependencies: readonly AbapSourceFile[];
  /** ABAP version of the check, see `AbapProjectOptions` */
  readonly version?: AbapVersion;
  readonly bases: Readonly<Record<string, string>>;
  readonly tasks: readonly VariantTask[];
}

/** A batch of tasks for a worker, from position `offset` of the job's tasks. */
export interface VariantBatch {
  readonly offset: number;
  readonly tasks: readonly VariantTask[];
}

/** The issues of a batch, one entry per task. */
export interface VariantBatchResult {
  readonly offset: number;
  readonly issues: string[][];
}

/** Tasks per batch: small enough that fast and slow cores finish together, large enough to keep messages rare. */
const BATCH_SIZE = 8;

/** Fewer variants than this per worker do not pay for parsing the project once more. */
const MIN_TASKS_PER_WORKER = 40;

/** The worker script; missing when the engine runs from its TypeScript sources (tests), then all runs in one thread. */
const WORKER_FILE = new URL('./variant-worker.js', import.meta.url);

/** Syntax check of single files of a project with abaplint (`parser_error`, `check_syntax`). */
export class Validator {
  private readonly project: AbapProject;
  private readonly originals = new Map<string, string>();

  constructor(files: readonly AbapSourceFile[], dependencies: readonly AbapSourceFile[], version?: AbapVersion) {
    this.project = AbapProject.fromFiles([...files, ...dependencies], version === undefined ? {} : { version });
    for (const f of files) {
      this.originals.set(f.path, f.content);
    }
  }

  issuesOf(type: string, name: string, path: string, text: string): string[] {
    this.update(path, text);
    return this.issues(type, name);
  }

  update(path: string, text: string): void {
    this.project.registry.updateFile(new MemoryFile(path, text));
  }

  restore(path: string): void {
    this.update(path, this.originals.get(path) ?? '');
  }

  /** The issues of an object as it is now. */
  issues(type: string, name: string): string[] {
    return this.findIssues(type, name).map((i) => `${i.getKey()} ${i.getMessage()}`);
  }

  /** Like {@link issues}, with the positions. */
  findIssues(type: string, name: string): readonly Issue[] {
    const current = this.project.registry.getObject(type, name);
    return current === undefined ? [] : this.project.registry.findIssuesObject(current);
  }
}

/**
 * The issues of each variant, in task order. Each check replaces the whole file, so the order of the checks does
 * not change the result; a file is restored before another file of the project is checked, and at the end.
 */
export function checkVariants(
  validator: Validator,
  bases: Readonly<Record<string, string>>,
  tasks: readonly VariantTask[],
): string[][] {
  const checker = new VariantChecker(validator, bases);
  const results = checker.check(tasks);
  checker.restore();
  return results;
}

/**
 * Checks variants one after the other and keeps the last changed file until a variant of another file comes, so a
 * worker can take batch after batch without restoring in between.
 */
export class VariantChecker {
  private changed: string | undefined;

  constructor(
    private readonly validator: Validator,
    private readonly bases: Readonly<Record<string, string>>,
  ) {}

  check(tasks: readonly VariantTask[]): string[][] {
    return tasks.map((task) => {
      if (this.changed !== undefined && this.changed !== task.path) {
        this.validator.restore(this.changed);
      }
      this.changed = task.path;
      const base = this.bases[task.path]!;
      const text = base.slice(0, task.start) + task.insert + base.slice(task.end);
      return this.validator.issuesOf(task.type, task.name, task.path, text);
    });
  }

  restore(): void {
    if (this.changed !== undefined) {
      this.validator.restore(this.changed);
      this.changed = undefined;
    }
  }
}

/**
 * Default upper limit of worker threads. Each worker holds its own parsed copy of the project (about 0.2–0.3 GB for
 * the fixture), and more than four threads hardly shorten the check: the checks of parallel threads slow each other
 * down (memory bandwidth, garbage collection).
 */
export const DEFAULT_MAX_VARIANT_WORKERS = 4;

/**
 * How many worker threads to use for this many variants: up to one per CPU core (`os.availableParallelism()`) and at
 * most {@link DEFAULT_MAX_VARIANT_WORKERS}, unless `requested` sets the limit; at least {@link MIN_TASKS_PER_WORKER}
 * variants each; 1 means checking in this thread. Also 1 when the worker script does not exist (the engine runs from
 * its TypeScript sources).
 */
export function variantWorkers(tasks: number, requested?: number, workerFile: URL = WORKER_FILE): number {
  if (!existsSync(fileURLToPath(workerFile))) {
    return 1;
  }
  const limit = requested ?? Math.min(availableParallelism(), DEFAULT_MAX_VARIANT_WORKERS);
  return Math.max(1, Math.min(limit, Math.floor(tasks / MIN_TASKS_PER_WORKER)));
}

/**
 * Checks the variants in `workers` worker threads, each with its own copy of the project. The workers take small
 * batches from a queue, so fast and slow cores (performance and efficiency cores) finish at about the same time. The
 * issues come back in task order: the same result as {@link checkVariants} in one thread.
 */
export async function checkVariantsInWorkers(job: VariantJob, workers: number): Promise<string[][]> {
  const results: string[][] = new Array<string[]>(job.tasks.length);
  let next = 0;
  const take = (): VariantBatch | undefined => {
    if (next >= job.tasks.length) {
      return undefined;
    }
    const batch = { offset: next, tasks: job.tasks.slice(next, next + BATCH_SIZE) };
    next += BATCH_SIZE;
    return batch;
  };
  const shared: Omit<VariantJob, 'tasks'> = {
    files: job.files,
    dependencies: job.dependencies,
    bases: job.bases,
    ...(job.version === undefined ? {} : { version: job.version }),
  };
  const started: Worker[] = [];
  const all = Promise.all(
    Array.from(
      { length: Math.min(workers, Math.ceil(job.tasks.length / BATCH_SIZE)) },
      () =>
        new Promise<void>((resolve, reject) => {
          const worker = new Worker(WORKER_FILE, { workerData: shared });
          started.push(worker);
          let finished = false;
          const send = () => {
            const batch = take();
            if (batch === undefined) {
              finished = true;
              void worker.terminate();
              resolve();
            } else {
              worker.postMessage(batch);
            }
          };
          worker.on('message', (result: VariantBatchResult) => {
            result.issues.forEach((issues, i) => (results[result.offset + i] = issues));
            send();
          });
          worker.once('error', reject);
          worker.once('exit', (code) => {
            if (!finished) {
              reject(new Error(`The syntax check worker stopped with exit code ${String(code)}`));
            }
          });
          send();
        }),
    ),
  );
  try {
    await all;
  } catch (error) {
    // One failed worker fails the check; the others would keep the process alive
    await Promise.all(started.map((w) => w.terminate()));
    throw error;
  }
  return results;
}
