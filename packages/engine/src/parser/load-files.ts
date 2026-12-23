// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { compareStrings } from '../compare.js';
import type { AbapSourceFile } from '../source.js';

/**
 * The files abaplint and the transpiler need from an abapGit folder: ABAP, object metadata (XML, or JSON of the ABAP file
 * formats), the sources of CDS views, access controls, behaviour and service definitions, and MIME contents.
 */
const ABAPGIT_FILE = /\.(?:abap|xml|as[a-z]+|srvdsrv)$|^[^.]+\.[a-z0-9]{4}\.json$|\.(?:w3mi|smim)\.data\./i;

/** Encoding to read and write the file: MIME contents may be binary, `latin1` keeps every byte (as the transpiler does). */
export function encodingOf(file: string): 'latin1' | 'utf8' {
  return /\.(?:w3mi|smim)\.data\./i.test(file) ? 'latin1' : 'utf8';
}

/**
 * Reads the abapGit files (`*.abap`, `*.xml`, CDS sources, …) below `rootDir`.
 * Hidden entries (such as `.abapgit.xml`) and `node_modules` are skipped without descending into them.
 * Paths are relative to `rootDir`, use forward slashes and are sorted, so the result is deterministic.
 */
export async function loadAbapGitFiles(rootDir: string): Promise<AbapSourceFile[]> {
  const relativePaths = (await collect(rootDir, '')).sort(compareStrings);
  return Promise.all(
    relativePaths.map(async (relative) => ({
      path: relative,
      content: await readFile(path.join(rootDir, ...relative.split('/')), encodingOf(relative)),
    })),
  );
}

async function collect(rootDir: string, relativeDir: string): Promise<string[]> {
  const entries = await readdir(path.join(rootDir, ...relativeDir.split('/')), { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((e) => !e.name.startsWith('.') && e.name !== 'node_modules')
      .map(async (e) => {
        const relative = relativeDir === '' ? e.name : `${relativeDir}/${e.name}`;
        if (e.isDirectory()) {
          return collect(rootDir, relative);
        }
        return e.isFile() && ABAPGIT_FILE.test(e.name) ? [relative] : [];
      }),
  );
  return nested.flat();
}
