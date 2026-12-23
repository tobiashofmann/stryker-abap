// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { isMutated } from '@abap/stryker-pipeline';

describe('isMutated', () => {
  it('mutates everything without globs', () => {
    expect(isMutated('src/zcl_x.clas.abap', undefined)).toBe(true);
  });

  it('needs a matching glob and no matching ! glob', () => {
    const globs = ['src/**/*.clas.abap', '!src/legacy/**'];
    expect(isMutated('src/zcl_x.clas.abap', globs)).toBe(true);
    expect(isMutated('src/sub/zcl_y.clas.locals_imp.abap', globs)).toBe(false);
    expect(isMutated('src/sub/zcl_y.clas.abap', globs)).toBe(true);
    expect(isMutated('src/legacy/zcl_old.clas.abap', globs)).toBe(false);
    expect(isMutated('src/zprog.prog.abap', globs)).toBe(false);
  });

  it('takes only ! globs as "everything except"', () => {
    expect(isMutated('src/zcl_x.clas.abap', ['!src/zcl_y.clas.abap'])).toBe(true);
    expect(isMutated('src/zcl_y.clas.abap', ['!src/zcl_y.clas.abap'])).toBe(false);
  });
});
