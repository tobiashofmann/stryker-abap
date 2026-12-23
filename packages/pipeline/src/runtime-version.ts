// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { createRequire } from 'node:module';
import path from 'node:path';

/** Version of a package as Node.js resolves it from a folder. */
export function installedVersion(from: string, name: string): string {
  return (createRequire(path.join(from, 'noop.js'))(`${name}/package.json`) as { version: string }).version;
}

/**
 * The transpiled code imports `@abaplint/runtime` from its own folder, so a project that has the package installed
 * itself runs with that copy. Returns a warning if it is not the version the transpiler of stryker-abap belongs to.
 */
export function runtimeWarning(outputDir: string, ownDir: string): string | undefined {
  const [used, expected] = [outputDir, ownDir].map((dir) => installedVersion(dir, '@abaplint/runtime'));
  return used === expected
    ? undefined
    : `The project has @abaplint/runtime ${used!} installed, stryker-abap needs ${expected!}: tests can fail or give wrong results. ` +
        `Install @abaplint/runtime ${expected!} or remove it from the project`;
}
