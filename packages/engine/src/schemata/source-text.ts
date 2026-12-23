// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { SourcePosition } from '../source.js';

/** Offsets of a source text: converts 1-based line/column positions (abaplint, reports) into string offsets. */
export class SourceText {
  readonly text: string;
  private readonly lineStarts: number[];

  constructor(text: string) {
    this.text = text;
    this.lineStarts = [0];
    for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) {
      this.lineStarts.push(i + 1);
    }
  }

  /** Offset of a 1-based position. */
  offset(position: SourcePosition): number {
    const start = this.lineStarts[position.line - 1];
    if (start === undefined) {
      throw new Error(`Line ${position.line} is outside the source (${this.lineStarts.length} lines)`);
    }
    return start + position.column - 1;
  }

  /** 1-based line of an offset. */
  lineOf(offset: number): number {
    let low = 0;
    let high = this.lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((this.lineStarts[mid] ?? 0) <= offset) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low + 1;
  }

  /** The line break the source uses: `\r\n` if its first line ends with one, else `\n`. */
  get eol(): string {
    const first = this.text.indexOf('\n');
    return first > 0 && this.text[first - 1] === '\r' ? '\r\n' : '\n';
  }
}

/** A text replacement given as string offsets (end exclusive). */
export interface TextEdit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** Applies non-overlapping edits to `text`, whose first character is at offset `base`. */
export function applyEdits(text: string, base: number, edits: readonly TextEdit[]): string {
  let out = '';
  let pos = base;
  for (const e of [...edits].sort((a, b) => a.start - b.start || a.end - b.end)) {
    if (e.start < pos) {
      throw new Error(`Overlapping edits at offset ${e.start}`);
    }
    out += text.slice(pos - base, e.start - base) + e.text;
    pos = e.end;
  }
  return out + text.slice(pos - base);
}

export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}
