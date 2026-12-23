// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/** Errors JavaScript itself throws: a bug, so the stack is needed. */
const BUGS = [TypeError, ReferenceError, RangeError, SyntaxError];

/** What the command line prints for an error: the message, with the stack only if it looks like a bug. */
export function errorText(error: unknown): string {
  if (!(error instanceof Error)) {
    return `stryker-abap: ${String(error)}\n`;
  }
  const isBug = BUGS.some((type) => error instanceof type) || error.message === '';
  return `stryker-abap: ${isBug ? (error.stack ?? String(error)) : error.message}\n`;
}
