// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { CompileErrorMutation, IgnoredMutation } from '../schemata/generate-schemata.js';
import type { IdentifiedMutation } from '../schemata/mutant-id.js';
import type { SourceRange } from '../source.js';

/** Version of the mapping file format; readers refuse other versions. 2: `ignored`, 3: `statementRange`. */
export const MAPPING_VERSION = 3;

/** Name of the mapping file in the output folder (`.stryker-abap/mapping.json`). */
export const MAPPING_FILE = 'mapping.json';

/**
 * Marker comment after a switch literal in the transpiled code (`true /*stryker-abap:<id>*\/`): the postprocessor
 * writes it, the Ignore plugin `abap-markers` keeps only literals with it.
 */
export const MARKER_PREFIX = 'stryker-abap:';

/** Where a mutant's switch literal is in the transpiled code. */
export interface JsLocation {
  /** Path relative to the output folder, forward slashes */
  readonly file: string;
  /** 1-based */
  readonly line: number;
  /** 0-based, as Babel and Stryker count */
  readonly column: number;
}

/** An ABAP mutant as the reporters need it: where it is in the ABAP source and what it changes. */
export interface MappedMutant {
  readonly id: string;
  readonly file: string;
  readonly objectType: string;
  readonly objectName: string;
  /** The method, form or function module with the mutant, e.g. `ZCL_X=>RUN`, `FORM MAIN` */
  readonly codeUnit: string;
  /** Group, e.g. `EqualityOperator` */
  readonly mutatorName: string;
  /** Operator, e.g. `LessThanBoundary` */
  readonly operator: string;
  readonly scope: 'statement' | 'block';
  readonly range: SourceRange;
  /** The statement with the mutation, for a block body its header */
  readonly statementRange: SourceRange;
  readonly original: string;
  readonly replacement: string;
}

export interface MappedSwitchMutant extends MappedMutant {
  readonly js: JsLocation;
}

export interface MappedCompileError extends MappedMutant {
  readonly reason: string;
}

/** A mutant a `Stryker disable` comment covers, with the reason of the comment. */
export interface MappedIgnored extends MappedMutant {
  readonly reason: string;
}

/** Contents of `.stryker-abap/mapping.json`: JS switch point → ABAP mutant, plus the mutants that were not built in. */
export interface MutantMapping {
  readonly version: typeof MAPPING_VERSION;
  readonly mutants: readonly MappedSwitchMutant[];
  readonly compileErrors: readonly MappedCompileError[];
  /** Mutants covered by `Stryker disable` comments: not built in, reported as `Ignored` */
  readonly ignored: readonly MappedIgnored[];
}

export function toMappedMutant(m: IdentifiedMutation): MappedMutant {
  return {
    id: m.id,
    file: m.file,
    objectType: m.objectType,
    objectName: m.objectName,
    codeUnit: m.codeUnit,
    mutatorName: m.mutatorName,
    operator: m.operator,
    scope: m.scope,
    range: m.range,
    statementRange: m.statementRange,
    original: m.original,
    replacement: m.replacement,
  };
}

export function toMappedCompileError(m: CompileErrorMutation): MappedCompileError {
  return { ...toMappedMutant(m), reason: m.reason };
}

export function toMappedIgnored(m: IgnoredMutation): MappedIgnored {
  return { ...toMappedMutant(m), reason: m.ignoreReason };
}

export async function writeMapping(file: string, mapping: MutantMapping): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(mapping, null, 2) + '\n');
}

export async function readMapping(file: string): Promise<MutantMapping> {
  const mapping = JSON.parse(await readFile(file, 'utf8')) as { version?: unknown };
  if (mapping.version !== MAPPING_VERSION) {
    throw new Error(`${file}: mapping version ${String(mapping.version)}, expected ${MAPPING_VERSION}`);
  }
  return mapping as MutantMapping;
}
