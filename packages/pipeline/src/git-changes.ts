// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import type { FileChanges, LineChange } from '@abap/stryker-engine';

const execFileAsync = promisify(execFile);

/**
 * The ABAP lines in `sourceDirs` that changed since the current branch left `ref`: committed, uncommitted and in new
 * files Git does not track yet. Paths are relative to the project, with `/`.
 */
export async function changesSince(
  projectDir: string,
  ref: string,
  sourceDirs: readonly string[],
): Promise<FileChanges> {
  const git = async (...args: string[]) =>
    (
      await execFileAsync('git', ['--literal-pathspecs', '-c', 'core.quotepath=off', ...args], {
        cwd: projectDir,
        maxBuffer: 1024 ** 3,
      })
    ).stdout;
  try {
    await git('rev-parse', '--git-dir');
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
    throw new Error(`--since needs ${missing ? 'Git' : `a Git repository, ${projectDir} is not in one`}`, {
      cause: error,
    });
  }
  let commit: string;
  try {
    commit = (await git('rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`)).trim();
  } catch (error) {
    throw new Error(
      `--since: Git does not know "${ref}". In CI, fetch the history (actions/checkout: fetch-depth: 0) and name the ` +
        'remote branch, e.g. origin/main.',
      { cause: error },
    );
  }
  let base: string;
  try {
    base = (await git('merge-base', commit, 'HEAD')).trim();
  } catch (error) {
    throw new Error(
      `--since: Git finds no common commit of "${ref}" and the current branch. In CI, fetch the history ` +
        '(actions/checkout: fetch-depth: 0).',
      { cause: error },
    );
  }
  const dirs = sourceDirs.map((d) => path.relative(projectDir, path.resolve(projectDir, d)) || '.');
  const diff = await git(
    'diff',
    '--unified=0',
    '--find-renames',
    '--relative',
    '--no-color',
    '--no-ext-diff',
    '--no-textconv',
    '--src-prefix=a/',
    '--dst-prefix=b/',
    base,
    '--',
    ...dirs,
  );
  const changes = parseDiff(diff);
  for (const file of (await git('ls-files', '-z', '--others', '--exclude-standard', '--', ...dirs)).split('\0')) {
    if (file !== '') {
      changes.set(file, [{ first: 1, last: Number.MAX_SAFE_INTEGER }]);
    }
  }
  return new Map([...changes].filter(([file]) => file.toLowerCase().endsWith('.abap')));
}

/** The changes per file of `git diff --unified=0`; a deleted file appears with its old path. */
export function parseDiff(diff: string): Map<string, LineChange[]> {
  const changes = new Map<string, LineChange[]>();
  let oldFile = '';
  let file = '';
  // Lines of the hunk still to skip: a changed line may itself look like a header
  let skip = 0;
  for (const line of diff.split('\n')) {
    if (skip > 0) {
      skip -= line.startsWith('\\') ? 0 : 1;
      continue;
    }
    if (line.startsWith('--- ')) {
      oldFile = pathOf(line);
    } else if (line.startsWith('+++ ')) {
      file = pathOf(line) === '/dev/null' ? oldFile : pathOf(line);
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk === null) {
      continue;
    }
    const start = Number(hunk[2]);
    const added = Number(hunk[3] ?? 1);
    skip = Number(hunk[1] ?? 1) + added;
    const change =
      added === 0 ? { first: start, last: start + 1, removed: true } : { first: start, last: start + added - 1 };
    changes.set(file, [...(changes.get(file) ?? []), change]);
  }
  return changes;
}

/** `+++ b/src/x.abap` → `src/x.abap`; Git ends paths with spaces with a tab. */
function pathOf(line: string): string {
  const name = line.slice(4).replace(/\t$/, '');
  return name === '/dev/null' ? name : name.slice(2);
}
