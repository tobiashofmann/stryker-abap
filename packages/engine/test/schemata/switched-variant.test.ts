// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { switchedVariantAt } from '@abap/stryker-engine';

const code = `REPORT zr.
FORM run.
  IF zcl_stryker_abap=>original( 'aaaaaaaaaaaa' ) = abap_true.
  IF zcl_stryker_abap=>original( 'bbbbbbbbbbbb' ) = abap_true.
  IF gv = 1.
    gv = 2.
  ELSE.
    gv = 3.
  ENDIF.
  ELSE.
  IF gv = 1.
    gv = 4.
  ELSE.
    CLEAR:
      gv.
  ENDIF.
  ENDIF.
  ELSE.
  ENDIF.
  gv = 5.
ENDFORM.
`;
const at = (text: string) =>
  switchedVariantAt('src/zr.prog.abap', code, code.split('\n').findIndex((l) => l.includes(text)) + 1);

describe('switchedVariantAt', () => {
  it('names the mutant of a line in a mutant branch, also inside other statements', () => {
    expect(at('gv = 4.')).toBe('bbbbbbbbbbbb');
    expect(at('      gv.')).toBe('bbbbbbbbbbbb');
  });

  it('names none for the original code', () => {
    expect(at('gv = 2.')).toBeUndefined();
    expect(at('gv = 3.')).toBeUndefined();
    expect(at('gv = 5.')).toBeUndefined();
    expect(switchedVariantAt('src/zr.prog.abap', code, 999)).toBeUndefined();
  });
});
