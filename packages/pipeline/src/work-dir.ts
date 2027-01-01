// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { OpenAbapOptions } from './open-abap.js';
import { CACHE_FILE } from './prepare-cache.js';

/** File in the output folder that says the folders in it were made by stryker-abap and may be deleted. */
export const OWNER_FILE = '.stryker-abap-owned';

/** All folders any command deletes: the marker vouches for each of them, so each is checked before it is written. */
const GENERATED = ['abap', 'output', 'coverage'];

export interface WorkDirCheck {
  /** Absolute project folder */
  readonly projectDir: string;
  /** Absolute output folder (`abap.workDir`) */
  readonly outDir: string;
  /** Absolute folders with ABAP the build reads */
  readonly inputDirs: readonly string[];
  /** Other absolute files and folders the build reads, e.g. the setup module */
  readonly others?: readonly string[];
}

/**
 * Makes sure that the build deletes only what stryker-abap made, and claims the output folder with
 * {@link OWNER_FILE}. Throws before anything is deleted if the output folder is or contains the project, is a folder
 * with ABAP sources, if a folder to delete contains input, or if it has contents stryker-abap did not write.
 */
export async function claimWorkDir(check: WorkDirCheck): Promise<void> {
  const outDir = realPath(check.outDir);
  const shown = path.relative(check.projectDir, check.outDir) || '.';
  const refuse = (reason: string): never => {
    throw new Error(
      `The output folder "${shown}" (abap.workDir) ${reason}. Nothing was deleted. ` +
        'Use a folder of its own, e.g. the default ".stryker-abap".',
    );
  };
  if (contains(outDir, realPath(check.projectDir))) {
    refuse('is or contains the project folder');
  }
  if (check.inputDirs.some((dir) => realPath(dir) === outDir)) {
    refuse('is a folder with ABAP sources');
  }
  for (const name of GENERATED) {
    const target = realPath(path.join(check.outDir, name));
    const input = [...check.inputDirs, ...(check.others ?? [])].find((p) => contains(target, realPath(p)));
    if (input !== undefined) {
      refuse(`would have its folder "${name}" deleted, which contains the input ${input}`);
    }
  }
  if (!isOwned(check.outDir)) {
    const foreign = GENERATED.find((name) => hasContent(path.join(check.outDir, name)));
    if (foreign !== undefined) {
      refuse(
        `already has a folder "${foreign}" that stryker-abap did not create and would delete ` +
          '(if it is an old build of stryker-abap, delete it yourself)',
      );
    }
  }
  await mkdir(check.outDir, { recursive: true });
  await writeFile(
    path.join(check.outDir, OWNER_FILE),
    'Output folder of stryker-abap: its generated folders are deleted and written anew by each build.\n',
  );
}

/** The user's own open-abap checkout, if one is configured; `dir` is absolute already. */
export function openAbapDir(options: OpenAbapOptions | false | undefined): string[] {
  return options === false || options?.dir === undefined ? [] : [options.dir];
}

/** Marked as output folder, or recognizable as one from before the marker file existed. */
function isOwned(outDir: string): boolean {
  return (
    existsSync(path.join(outDir, OWNER_FILE)) ||
    existsSync(path.join(outDir, CACHE_FILE)) ||
    outDir.split(path.sep).includes('.stryker-abap')
  );
}

function hasContent(target: string): boolean {
  try {
    return readdirSync(target).length > 0;
  } catch (error) {
    // A file in place of the folder is not ours either
    return (error as NodeJS.ErrnoException).code !== 'ENOENT';
  }
}

/** Whether `inner` is `outer` or lies in it; both real paths. */
function contains(outer: string, inner: string): boolean {
  const relative = path.relative(outer, inner);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

/** The path with symbolic links and letter case resolved, as far as it exists. */
export function realPath(target: string): string {
  const absolute = path.resolve(target);
  try {
    return realpathSync.native(absolute);
  } catch {
    const parent = path.dirname(absolute);
    return parent === absolute ? absolute : path.join(realPath(parent), path.basename(absolute));
  }
}
