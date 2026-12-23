// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { TranspileSetup } from './transpile.js';

/** A unit test that does not run (`abap.skipTests`), as in the `skip` list of `abap_transpile.json`. */
export interface SkippedTest {
  /** Object with the test class, e.g. `ZCL_X` */
  readonly object: string;
  /** Local test class */
  readonly class: string;
  /** Test method */
  readonly method: string;
  /** Why; only for readers */
  readonly note?: string;
}

/** What stryker-abap takes over from the `abap_transpile.json` of a project (`abap.transpileConfig`). */
export interface ProjectTranspileConfig {
  /** Options for the transpiler such as `unknownTypes` and `keywords` */
  readonly options: Readonly<Record<string, unknown>>;
  readonly skip: readonly SkippedTest[];
  readonly setup?: TranspileSetup;
  /** Whether `input_filter` and `exclude_filter` keep the file (absolute path) */
  readonly isIncluded: (file: string) => boolean;
}

/** Options stryker-abap sets itself; without them the switch points could not be found. */
const OWN_OPTIONS = ['ignoreSyntaxCheck', 'addFilenames', 'addCommonJS', 'ignoreSourceMap', 'skip', 'setup'];

const NONE: ProjectTranspileConfig = { options: {}, skip: [], isIncluded: () => true };

/**
 * Reads the `abap_transpile.json` with which the project runs its unit tests on Node.js already. The folders and `libs`
 * in it are not used: `sourceDirs`, `dependencyDirs` and `openAbap` say where the code is.
 */
export async function readTranspileConfig(projectDir: string, file?: string): Promise<ProjectTranspileConfig> {
  if (file === undefined) {
    return NONE;
  }
  const absolute = path.resolve(projectDir, file);
  if (!existsSync(absolute)) {
    throw new Error(`abap.transpileConfig: ${absolute} not found`);
  }
  let json: {
    input_filter?: string[];
    exclude_filter?: string[];
    output_folder?: string;
    options?: Record<string, unknown> & { skip?: SkippedTest[]; setup?: TranspileSetup };
  };
  try {
    json = JSON.parse(await readFile(absolute, 'utf8')) as typeof json;
  } catch (error) {
    throw new Error(`abap.transpileConfig: ${file} is no valid JSON: ${(error as Error).message}`, { cause: error });
  }
  const { options = {} } = json;
  const input = (json.input_filter ?? []).map((pattern) => new RegExp(pattern, 'i'));
  const exclude = (json.exclude_filter ?? []).map((pattern) => new RegExp(pattern, 'i'));
  return {
    options: Object.fromEntries(Object.entries(options).filter(([name]) => !OWN_OPTIONS.includes(name))),
    skip: options.skip ?? [],
    // The transpiler imports the module relative to its output folder
    ...(options.setup === undefined
      ? {}
      : {
          setup: {
            filename: path.resolve(projectDir, json.output_folder ?? 'output', options.setup.filename),
            preFunction: options.setup.preFunction,
          },
        }),
    isIncluded: (name) => {
      const posix = name.split(path.sep).join('/');
      return (input.length === 0 || input.some((r) => r.test(posix))) && !exclude.some((r) => r.test(posix));
    },
  };
}
