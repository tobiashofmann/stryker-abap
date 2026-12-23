// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Name of the cache manifest in the output folder; written last, so a broken build never counts as cached. */
export const CACHE_FILE = 'prepare-cache.json';

/** Bump when the output of `prepare` changes in a way the hashed inputs do not show. */
const CACHE_FORMAT = 1;

/** Folders that never belong to the inputs (a Git checkout of open-abap, installed packages). */
const SKIPPED_FOLDERS = new Set(['.git', 'node_modules']);

/** Duration of one stage of `prepare`, in milliseconds. */
export interface StageTiming {
  readonly stage: string;
  readonly ms: number;
}

/** Everything the output of `prepare` depends on. */
export interface CacheInputs {
  /** Options and tool versions, as JSON-compatible data */
  readonly settings: unknown;
  /** Folders whose files (all, recursively, except `.git` and `node_modules`) are inputs, with a stable label */
  readonly folders: readonly { readonly label: string; readonly dir: string }[];
  /** Single files that are inputs, with a stable label */
  readonly files: readonly { readonly label: string; readonly file: string }[];
  /** Absolute folders left out of {@link folders}, e.g. the output folder inside a source folder */
  readonly exclude?: readonly string[];
}

/** What a cached build keeps besides its files: the result parts that are not on disk. */
export interface CacheManifest {
  readonly format: typeof CACHE_FORMAT;
  readonly key: string;
  readonly warnings: readonly string[];
  /** Stages of the build that wrote this cache */
  readonly timings: readonly StageTiming[];
}

/**
 * SHA-256 over the settings and the contents of all input files. Paths enter relative to their folder or by label,
 * so the key does not change when the project moves; modification times never enter.
 */
export async function cacheKey(inputs: CacheInputs): Promise<string> {
  const hash = createHash('sha256');
  hash.update(`format ${CACHE_FORMAT}\n${JSON.stringify(inputs.settings)}\n`);
  for (const { label, dir } of inputs.folders) {
    for (const file of await filesOf(dir, inputs.exclude ?? [])) {
      hash.update(`${label}/${file.split(path.sep).join('/')} ${await contentHash(path.join(dir, file))}\n`);
    }
  }
  for (const { label, file } of inputs.files) {
    hash.update(`${label} ${await contentHash(file)}\n`);
  }
  return hash.digest('hex');
}

/**
 * The manifest of the build in the output folder if it was made from the same inputs and its files are still there,
 * otherwise `undefined`.
 */
export async function cachedBuild(
  manifestFile: string,
  key: string,
  requiredFiles: readonly string[],
): Promise<CacheManifest | undefined> {
  if (!existsSync(manifestFile) || requiredFiles.some((f) => !existsSync(f))) {
    return undefined;
  }
  try {
    const manifest = JSON.parse(await readFile(manifestFile, 'utf8')) as Partial<CacheManifest>;
    return manifest.format === CACHE_FORMAT && manifest.key === key ? (manifest as CacheManifest) : undefined;
  } catch {
    return undefined;
  }
}

export async function writeManifest(manifestFile: string, manifest: Omit<CacheManifest, 'format'>): Promise<void> {
  await writeFile(manifestFile, JSON.stringify({ format: CACHE_FORMAT, ...manifest }, null, 2) + '\n');
}

export async function removeManifest(manifestFile: string): Promise<void> {
  await rm(manifestFile, { force: true });
}

async function filesOf(dir: string, exclude: readonly string[]): Promise<string[]> {
  if (!existsSync(dir)) {
    return [];
  }
  const inside = (file: string, folder: string) => file === folder || file.startsWith(folder + path.sep);
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .filter((f) => !exclude.some((x) => inside(f, path.resolve(x))))
    .map((f) => path.relative(dir, f))
    .filter((f) => !f.split(path.sep).some((part) => SKIPPED_FOLDERS.has(part)))
    .sort();
}

/** Hash of a file's contents; a missing file hashes as such (prepare then reports it with its own message). */
async function contentHash(file: string): Promise<string> {
  if (!existsSync(file)) {
    return 'missing';
  }
  return createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
}
