// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  MAPPING_FILE,
  TEST_LIST_FILE,
  readMapping,
  readTestList,
  testIdOf,
  type MappedMutant,
} from '@abap/stryker-engine';
import { DEFAULT_JSON_FILE, sourceChange } from '@abap/stryker-plugin';
import type { schema } from '@stryker-mutator/api/core';

export interface ExplainInput {
  readonly projectDir: string;
  /** `abap.workDir` with `mapping.json` and `tests.json` */
  readonly workDir: string;
  /** ABAP report of `abap-json`; default {@link DEFAULT_JSON_FILE} */
  readonly reportFile?: string;
}

/**
 * `stryker-abap explain <id>`: the mutant with this ID (or a unique start of it) from the last `prepare`: mutator,
 * position, the source before and after, and, if the last run wrote an ABAP JSON report, its status and the tests
 * that cover and killed it. Without a report it lists the tests of the mutated object.
 */
export async function explainMutant(id: string, input: ExplainInput): Promise<string> {
  const workDir = path.resolve(input.projectDir, input.workDir);
  const mappingFile = path.join(workDir, MAPPING_FILE);
  if (!existsSync(mappingFile)) {
    throw new Error(`${mappingFile} not found: run "stryker-abap prepare" or "stryker-abap run" first`);
  }
  const mapping = await readMapping(mappingFile);
  const all: { mutant: MappedMutant; kind: 'switch' | 'compileError' | 'ignored'; reason?: string }[] = [
    ...mapping.mutants.map((mutant) => ({ mutant, kind: 'switch' as const })),
    ...mapping.compileErrors.map((mutant) => ({ mutant, kind: 'compileError' as const, reason: mutant.reason })),
    ...mapping.ignored.map((mutant) => ({ mutant, kind: 'ignored' as const, reason: mutant.reason })),
  ];
  const wanted = id.trim().toLowerCase();
  const matches = all.filter((m) => m.mutant.id.startsWith(wanted));
  if (wanted === '' || matches.length === 0) {
    throw new Error(`No mutant with the ID "${id}" in ${mappingFile}`);
  }
  if (matches.length > 1) {
    const list = matches.slice(0, 10).map((m) => `  ${m.mutant.id} ${title(m.mutant)}`);
    throw new Error(`"${id}" fits ${matches.length} mutants; give more of the ID:\n${list.join('\n')}`);
  }
  const { mutant, kind, reason } = matches[0]!;
  const source = readFileSync(path.resolve(input.projectDir, mutant.file), 'utf8');
  const [before, after] = sourceChange(source, {
    location: mutant.range,
    replacement: mutant.replacement,
  } as schema.MutantResult);
  const lines = [
    `Mutant ${mutant.id}: ${title(mutant)}`,
    `${mutant.file}:${mutant.range.start.line}:${mutant.range.start.column}`,
    ...before.map((line) => `-   ${line}`.trimEnd()),
    ...after.map((line) => `+   ${line}`.trimEnd()),
    '',
  ];
  if (kind === 'compileError') {
    return [...lines, `Status: CompileError (not built in: ${reason ?? ''})`, ''].join('\n');
  }
  if (kind === 'ignored') {
    return [...lines, `Status: Ignored (${reason ?? ''})`, ''].join('\n');
  }

  const reportFile = path.resolve(input.projectDir, input.reportFile ?? DEFAULT_JSON_FILE);
  const result = existsSync(reportFile) ? resultOf(reportFile, mutant) : undefined;
  if (result === undefined) {
    const testList = path.join(workDir, TEST_LIST_FILE);
    const tests = existsSync(testList)
      ? (await readTestList(testList)).classes
          .filter((c) => c.objectName === mutant.objectName)
          .flatMap((c) => c.methods.map((m) => testIdOf(c, m)))
      : [];
    return [
      ...lines,
      `No result: ${path.relative(input.projectDir, reportFile)} has none for this mutant. Add the reporter ` +
        `"abap-json" and run "stryker-abap run" to see its status and the tests that cover it.`,
      `Tests of ${mutant.objectName} (${tests.length}):`,
      ...tests.map((t) => `  ${t}`),
      '',
    ].join('\n');
  }
  const { mutant: r, names } = result;
  const killed = new Set(r.killedBy ?? []);
  const covering = r.coveredBy ?? [];
  return [
    ...lines,
    `Status: ${r.status}${r.statusReason === undefined ? '' : ` (${r.statusReason.split('\n')[0]})`}`,
    `Covered by ${covering.length} test(s)${covering.length === 0 ? '' : ':'}`,
    ...covering.map((t) => `  ${names.get(t) ?? t}${killed.has(t) ? '  (killed it)' : ''}`),
    ...[...killed].filter((t) => !covering.includes(t)).map((t) => `  ${names.get(t) ?? t}  (killed it)`),
    `(from ${path.relative(input.projectDir, reportFile)})`,
    '',
  ].join('\n');
}

function title(m: MappedMutant): string {
  return `${m.mutatorName}.${m.operator} in ${m.codeUnit}`;
}

/** The mutant's result in the ABAP JSON report and the names of all tests, by test ID. */
function resultOf(
  file: string,
  mutant: MappedMutant,
): { mutant: schema.MutantResult; names: Map<string, string> } | undefined {
  const report = JSON.parse(readFileSync(file, 'utf8')) as schema.MutationTestResult;
  const result = Object.values(report.files)
    .flatMap((f) => f.mutants)
    .find((m) => m.id === mutant.id);
  if (result === undefined) {
    return undefined;
  }
  const names = new Map(
    Object.values(report.testFiles ?? {}).flatMap((f) => f.tests.map((t): [string, string] => [t.id, t.name])),
  );
  return { mutant: result, names };
}
