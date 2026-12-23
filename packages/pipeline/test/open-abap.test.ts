// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OPEN_ABAP_COMMIT, OPEN_ABAP_URL, ensureOpenAbap } from '@abap/stryker-pipeline';

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' }).trim();

/** A local repository with two commits: `first` has src/a.clas.abap with "one", `second` changes it to "two". */
describe('ensureOpenAbap', () => {
  let root: string;
  let repo: string;
  let first: string;
  let second: string;

  beforeAll(() => {
    root = mkdtempSync(path.join(tmpdir(), 'open-abap-test-'));
    repo = path.join(root, 'repo');
    mkdirSync(path.join(repo, 'src'), { recursive: true });
    git(repo, 'init', '--quiet');
    writeFileSync(path.join(repo, 'src/a.clas.abap'), 'one\n');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'first');
    first = git(repo, 'rev-parse', 'HEAD');
    writeFileSync(path.join(repo, 'src/a.clas.abap'), 'two\n');
    git(repo, 'commit', '--quiet', '-am', 'second');
    second = git(repo, 'rev-parse', 'HEAD');
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('pins the tested commit of the GitHub repository', () => {
    expect(OPEN_ABAP_URL).toBe('https://github.com/open-abap/open-abap.git');
    expect(OPEN_ABAP_COMMIT).toMatch(/^[0-9a-f]{40}$/);
  });

  it('clones the given commit into the cache and reuses it', async () => {
    const cache = path.join(root, 'cache-1');
    const src = await ensureOpenAbap({ url: repo, commit: first }, cache);
    expect(src).toBe(path.join(cache, `open-abap-${first}`, 'src'));
    expect(readFileSync(path.join(src, 'a.clas.abap'), 'utf8')).toBe('one\n');

    // Second run: no fetch (the URL does not exist any more), the cached clone is used
    writeFileSync(path.join(src, 'a.clas.abap'), 'cached\n');
    const again = await ensureOpenAbap({ url: path.join(root, 'gone'), commit: first }, cache);
    expect(readFileSync(path.join(again, 'a.clas.abap'), 'utf8')).toBe('cached\n');

    // Another commit gets its own folder
    const other = await ensureOpenAbap({ url: repo, commit: second }, cache);
    expect(readFileSync(path.join(other, 'a.clas.abap'), 'utf8')).toBe('two\n');
  });

  it('replaces an incomplete clone', async () => {
    const cache = path.join(root, 'cache-2');
    mkdirSync(path.join(cache, `open-abap-${first}`, 'src'), { recursive: true });
    const src = await ensureOpenAbap({ url: repo, commit: first }, cache);
    expect(readFileSync(path.join(src, 'a.clas.abap'), 'utf8')).toBe('one\n');
  });

  it('reports a failed fetch and leaves no partial clone', async () => {
    const cache = path.join(root, 'cache-3');
    await expect(ensureOpenAbap({ url: path.join(root, 'gone'), commit: first }, cache)).rejects.toThrow(
      `Could not fetch open-abap ${first} from ${path.join(root, 'gone')}`,
    );
    expect(existsSync(path.join(cache, `open-abap-${first}`))).toBe(false);
    expect(readdirSync(cache)).toEqual([]);
  });

  it('keeps credentials of the URL out of the error', async () => {
    const error = await ensureOpenAbap(
      { url: 'https://user:secret-token@127.0.0.1:9/open-abap.git', commit: first },
      path.join(root, 'cache-4'),
    ).catch((e: unknown) => e as Error);
    expect(error.message).toContain('Could not fetch open-abap');
    expect(error.message).not.toContain('secret-token');
    expect(error.cause).toBeUndefined();
  });

  it('uses an own checkout as it is', async () => {
    expect(await ensureOpenAbap({ dir: repo }, path.join(root, 'unused'))).toBe(path.join(repo, 'src'));
    expect(existsSync(path.join(root, 'unused'))).toBe(false);
    await expect(ensureOpenAbap({ dir: path.join(root, 'cache-3') }, root)).rejects.toThrow(
      'is not an open-abap checkout',
    );
  });
});
