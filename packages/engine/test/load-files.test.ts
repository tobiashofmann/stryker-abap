// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { encodingOf, loadAbapGitFiles } from '@abap/stryker-engine';

describe('loadAbapGitFiles', () => {
  it('loads .abap and .xml files with sorted, relative, forward-slash paths', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'stryker-abap-'));
    await mkdir(path.join(root, 'src', 'sub'), { recursive: true });
    await writeFile(path.join(root, 'src', 'zcl_b.clas.abap'), 'B');
    await writeFile(path.join(root, 'src', 'sub', 'zcl_a.clas.xml'), 'A');
    await writeFile(path.join(root, 'src', 'readme.md'), 'ignored');

    const files = await loadAbapGitFiles(root);

    expect(files).toEqual([
      { path: 'src/sub/zcl_a.clas.xml', content: 'A' },
      { path: 'src/zcl_b.clas.abap', content: 'B' },
    ]);
  });

  it('loads CDS sources and ABAP file formats, but no other JSON', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'stryker-abap-'));
    const wanted = ['zi_a.ddls.asddls', 'zi_a.dcls.asdcls', 'zi_a.bdef.asbdef', 'zm.msag.json', 'zs.srvd.srvdsrv'];
    for (const name of [...wanted, 'package.json', 'zi_a.ddls.baseinfo']) {
      await writeFile(path.join(root, name), '');
    }
    expect((await loadAbapGitFiles(root)).map((f) => f.path)).toEqual([...wanted].sort());
  });

  it('keeps every byte of MIME contents', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'stryker-abap-'));
    const bytes = Buffer.from([0x89, 0x50, 0xff, 0x00, 0xe4]);
    await writeFile(path.join(root, 'zicon.w3mi.data.png'), bytes);
    const [file] = await loadAbapGitFiles(root);
    expect(encodingOf(file!.path)).toBe('latin1');
    expect(Buffer.from(file!.content, 'latin1')).toEqual(bytes);
    expect(encodingOf('zcl_a.clas.abap')).toBe('utf8');
  });

  it('sorts by full path, not by directory traversal order', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'stryker-abap-'));
    await mkdir(path.join(root, 'a'));
    await writeFile(path.join(root, 'a', 'z.abap'), 'Z');
    await writeFile(path.join(root, 'a.abap'), 'A');

    const files = await loadAbapGitFiles(root);

    expect(files.map((f) => f.path)).toEqual(['a.abap', 'a/z.abap']);
  });

  it('skips hidden entries and node_modules', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'stryker-abap-'));
    await mkdir(path.join(root, 'node_modules', 'x'), { recursive: true });
    await mkdir(path.join(root, '.hidden'), { recursive: true });
    await writeFile(path.join(root, '.abapgit.xml'), 'meta');
    await writeFile(path.join(root, 'node_modules', 'x', 'zcl_x.clas.abap'), 'X');
    await writeFile(path.join(root, '.hidden', 'zcl_h.clas.abap'), 'H');
    await writeFile(path.join(root, 'ZCL_UPPER.CLAS.ABAP'), 'U');

    const files = await loadAbapGitFiles(root);

    expect(files.map((f) => f.path)).toEqual(['ZCL_UPPER.CLAS.ABAP']);
  });
});
