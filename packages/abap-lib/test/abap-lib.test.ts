// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AbapProject } from '@abap/stryker-engine';
import { ABAP_LIB_DIR, SWITCH_CLASS, SWITCH_METHOD } from '@abap/stryker-abap-lib';

describe('@abap/stryker-abap-lib', () => {
  it('points to the abapGit folder', () => {
    expect(existsSync(path.join(ABAP_LIB_DIR, 'zcl_stryker_abap.clas.abap'))).toBe(true);
  });

  it('contains the switch class with its unit test, free of parser and syntax issues', async () => {
    const project = await AbapProject.load(ABAP_LIB_DIR);

    expect(project.objects()).toEqual([
      {
        type: 'CLAS',
        name: SWITCH_CLASS,
        files: ['zcl_stryker_abap.clas.abap', 'zcl_stryker_abap.clas.testclasses.abap'],
      },
    ]);
    expect(project.parserIssues().map((i) => i.getMessage())).toEqual([]);
  });

  it('declares the static switch method with an ID parameter and a boolean result', async () => {
    const project = await AbapProject.load(ABAP_LIB_DIR);
    const def = [...project.statements()].find((s) => s.type === 'MethodDef');

    expect(def?.text).toBe(
      `CLASS-METHODS ${SWITCH_METHOD.toLowerCase()} IMPORTING iv_id TYPE string RETURNING VALUE(rv_original) TYPE abap_bool.`,
    );
  });

  it('always returns abap_true', async () => {
    const project = await AbapProject.load(ABAP_LIB_DIR);
    const body = [...project.statements()]
      .filter((s) => s.file === 'zcl_stryker_abap.clas.abap')
      .map((s) => s.text)
      .slice(-4);

    expect(body).toEqual(['METHOD original.', 'rv_original = abap_true.', 'ENDMETHOD.', 'ENDCLASS.']);
  });
});
