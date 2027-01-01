// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('../../../scripts/release-notes.mjs', import.meta.url));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'release-notes-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function changelog(name: string, text: string): void {
  mkdirSync(path.join(dir, name));
  writeFileSync(path.join(dir, name, 'CHANGELOG.md'), `# ${name}\n\n${text}`);
}

function notes(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { status, stdout, stderr };
}

describe('scripts/release-notes.mjs', () => {
  it('collects the entries of one version from all packages, the command first, without updated dependencies', () => {
    changelog(
      'abap-lib',
      '## 1.1.0\n\n### Patch Changes\n\n- aaa: Fix in the library,\n  on two lines.\n\n## 1.0.0\n\n### Patch Changes\n\n- old: Old fix.\n',
    );
    changelog(
      'cli',
      '## 1.1.0\n\n### Minor Changes\n\n- bbb: New option.\n\n### Patch Changes\n\n- ccc: Shared fix.\n- Updated dependencies [aaa]\n- Updated dependencies\n  - @abap/stryker-abap-lib@1.1.0\n',
    );
    changelog(
      'config',
      '## 1.1.0\n\n### Patch Changes\n\n- ccc: Shared fix.\n- @abap/stryker-abap-lib@1.1.0\n  - stryker-abap@1.1.0\n',
    );
    expect(notes('1.1.0', dir)).toEqual({
      status: 0,
      stdout:
        '### Minor Changes\n\n- bbb: New option.\n\n### Patch Changes\n\n- ccc: Shared fix.\n- aaa: Fix in the library,\n  on two lines.\n',
      stderr: '',
    });
  });

  it('says so when no package has changes', () => {
    changelog('cli', '## 1.1.0\n\nNo changes in this release.\n');
    expect(notes('1.1.0', dir)).toMatchObject({ status: 0, stdout: 'No changes for users.\n' });
  });

  it('fails when a changelog does not have the version', () => {
    changelog('cli', '## 1.1.0-beta\n\n### Patch Changes\n\n- aaa: Fix.\n');
    const result = notes('1.1.0', dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('has no section for 1.1.0');
  });

  it('finds the fixes of all packages in the changelogs of 0.2.1', () => {
    const { status, stdout } = notes('0.2.1');
    expect(status).toBe(0);
    expect(stdout.match(/^- \w+: /gm)).toHaveLength(9);
    expect(stdout).toContain('`npx stryker-abap` works in a project');
    expect(stdout).not.toContain('Updated dependencies');
  });
});
