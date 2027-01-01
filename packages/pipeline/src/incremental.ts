// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { MARKER_PREFIX } from '@abap/stryker-engine';

/** Stryker's default for `incrementalFile`, relative to the project. */
export const DEFAULT_INCREMENTAL_FILE = 'reports/stryker-incremental.json';

/** The marker comment right after a switch literal: `true /*stryker-abap:<id>*\/`. */
const MARKER_AFTER = new RegExp(`^\\s*/\\*${MARKER_PREFIX}([0-9a-f]+)\\*/`);

interface IncrementalMutant {
  readonly mutatorName: string;
  readonly location: { readonly end: { readonly line: number; readonly column: number } };
}

interface IncrementalReport {
  readonly files: Record<string, { source: string; mutants: IncrementalMutant[] }>;
}

/**
 * Drops the results of changed ABAP mutants from Stryker's incremental file, so Stryker tests them again.
 *
 * Stryker reuses a result when the code at the mutant's location is unchanged. For a switch point that code is always
 * the literal `true`: the ABAP mutant behind it is only named by the marker comment after it. When an ABAP statement
 * changes, its mutant gets a new ID (the ID hashes the statement), the literal stays `true`, and Stryker would reuse
 * the old result for the new mutant. This keeps a result only if the ID after its literal still exists, which gives
 * the same rule as Stryker's for JavaScript: a mutant is tested again when its own code changed.
 *
 * Returns the number of results dropped; a missing file drops nothing, a damaged one throws.
 */
export async function pruneIncrementalReport(file: string, currentIds: ReadonlySet<string>): Promise<number> {
  if (!existsSync(file)) {
    return 0;
  }
  const report = parseReport(file, await readFile(file, 'utf8'));
  let dropped = 0;
  for (const entry of Object.values(report.files)) {
    const lines = entry.source.split(/\r?\n/);
    const kept = entry.mutants.filter((mutant) => {
      if (mutant.mutatorName !== 'BooleanLiteral') {
        return true;
      }
      const { line, column } = mutant.location.end;
      // Stryker's report locations are 1-based, the end column is exclusive
      const id = MARKER_AFTER.exec(lines[line - 1]?.slice(column - 1) ?? '')?.[1];
      return id === undefined || currentIds.has(id);
    });
    dropped += entry.mutants.length - kept.length;
    entry.mutants = kept;
  }
  if (dropped > 0) {
    await writeFile(file, JSON.stringify(report, null, 2));
  }
  return dropped;
}

function parseReport(file: string, content: string): IncrementalReport {
  let cause: unknown;
  try {
    const report = JSON.parse(content) as Partial<IncrementalReport> | null;
    if (typeof report?.files === 'object' && report.files !== null) {
      return report as IncrementalReport;
    }
  } catch (error) {
    cause = error;
  }
  throw new Error(
    `The incremental file ${file} is damaged, e.g. by a run that was stopped while writing it. ` +
      'Delete it: the next run tests all mutants again and writes a new one',
    { cause },
  );
}
