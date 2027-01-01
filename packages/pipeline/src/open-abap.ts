// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

/**
 * open-abap: ABAP implementations of SAP standard classes for the transpiler (`CL_ABAP_UNIT_ASSERT`, `CL_ABAP_CHAR_UTILITIES`, …).
 * It is published only on GitHub, not on npm, so it is cloned at a pinned commit, like abaplint projects do.
 */
export const OPEN_ABAP_URL = 'https://github.com/open-abap/open-abap.git';

/** The tested commit (see docs/compatibility-matrix.md). */
export const OPEN_ABAP_COMMIT = '73e0289030c33db171ef4f5b038d8251eb26d5ed';

/** File in a cached clone that records its commit; a clone without it is incomplete. */
const COMMIT_FILE = '.stryker-abap-commit';

export interface OpenAbapOptions {
  /**
   * An existing open-abap checkout to use as is, relative to the project; nothing is fetched. Its `src` folder is
   * transpiled
   */
  readonly dir?: string;
  /** Repository to clone; default {@link OPEN_ABAP_URL} (a mirror or a local path work too) */
  readonly url?: string;
  /** Commit to check out; default {@link OPEN_ABAP_COMMIT} */
  readonly commit?: string;
}

const execFileAsync = promisify(execFile);

/**
 * The options with an absolute `dir`, resolved against the project like every other path of the config: the transpiler
 * runs in another folder, and the check of the output folder must see the folder that is read.
 */
export function absoluteOpenAbap(
  options: OpenAbapOptions | false | undefined,
  projectDir: string,
): OpenAbapOptions | false | undefined {
  return options === false || options?.dir === undefined
    ? options
    : { ...options, dir: path.resolve(projectDir, options.dir) };
}

/**
 * Returns the `src` folder of open-abap. With `dir` (absolute, see {@link absoluteOpenAbap}) it uses that checkout; otherwise it clones the pinned commit into
 * `<cacheDir>/open-abap-<commit>` on the first run and reuses the clone afterwards.
 */
export async function ensureOpenAbap(options: OpenAbapOptions, cacheDir: string): Promise<string> {
  if (options.dir !== undefined) {
    const src = path.join(options.dir, 'src');
    if (!existsSync(src)) {
      throw new Error(`${options.dir} is not an open-abap checkout: it has no src folder`);
    }
    return src;
  }
  const commit = options.commit ?? OPEN_ABAP_COMMIT;
  const target = path.join(cacheDir, `open-abap-${commit}`);
  if (await isComplete(target, commit)) {
    return path.join(target, 'src');
  }
  const url = options.url ?? OPEN_ABAP_URL;
  const temp = `${target}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`;
  await rm(temp, { recursive: true, force: true });
  await mkdir(temp, { recursive: true });
  try {
    await git(temp, 'init', '--quiet');
    await git(temp, 'remote', 'add', 'origin', url);
    try {
      await git(temp, 'fetch', '--quiet', '--depth', '1', 'origin', commit);
    } catch {
      // Servers that do not serve single commits: fetch the history instead
      await git(temp, 'fetch', '--quiet', 'origin');
    }
    await git(temp, '-c', 'advice.detachedHead=false', 'checkout', '--quiet', commit);
    await writeFile(path.join(temp, COMMIT_FILE), `${commit}\n`);
    await rm(target, { recursive: true, force: true });
    await rename(temp, target);
  } catch (error) {
    await rm(temp, { recursive: true, force: true });
    // A mirror URL may carry credentials: keep them out of the message (git repeats the URL in its errors)
    const safe = redact(url);
    const detail = (error as Error).message.split(url).join(safe).trim();
    // eslint-disable-next-line preserve-caught-error -- the cause would repeat the URL with its credentials
    throw new Error(`Could not fetch open-abap ${commit} from ${safe}: ${detail}`);
  }
  return path.join(target, 'src');
}

/** The URL without user name and password; other strings (local paths) unchanged. */
function redact(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.username === '' && parsed.password === '') {
      return url;
    }
    parsed.username = '';
    parsed.password = '';
    return parsed.toString();
  } catch {
    return url;
  }
}

async function isComplete(dir: string, commit: string): Promise<boolean> {
  try {
    return (await readFile(path.join(dir, COMMIT_FILE), 'utf8')).trim() === commit;
  } catch {
    return false;
  }
}

async function git(cwd: string, ...args: string[]): Promise<void> {
  await execFileAsync('git', args, { cwd });
}
