// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { realPath } from './work-dir.js';

const RUNTIME = '@abaplint/runtime';

/** The generated modules that import the runtime; the others use the global `abap`. */
const RUNTIME_MODULES = ['init.mjs', '_top.mjs'];

const OWN_DIR = path.dirname(fileURLToPath(import.meta.url));

/** Version of a package as Node.js resolves it from a folder. */
export function installedVersion(from: string, name: string): string {
  return (createRequire(path.join(from, 'noop.js'))(`${name}/package.json`) as { version: string }).version;
}

/** The runtime the transpiled code runs with. */
export interface UsedRuntime {
  readonly version: string;
  /** What the transpiled code imports: the package name, or the URL of the copy that came with stryker-abap */
  readonly specifier: string;
}

/**
 * The transpiled code imports `@abaplint/runtime` from its own folder, so a project that has the package installed
 * runs with that copy. Without one, e.g. with `npx stryker-abap` in a project without `node_modules`, it runs with the
 * copy stryker-abap depends on. An absolute URL also works in Stryker's sandbox.
 */
export function usedRuntime(outputDir: string, ownDir = OWN_DIR): UsedRuntime {
  const version = projectRuntimeVersion(outputDir);
  return version === undefined
    ? {
        version: installedVersion(ownDir, RUNTIME),
        specifier: pathToFileURL(createRequire(path.join(ownDir, 'noop.js')).resolve(RUNTIME)).href,
      }
    : { version, specifier: RUNTIME };
}

/** Lets the transpiled code import {@link usedRuntime}. */
export async function linkRuntime(outputDir: string): Promise<void> {
  const { specifier } = usedRuntime(outputDir);
  if (specifier === RUNTIME) {
    return;
  }
  for (const name of RUNTIME_MODULES) {
    const file = path.join(outputDir, name);
    const code = await readFile(file, 'utf8');
    const linked = code.replace(`from "${RUNTIME}"`, () => `from ${JSON.stringify(specifier)}`);
    if (linked === code) {
      throw new Error(`${file}: import of ${RUNTIME} not found, the transpiler output has changed`);
    }
    await writeFile(file, linked);
  }
}

/** Returns a warning if the project has another version of the runtime than the transpiler of stryker-abap belongs to. */
export function runtimeWarning(outputDir: string, ownDir = OWN_DIR): string | undefined {
  const used = projectRuntimeVersion(outputDir);
  const expected = installedVersion(ownDir, RUNTIME);
  return used === undefined || used === expected
    ? undefined
    : `The project has ${RUNTIME} ${used} installed, stryker-abap needs ${expected}: tests can fail or give wrong results. ` +
        `Install ${RUNTIME} ${expected} or remove it from the project`;
}

/**
 * Version of the runtime an `import` in the output folder finds, if any. Looked up by hand: `require.resolve` also
 * searches `NODE_PATH`, which pnpm sets for the commands it starts, but `import` does not.
 */
function projectRuntimeVersion(outputDir: string): string | undefined {
  for (let dir = realPath(outputDir); ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'node_modules', RUNTIME, 'package.json');
    if (existsSync(file)) {
      return (JSON.parse(readFileSync(file, 'utf8')) as { version: string }).version;
    }
    if (dir === path.dirname(dir)) {
      return undefined;
    }
  }
}
