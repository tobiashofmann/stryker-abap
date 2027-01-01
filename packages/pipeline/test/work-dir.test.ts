// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { OWNER_FILE, checkHtmlDir, claimWorkDir, lineCoverage, prepare } from '@abap/stryker-pipeline';

const root = mkdtempSync(path.join(tmpdir(), 'work-dir-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

let projectDir: string;
let count = 0;
const at = (...parts: string[]) => path.join(projectDir, ...parts);
const write = (file: string, content = 'mine') => {
  mkdirSync(path.dirname(at(file)), { recursive: true });
  writeFileSync(at(file), content);
};
const claim = (outDir: string, inputs = ['src'], others: string[] = []) =>
  claimWorkDir({
    projectDir,
    outDir: at(outDir),
    inputDirs: inputs.map((d) => at(d)),
    others: others.map((d) => at(d)),
  });

beforeEach(() => {
  projectDir = path.join(root, `p${String(count++)}`);
  write('src/zcl_x.clas.abap');
});

describe('claimWorkDir', () => {
  it('claims a new folder and accepts it again with contents', async () => {
    await claim('out');
    expect(existsSync(at('out', OWNER_FILE))).toBe(true);
    write('out/abap/a.abap');
    await claim('out');
  });

  it('accepts the default folder in a project that is its own source folder', async () => {
    write('.stryker-abap/output/init.mjs');
    await claim('.stryker-abap', ['.']);
  });

  it('accepts a folder of a build before the marker file existed', async () => {
    write('w/output/init.mjs');
    write('w/prepare-cache.json');
    await claim('w');
  });

  it.each([
    ['the project', '.', /is or contains the project folder/],
    ['a parent of the project', '..', /is or contains the project folder/],
    ['a source folder', 'src', /is a folder with ABAP sources/],
  ])('refuses %s', async (_, outDir, message) => {
    await expect(claim(outDir)).rejects.toThrow(message);
    expect(existsSync(at(outDir, OWNER_FILE))).toBe(false);
  });

  it('refuses when a folder to delete is or contains input', async () => {
    await expect(claim('w', ['w/abap'])).rejects.toThrow(/folder "abap" deleted, which contains the input/);
    await expect(claim('w', ['w/abap/src'])).rejects.toThrow(/folder "abap" deleted/);
    await expect(claim('w', ['src'], ['w/output/setup.mjs'])).rejects.toThrow(/folder "output" deleted/);
  });

  it('sees through symbolic links', async () => {
    symlinkSync(projectDir, at('link'));
    await expect(claim('link')).rejects.toThrow(/is or contains the project folder/);
  });

  it('refuses a folder with contents of others', async () => {
    write('build/output/app.js');
    await expect(claim('build')).rejects.toThrow(/already has a folder "output" that stryker-abap did not create/);
    expect(readFileSync(at('build/output/app.js'), 'utf8')).toBe('mine');
  });
});

describe('prepare and lineCoverage', () => {
  it('do not claim a folder for each other', async () => {
    const shared = { projectDir, sourceDirs: ['src'], openAbap: false as const };
    write('a/output/app.js');
    await expect(lineCoverage({ ...shared, outDir: 'a' })).rejects.toThrow(/already has a folder "output"/);
    write('b/coverage/report.html');
    await expect(prepare({ ...shared, outDir: 'b' })).rejects.toThrow(/already has a folder "coverage"/);
    expect(existsSync(at('a', OWNER_FILE)) || existsSync(at('b', OWNER_FILE))).toBe(false);
  });

  const options = () => ({ projectDir, sourceDirs: ['abap'], openAbap: false as const, outDir: '.' });

  it('delete nothing when the output folder is the project', async () => {
    for (const file of ['abap/zcl_x.clas.abap', 'output/app.js', 'coverage/report.html']) {
      write(file);
    }
    await expect(prepare(options())).rejects.toThrow(/Nothing was deleted/);
    await expect(lineCoverage(options())).rejects.toThrow(/Nothing was deleted/);
    for (const file of ['abap/zcl_x.clas.abap', 'output/app.js', 'coverage/report.html']) {
      expect(readFileSync(at(file), 'utf8')).toBe('mine');
    }
  });

  it('keep a folder with other contents that is in the place of the HTML report', async () => {
    write('html/index.html');
    expect(() => checkHtmlDir(at('html'))).toThrow(/has other contents/);
    await expect(lineCoverage({ ...options(), outDir: 'w', reportFile: 'lcov.info' })).rejects.toThrow(
      /other contents/,
    );
    expect(readFileSync(at('html/index.html'), 'utf8')).toBe('mine');
    write('html/prettify.js');
    expect(() => checkHtmlDir(at('html'))).not.toThrow();
  });

  it('refuse when an open-abap checkout, relative to the project, is in a folder to delete', async () => {
    write('w/output/open-abap/src/zcl_dep.clas.abap');
    const own = { projectDir, sourceDirs: ['src'], outDir: 'w', openAbap: { dir: 'w/output/open-abap' } };
    await expect(prepare(own)).rejects.toThrow(/folder "output" deleted, which contains the input/);
    await expect(lineCoverage(own)).rejects.toThrow(/folder "output" deleted, which contains the input/);
    expect(readFileSync(at('w/output/open-abap/src/zcl_dep.clas.abap'), 'utf8')).toBe('mine');
  });

  it('find an open-abap checkout relative to the project, not to the current folder', async () => {
    const abapClass = (name: string, body: string) =>
      `CLASS ${name} DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    CLASS-METHODS run RETURNING VALUE(rv) TYPE i.\n` +
      `ENDCLASS.\nCLASS ${name} IMPLEMENTATION.\n  METHOD run.\n    ${body}\n  ENDMETHOD.\nENDCLASS.\n`;
    write('src/zcl_x.clas.abap', abapClass('zcl_x', 'rv = zcl_dep=>run( ).'));
    write('tools/open-abap/src/zcl_dep.clas.abap', abapClass('zcl_dep', 'rv = 1.'));
    const own = { projectDir, sourceDirs: ['src'], openAbap: { dir: 'tools/open-abap' } };
    const { mapping, warnings } = await prepare(own);
    expect(warnings).toEqual([]);
    expect(mapping.mutants.length).toBeGreaterThan(0);
    const coverage = await lineCoverage({ ...own, htmlDir: false });
    expect(coverage.skipped).toEqual([]);
    expect(coverage.files.map((f) => f.file)).toEqual(['src/zcl_x.clas.abap']);
  });
});
