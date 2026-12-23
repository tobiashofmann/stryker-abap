// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { errorText } from '../src/error-text.js';

describe('errorText', () => {
  it('prints only the message of an expected error', () => {
    expect(errorText(new Error('Source folder x is outside the project'))).toBe(
      'stryker-abap: Source folder x is outside the project\n',
    );
    expect(errorText('text')).toBe('stryker-abap: text\n');
  });

  it('keeps the stack of an error that looks like a bug', () => {
    expect(errorText(new TypeError('x is undefined'))).toMatch(/^stryker-abap: TypeError: x is undefined\n\s+at /);
  });
});
