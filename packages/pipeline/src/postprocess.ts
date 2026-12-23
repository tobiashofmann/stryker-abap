// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { parse } from '@babel/parser';
import { MARKER_PREFIX } from '@abap/stryker-engine';

export { MARKER_PREFIX };

/** A switch point found in transpiled code. */
export interface SwitchPoint {
  readonly id: string;
  /** Position of the `true` literal in the postprocessed code, line 1-based, column 0-based (Babel) */
  readonly line: number;
  readonly column: number;
}

export interface PostprocessResult {
  readonly code: string;
  /** The switch points in source order */
  readonly switchPoints: SwitchPoint[];
}

/** Loose view of a Babel AST node: only the fields the matcher reads. */
interface AstNode {
  readonly type: string;
  readonly start?: number | null;
  readonly end?: number | null;
  readonly [key: string]: unknown;
}

/**
 * Replaces the transpiled condition of every switch point with `true /*stryker-abap:<id>*\/`:
 *
 * ```js
 * if (abap.compare.eq((await abap.Classes['ZCL_STRYKER_ABAP'].original({iv_id: abap.CharacterFactory.get(12, '…')})),
 *     abap.builtin.abap_true)) {
 * ```
 *
 * Global data of function groups and programs (`let` at the top of the module, unreachable from outside) is registered
 * in `abap.strykerGlobals`, so the TestRunner can reset it between mutants.
 *
 * Babel only locates the places; the text is spliced, so every other byte stays the same (deterministic output
 * for Stryker's incremental mode). The ID is read from the string literal, not from the order.
 */
export function postprocess(code: string): PostprocessResult {
  const ast = parseModule(code);
  const edits: { id?: string; start: number; end: number; text: string }[] = [];
  walk(ast, (node) => {
    if (node.type === 'IfStatement') {
      const test = node['test'] as AstNode;
      const id = switchId(test);
      if (id !== undefined && typeof test.start === 'number' && typeof test.end === 'number') {
        edits.push({ id, start: test.start, end: test.end, text: `true /*${MARKER_PREFIX}${id}*/` });
      }
    }
  });
  for (const { name, end } of globalData(ast)) {
    edits.push({ start: end, end, text: ` (abap.strykerGlobals ??= []).push(${name});` });
  }
  edits.sort((a, b) => a.start - b.start);
  let out = '';
  let pos = 0;
  let line = 1;
  let lineStart = 0;
  const switchPoints: SwitchPoint[] = [];
  for (const edit of edits) {
    const segment = code.slice(pos, edit.start);
    for (let i = segment.indexOf('\n'); i !== -1; i = segment.indexOf('\n', i + 1)) {
      line++;
      lineStart = out.length + i + 1;
    }
    out += segment;
    if (edit.id !== undefined) {
      switchPoints.push({ id: edit.id, line, column: out.length - lineStart });
    }
    out += edit.text;
    pos = edit.end;
  }
  return { code: out + code.slice(pos), switchPoints };
}

function parseModule(code: string): AstNode {
  return parse(code, { sourceType: 'module', allowAwaitOutsideFunction: true }) as unknown as AstNode;
}

/** A syntax error in transpiled code. */
export interface InvalidJavaScript {
  /** 1-based */
  readonly line: number;
  readonly message: string;
  /** ID of the mutant whose code has the error; `undefined` if it is in the original code */
  readonly mutant?: string;
}

/**
 * The syntax errors in transpiled code (before {@link postprocess}), empty if it is valid. The parser stops at the first
 * one, so the code of its mutant is blanked out and the rest parsed again; an error in the original code ends the search.
 */
export function invalidJavaScript(code: string): InvalidJavaScript[] {
  const errors: InvalidJavaScript[] = [];
  const lines = code.split('\n');
  for (;;) {
    try {
      parseModule(lines.join('\n'));
      return errors;
    } catch (error) {
      const line = (error as { loc?: { line?: number } }).loc?.line;
      if (line === undefined) {
        throw error;
      }
      const message = (error as Error).message.replace(/ \(\d+:\d+\)$/, '');
      const variant = variantAround(lines, line - 1);
      if (variant === undefined || errors.some((e) => e.mutant === variant.id)) {
        return [...errors, { line, message }];
      }
      errors.push({ line, message, mutant: variant.id });
      lines.fill('', variant.start + 1, variant.end);
    }
  }
}

/** A switch point as the transpiler writes it, on a line of its own. */
const SWITCH_LINE = /^( *)if \(.*\['ZCL_STRYKER_ABAP'\]\.original\(\{iv_id: [^}]*'([0-9a-z]+)'\)/;

/**
 * The innermost mutated branch around a line: from `} else {` to `}`, both indented like the `if` of the switch point.
 * The closing line belongs to it, an unfinished expression is only noticed there. All indices are 0-based.
 */
function variantAround(
  lines: readonly string[],
  index: number,
): { id: string; start: number; end: number } | undefined {
  for (let i = index; i >= 0; i--) {
    const [, indent, id] = SWITCH_LINE.exec(lines[i]!) ?? [];
    if (indent === undefined || id === undefined) {
      continue;
    }
    const start = lines.indexOf(`${indent}} else {`, i + 1);
    const end = start < 0 ? -1 : lines.indexOf(`${indent}}`, start + 1);
    if (start >= 0 && start < index && index <= end) {
      return { id, start, end };
    }
  }
  return undefined;
}

/** The global data of a transpiled function group or program: `let x = new abap.types.…` in its outermost block. */
function globalData(ast: AstNode): { name: string; end: number }[] {
  const body = (ast['program'] as AstNode)['body'] as AstNode[];
  return [...body, ...body.filter((n) => n.type === 'BlockStatement').flatMap((n) => n['body'] as AstNode[])]
    .filter((n) => n.type === 'VariableDeclaration' && n['kind'] === 'let' && typeof n.end === 'number')
    .flatMap((n) =>
      (n['declarations'] as AstNode[])
        .map((d) => d['id'] as AstNode)
        .filter((id) => id.type === 'Identifier')
        .map((id) => ({ name: String(id['name']), end: n.end! })),
    );
}

/** The mutant ID if `test` is the transpiled `zcl_stryker_abap=>original( '<id>' ) = abap_true`, else undefined. */
export function switchId(test: AstNode | undefined): string | undefined {
  // abap.compare.eq( <await call>, abap.builtin.abap_true )
  if (test?.type !== 'CallExpression') {
    return undefined;
  }
  const args = test['arguments'] as AstNode[];
  const callee = test['callee'] as AstNode;
  if (args.length !== 2 || !isMember(callee, 'eq') || !isMember(callee['object'] as AstNode, 'compare')) {
    return undefined;
  }
  if (!isMember(args[1], 'abap_true')) {
    return undefined;
  }
  let call = unwrap(args[0]);
  if (call?.type === 'AwaitExpression') {
    call = unwrap(call['argument'] as AstNode);
  }
  if (call?.type !== 'CallExpression') {
    return undefined;
  }
  // abap.Classes['ZCL_STRYKER_ABAP'].original
  const method = call['callee'] as AstNode;
  if (!isMember(method, 'original')) {
    return undefined;
  }
  const cls = method['object'] as AstNode;
  const key = cls['property'] as AstNode | undefined;
  if (cls.type !== 'MemberExpression' || cls['computed'] !== true || key?.['value'] !== 'ZCL_STRYKER_ABAP') {
    return undefined;
  }
  // ({iv_id: abap.CharacterFactory.get(12, '<id>')})
  const [parameters] = call['arguments'] as AstNode[];
  const properties = (parameters?.['properties'] as AstNode[] | undefined) ?? [];
  const idProperty = properties.find((p) => (p['key'] as AstNode | undefined)?.['name'] === 'iv_id');
  const value = idProperty?.['value'] as AstNode | undefined;
  const literal = ((value?.['arguments'] as AstNode[] | undefined) ?? []).find((a) => a.type === 'StringLiteral');
  const id = literal?.['value'];
  return typeof id === 'string' ? id : undefined;
}

function isMember(node: AstNode | undefined, property: string): boolean {
  return (
    node?.type === 'MemberExpression' &&
    node['computed'] !== true &&
    (node['property'] as AstNode | undefined)?.['name'] === property
  );
}

/** Babel marks `(x)` with `extra.parenthesized` and no own node; nothing to unwrap unless createParenthesizedExpressions. */
function unwrap(node: AstNode | undefined): AstNode | undefined {
  return node?.type === 'ParenthesizedExpression' ? unwrap(node['expression'] as AstNode) : node;
}

function walk(node: AstNode, visit: (node: AstNode) => void): void {
  visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments' || key === 'innerComments') {
      continue;
    }
    if (Array.isArray(value)) {
      for (const child of value) {
        if (isNode(child)) {
          walk(child, visit);
        }
      }
    } else if (isNode(value)) {
      walk(value, visit);
    }
  }
}

function isNode(value: unknown): value is AstNode {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string';
}
