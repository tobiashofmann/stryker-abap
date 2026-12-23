// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/**
 * Locale-independent string order (UTF-16 code units). Used wherever order feeds into output or
 * mutant IDs, so results are identical on every machine.
 */
export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
