// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { runNode, tail } from './run-node.js';

const require = createRequire(import.meta.url);

export interface DownportOptions {
  /** Target ABAP version of abaplint, e.g. `v702` (default) */
  readonly version?: string;
}

/**
 * Rewrites the ABAP in `abapDir` for an older ABAP version with `abaplint --fix` and the `downport` rule.
 * Needed only for syntax the transpiler does not know; off by default (ADR-001). The switch points stay as they are.
 */
export async function downport(abapDir: string, configFile: string, options: DownportOptions = {}): Promise<void> {
  const config = {
    global: { files: `/${path.relative(path.dirname(configFile), abapDir).split(path.sep).join('/')}/**/*.*` },
    syntax: { version: options.version ?? 'v702' },
    rules: { downport: true },
  };
  await writeFile(configFile, JSON.stringify(config, null, 2) + '\n');
  const run = await runNode(require.resolve('@abaplint/cli/abaplint'), [configFile, '--fix'], path.dirname(configFile));
  // abaplint exits with 1 when issues remain; the transpiler's syntax check decides whether the result is usable
  if (run.code !== 0 && run.code !== 1) {
    throw new Error(`Downport failed (exit code ${String(run.code)}):\n${tail(run.output)}`);
  }
}
