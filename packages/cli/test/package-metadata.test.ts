// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CLI_VERSION, createProgram } from '@abap/stryker-cli';
import { describe, expect, it } from 'vitest';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
const packages = readdirSync(new URL('packages/', root));

describe('package metadata for the release', () => {
  it.each(packages)('%s is Apache-2.0 and ships LICENSE and NOTICE of the repository', (name) => {
    const pkg = JSON.parse(read(`packages/${name}/package.json`)) as {
      license: string;
      files: string[];
      author: { name: string };
      repository: { url: string; directory: string };
      bugs: { url: string };
    };
    expect(pkg.license).toBe('Apache-2.0');
    expect(pkg.author.name).toBe('Tobias Hofmann');
    expect(pkg.repository).toMatchObject({
      url: 'git+https://github.com/tobiashofmann/stryker-abap.git',
      directory: `packages/${name}`,
    });
    expect(pkg.bugs.url).toBe('https://github.com/tobiashofmann/stryker-abap/issues');
    expect(pkg.files).toContain('NOTICE');
    expect(read(`packages/${name}/LICENSE`)).toBe(read('LICENSE'));
    expect(read(`packages/${name}/NOTICE`)).toBe(read('NOTICE'));
  });

  it('stryker-abap --version prints the version of @abap/stryker-cli', async () => {
    const pkg = JSON.parse(read('packages/cli/package.json')) as { version: string };
    expect(CLI_VERSION).toBe(pkg.version);
    let out = '';
    const program = createProgram({ cwd: '.', write: () => undefined })
      .exitOverride()
      .configureOutput({ writeOut: (text) => (out += text) });
    await expect(program.parseAsync(['node', 'stryker-abap', '--version'])).rejects.toMatchObject({
      code: 'commander.version',
    });
    expect(out).toBe(`${pkg.version}\n`);
  });

  it('the package stryker-abap depends on exactly the version of @abap/stryker-cli it is released with', () => {
    const cli = JSON.parse(read('packages/cli/package.json')) as { version: string };
    const pkg = JSON.parse(read('packages/stryker-abap/package.json')) as {
      version: string;
      dependencies: Record<string, string>;
    };
    expect(pkg.version).toBe(cli.version);
    expect(pkg.dependencies).toEqual({ '@abap/stryker-cli': cli.version });
  });

  it('the repository is Apache-2.0', () => {
    expect((JSON.parse(read('package.json')) as { license: string }).license).toBe('Apache-2.0');
    expect(read('LICENSE')).toContain('Apache License\n                           Version 2.0, January 2004');
  });

  it('every source file starts with the copyright and SPDX line', () => {
    const header = '// Copyright 2026 Tobias Hofmann\n// SPDX-License-Identifier: Apache-2.0\n';
    const files = [
      ...packages.flatMap((name) => ['src', 'test', 'e2e'].flatMap((dir) => sources(`packages/${name}/${dir}`))),
      ...sources('scripts'),
    ];
    expect(files.length).toBeGreaterThan(100);
    const missing = files.filter(
      (file) =>
        !read(file)
          .replace(/^#!.*\n/, '')
          .startsWith(header),
    );
    expect(missing).toEqual([]);
  });
});

/** TypeScript and JavaScript sources below a folder of the repository, without snapshots and ABAP test projects. */
function sources(dir: string): string[] {
  let entries;
  try {
    entries = readdirSync(fileURLToPath(new URL(dir, root)), { recursive: true, encoding: 'utf8' });
  } catch {
    return [];
  }
  return entries
    .filter((file) => /\.(ts|mjs)$/.test(file) && !file.includes('__snapshots__') && !file.includes('downport-project'))
    .map((file) => `${dir}/${file}`);
}
