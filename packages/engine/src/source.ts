// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/**
 * A position in an ABAP source file. Both line and column are 1-based,
 * matching abaplint and the mutation-testing-report-schema.
 */
export interface SourcePosition {
  readonly line: number;
  readonly column: number;
}

/** A range in an ABAP source file: `start` is inclusive, `end` is exclusive. */
export interface SourceRange {
  readonly start: SourcePosition;
  readonly end: SourcePosition;
}

/** An ABAP source file in abapGit format, path relative to the project root with forward slashes. */
export interface AbapSourceFile {
  readonly path: string;
  readonly content: string;
}
