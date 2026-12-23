// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { MutatorDescriptor } from '@abap/stryker-engine';

/** Formats the mutator catalog as a plain text table. Operators that are off by default are marked `(off)`. */
export function formatMutatorTable(mutators: readonly MutatorDescriptor[]): string {
  if (mutators.length === 0) {
    return 'No mutators registered.\n';
  }
  const rows = mutators.map((m) => [
    m.name,
    m.origin,
    m.operators.map((op) => (m.defaultDisabled.includes(op) ? `${op} (off)` : op)).join(', '),
    m.description,
  ]);
  const header = ['Mutator', 'Origin', 'Operators', 'Description'];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]?.length ?? 0)));
  const line = (cells: readonly string[]) =>
    cells
      .map((c, i) => c.padEnd(widths[i] ?? 0))
      .join('  ')
      .trimEnd();
  return [line(header), line(widths.map((w) => '-'.repeat(w))), ...rows.map(line)].join('\n') + '\n';
}

/** Formats the mutator catalog as JSON, for tools and generated documentation. */
export function formatMutatorJson(mutators: readonly MutatorDescriptor[]): string {
  return JSON.stringify({ mutators }, null, 2) + '\n';
}
