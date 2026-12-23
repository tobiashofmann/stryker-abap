// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { changesSince, parseDiff } from '@abap/stryker-pipeline';

const root = mkdtempSync(path.join(tmpdir(), 'git-changes-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

let repo: string;
let count = 0;
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args],
    {
      cwd: repo,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
const write = (file: string, lines: string[]) => {
  mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
  writeFileSync(path.join(repo, file), lines.join('\n') + '\n');
};
const commit = () => {
  git('add', '-A');
  git('commit', '-qm', 'x');
};
const since = async (ref = 'main', dirs = ['src'], dir = '.') =>
  Object.fromEntries(await changesSince(path.join(repo, dir), ref, dirs));

beforeEach(() => {
  repo = path.join(root, `r${String(count++)}`);
  mkdirSync(repo);
  git('init', '-q', '-b', 'main');
  write('src/zcl_a.clas.abap', ['1', '2', '3', '4', '5']);
  write('src/zcl_b.clas.abap', ['1', '2', '3']);
  commit();
  git('checkout', '-qb', 'feature');
});

describe('changesSince', () => {
  it('finds committed, uncommitted and untracked changes of the branch, but not those of main', async () => {
    write('src/zcl_a.clas.abap', ['1', 'two', '3', '4', '5']);
    commit();
    git('checkout', '-q', 'main');
    write('src/zcl_b.clas.abap', ['main', '2', '3']);
    commit();
    git('checkout', '-q', 'feature');
    write('src/zcl_a.clas.abap', ['1', 'two', '3', '4', '5', '6', '7']);
    write('src/#ns#cl new.clas.abap', ['1']);
    write('src/zcl_new.clas.xml', ['<x/>']);
    write('other/zcl_o.clas.abap', ['1']);
    expect(await since()).toEqual({
      'src/zcl_a.clas.abap': [
        { first: 2, last: 2 },
        { first: 6, last: 7 },
      ],
      'src/#ns#cl new.clas.abap': [{ first: 1, last: Number.MAX_SAFE_INTEGER }],
    });
  });

  it('gives removed lines as the gap between their neighbours', async () => {
    write('src/zcl_a.clas.abap', ['1', '2', '5']);
    expect(await since()).toEqual({ 'src/zcl_a.clas.abap': [{ first: 2, last: 3, removed: true }] });
  });

  it('works in a project below the repository root and ignores the user settings for diffs', async () => {
    write('p/src/zü.clas.abap', ['1']);
    commit();
    git('branch', '-f', 'main');
    git('config', 'diff.noprefix', 'true');
    git('config', 'color.diff', 'always');
    write('p/src/zü.clas.abap', ['x']);
    write('src/zcl_a.clas.abap', ['x']);
    expect(Object.keys(await since('main', ['src'], 'p'))).toEqual(['src/zü.clas.abap']);
    expect(Object.keys(await since('main', ['.'], 'p'))).toEqual(['src/zü.clas.abap']);
  });

  it('counts only the edited lines of a renamed file and nothing for an unchanged one', async () => {
    git('mv', 'src/zcl_a.clas.abap', 'src/zcl_moved.clas.abap');
    expect(await since()).toEqual({});
  });

  it('explains what is wrong with the revision or the folder', async () => {
    await expect(since('nope')).rejects.toThrow(/does not know "nope".*fetch-depth: 0/);
    await expect(since('--output=x')).rejects.toThrow(/does not know "--output=x"/);
    git('checkout', '-q', '--orphan', 'alone');
    write('src/zcl_c.clas.abap', ['1']);
    commit();
    await expect(since()).rejects.toThrow(/no common commit/);
    const plain = mkdtempSync(path.join(root, 'plain-'));
    await expect(changesSince(plain, 'main', ['src'])).rejects.toThrow(/needs a Git repository/);
  });
});

describe('parseDiff', () => {
  it('does not take changed lines for headers', () => {
    const diff = [
      '--- a/src/a.abap',
      '+++ b/src/a.abap',
      '@@ -1,2 +1 @@',
      '--- a comment line',
      '-@@ -1 +1 @@',
      '+++ b/evil.abap',
      '\\ No newline at end of file',
      '@@ -9 +8,2 @@ METHOD x.',
      '-a',
      '+b',
      '+c',
      '',
    ].join('\n');
    expect([...parseDiff(diff)]).toEqual([
      [
        'src/a.abap',
        [
          { first: 1, last: 1 },
          { first: 8, last: 9 },
        ],
      ],
    ]);
  });

  it('keeps the path of a deleted file', () => {
    const diff = '--- a/src/z.clas.testclasses.abap\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n';
    expect([...parseDiff(diff).keys()]).toEqual(['src/z.clas.testclasses.abap']);
  });
});
