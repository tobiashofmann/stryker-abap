// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements, type Token } from '@abaplint/core';
import { rangeOf } from '../parser/abap-project.js';
import { closest } from '../similar-names.js';
import type { SourceRange } from '../source.js';
import {
  defineAbapMutator,
  type AbapMutation,
  type AbapMutator,
  type MutatorContext,
} from '../mutators/abap-mutator.js';
import { compareNegation, keywordCaseOf } from '../mutators/abap/util.js';
import { BLOCK_HEADERS, OPEN_SQL, mutableStatement, scopeOf, tokenRange } from '../mutators/stryker/util.js';

/** One rule of `stryker-abap.rules.json`. */
export interface RuleDefinition {
  readonly name: string;
  readonly description?: string;
  readonly match: {
    readonly statement?: string;
    readonly expression?: string;
    readonly pattern?: string;
    readonly regex?: string;
  };
  readonly action:
    | { readonly type: 'remove' }
    | { readonly type: 'replace'; readonly with: string }
    | { readonly type: 'swap'; readonly tokens: readonly [number, number] }
    | { readonly type: 'negate' };
}

/** Operator name of a rule, by action: `CustomLoggerRemoval.Removal`, `CustomCurrencySwap.Replacement`. */
export const RULE_OPERATORS = { remove: 'Removal', replace: 'Replacement', swap: 'Swap', negate: 'Negation' } as const;

/** A rule that cannot be used; the message names the rule and what is wrong. */
export class RuleError extends Error {}

type NodeClass = new () => object;

/** Statements whose condition `negate` negates. */
const CONDITION_STATEMENTS = ['If', 'ElseIf', 'While', 'Check', 'Assert'] as const;
/** Expressions `negate` can negate. */
const CONDITION_EXPRESSIONS = ['Compare', 'Cond'] as const;
/** Statements the rules never see, like every built-in mutator except `AbapSql*` (see `mutableStatement`). */
const OPEN_SQL_NAMES: readonly string[] = OPEN_SQL.map((t) => t.name);

/**
 * Turns a rule into a mutator of origin `custom` with one operator (by its action, {@link RULE_OPERATORS}). Checks
 * what the JSON schema cannot: the abaplint class names, the combination of match and action, the regular
 * expression and the placeholders. `where` names the rule in error messages, e.g. `rules.json: rules[1]`.
 */
export function ruleMutator(rule: RuleDefinition, where: string): AbapMutator {
  const fail = (message: string): never => {
    throw new RuleError(`${where} (${rule.name}): ${message}`);
  };
  const { statement, expression, pattern, regex } = rule.match;
  if ((statement === undefined) === (expression === undefined)) {
    fail('match needs exactly one of "statement" and "expression"');
  }
  if (pattern !== undefined && regex !== undefined) {
    fail('match takes "pattern" or "regex", not both');
  }
  const nodeClass =
    statement !== undefined
      ? classOf(Statements, statement, 'statement', 'Statements', fail)
      : classOf(Expressions, expression!, 'expression', 'Expressions', fail);
  if (statement !== undefined && OPEN_SQL_NAMES.includes(statement)) {
    fail(`Open SQL statements ("${statement}") are not mutated by custom rules`);
  }
  let search: RegExp | undefined;
  if (regex !== undefined) {
    try {
      search = new RegExp(regex);
    } catch (error) {
      fail(`"regex" is no valid regular expression: ${(error as Error).message}`);
    }
  } else if (pattern !== undefined) {
    search = globToRegExp(normalize(pattern));
  }

  const action = rule.action;
  const allowed: Record<RuleDefinition['action']['type'], readonly string[]> = {
    remove: [],
    replace: ['with'],
    swap: ['tokens'],
    negate: [],
  };
  const extra = Object.keys(action).find((k) => k !== 'type' && !allowed[action.type].includes(k));
  if (extra !== undefined) {
    fail(`action "${action.type}" takes no "${extra}"`);
  }
  if (action.type === 'replace' && typeof action.with !== 'string') {
    fail('action "replace" needs "with"');
  }
  if (action.type === 'swap' && !Array.isArray(action.tokens)) {
    fail('action "swap" needs "tokens": [i, j]');
  }
  if (action.type === 'remove' && statement !== undefined && isBlockStatement(nodeClass)) {
    fail(`"remove" cannot remove "${statement}": it opens or closes a block; remove the statements inside`);
  }
  if (action.type === 'negate') {
    const allowed: readonly string[] = statement !== undefined ? CONDITION_STATEMENTS : CONDITION_EXPRESSIONS;
    if (!allowed.includes(statement ?? expression!)) {
      fail(`"negate" needs a condition: statement ${CONDITION_STATEMENTS.join('/')} or expression Compare/Cond`);
    }
  }
  if (action.type === 'replace') {
    const groups = [...action.with.matchAll(/\$(\d+)/g)].map((m) => Number(m[1]));
    if (groups.length > 0 && regex === undefined) {
      fail('"$1", "$2", … in "with" need "regex" with groups');
    }
    const max = search === undefined || regex === undefined ? 0 : groupCount(search);
    const missing = groups.find((g) => g < 1 || g > max);
    if (missing !== undefined && regex !== undefined) {
      fail(`"with" uses $${missing}, but "regex" has ${max} group(s)`);
    }
  }
  if (action.type === 'swap' && action.tokens[0] === action.tokens[1]) {
    fail('"swap" needs two different tokens');
  }

  const operator = RULE_OPERATORS[action.type];
  return defineAbapMutator({
    name: rule.name,
    origin: 'custom',
    description: rule.description ?? `Custom rule (${where})`,
    operators: [operator],
    *mutate(node, ctx) {
      const owner = mutableStatement(node);
      if (owner === undefined) {
        return;
      }
      const candidates =
        statement !== undefined
          ? owner.get() instanceof nodeClass
            ? [owner]
            : []
          : owner.findAllExpressionsRecursive(nodeClass as never);
      for (const candidate of candidates) {
        const text = normalizedText(candidate);
        const match = search === undefined ? undefined : search.exec(text);
        if (search !== undefined && match === null) {
          continue;
        }
        const change = apply(candidate, action, match ?? undefined, ctx);
        if (change !== undefined) {
          yield { operator, ...change, scope: scopeOf(owner, ctx) } satisfies AbapMutation;
        }
      }
    },
  });
}

function apply(
  node: Nodes.StatementNode | Nodes.ExpressionNode,
  action: RuleDefinition['action'],
  match: RegExpExecArray | undefined,
  ctx: MutatorContext,
): { range: SourceRange; replacement: string } | undefined {
  const tokens = codeTokens(node);
  const range = tokenRange(tokens[0]!, tokens[tokens.length - 1]);
  switch (action.type) {
    case 'remove':
      if (node instanceof Nodes.StatementNode && ctx.bodyOf(node) !== undefined) {
        return undefined;
      }
      return { range: node instanceof Nodes.StatementNode ? rangeOf(node) : range, replacement: '' };
    case 'replace': {
      const replacement = action.with
        .replace(/\$\{token:(\d+)\}/g, (all, n: string) => tokens[Number(n) - 1]?.getStr() ?? all)
        .replace(/\$(\d+)/g, (all, n: string) => match?.[Number(n)] ?? all);
      return { range, replacement };
    }
    case 'swap': {
      const [i, j] = [...action.tokens].sort((a, b) => a - b) as [number, number];
      const first = tokens[i - 1];
      const second = tokens[j - 1];
      if (first === undefined || second === undefined) {
        return undefined;
      }
      const between = ctx.textOf({ start: rangeOf(first).end, end: rangeOf(second).start });
      return { range: tokenRange(first, second), replacement: `${second.getStr()}${between}${first.getStr()}` };
    }
    case 'negate':
      return negation(node, ctx);
  }
}

/** The condition of the node negated: one comparison like `EqualityOperator`, otherwise `NOT ( … )`. */
function negation(
  node: Nodes.StatementNode | Nodes.ExpressionNode,
  ctx: MutatorContext,
): { range: SourceRange; replacement: string } | undefined {
  const statement = ctx.statement.node;
  const keyword = keywordCaseOf(statement);
  const cond =
    node instanceof Nodes.StatementNode
      ? node.findDirectExpression(Expressions.Cond)
      : node.get() instanceof Expressions.Cond
        ? node
        : undefined;
  const compare =
    node instanceof Nodes.ExpressionNode && node.get() instanceof Expressions.Compare
      ? node
      : cond?.getChildren().length === 1 && cond.getChildren()[0]?.get() instanceof Expressions.Compare
        ? (cond.getChildren()[0] as Nodes.ExpressionNode)
        : undefined;
  const single = compare === undefined ? undefined : compareNegation(compare, ctx, keyword);
  if (single !== undefined) {
    return single;
  }
  const target = cond ?? compare;
  if (target === undefined) {
    return undefined;
  }
  const range = rangeOf(target);
  return { range, replacement: `${keyword('NOT')} ( ${ctx.textOf(range)} )` };
}

/** The tokens of a node without the closing period of a statement. */
function codeTokens(node: Nodes.StatementNode | Nodes.ExpressionNode): readonly Token[] {
  const tokens = node.getTokens();
  return node instanceof Nodes.StatementNode && tokens.length > 1 && tokens[tokens.length - 1]?.getStr() === '.'
    ? tokens.slice(0, -1)
    : tokens;
}

/**
 * The text a pattern or regex sees: the tokens as written, whitespace between them collapsed to one space,
 * upper case outside literals, without the closing period of a statement. `zcl_logger=>log( 'Hi' ).` →
 * `ZCL_LOGGER=>LOG( 'Hi' )`.
 */
export function normalizedText(node: Nodes.StatementNode | Nodes.ExpressionNode): string {
  const tokens = codeTokens(node);
  let text = '';
  tokens.forEach((token, i) => {
    const previous = tokens[i - 1];
    if (previous !== undefined) {
      const end = previous.getEnd();
      const start = token.getStart();
      if (end.getRow() !== start.getRow() || end.getCol() !== start.getCol()) {
        text += ' ';
      }
    }
    text += token.getStr();
  });
  return normalize(text);
}

/** Upper case and single spaces outside literals ('…', `…`, |…|); literals stay as written. */
export function normalize(text: string): string {
  let result = '';
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    if (c === "'" || c === '`' || c === '|') {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === c && text[j + 1] === c && c !== '|') {
          j += 2;
          continue;
        }
        if (text[j] === c) {
          break;
        }
        j++;
      }
      result += text.slice(i, j + 1);
      i = j + 1;
    } else if (/\s/.test(c)) {
      result += result.endsWith(' ') ? '' : ' ';
      i++;
    } else {
      result += c.toUpperCase();
      i++;
    }
  }
  return result.trim();
}

/** Whole-text match: `*` any text (also `/`, so division and namespaces work), `?` one character. */
function globToRegExp(glob: string): RegExp {
  const body = [...glob]
    .map((c) => (c === '*' ? '.*' : c === '?' ? '.' : c.replace(/[\\^$.+()[\]{}|]/g, '\\$&')))
    .join('');
  return new RegExp(`^${body}$`, 's');
}

function groupCount(regex: RegExp): number {
  return (new RegExp(`${regex.source}|`).exec('')?.length ?? 1) - 1;
}

function classOf(
  namespace: object,
  name: string,
  kind: string,
  label: string,
  fail: (message: string) => never,
): NodeClass {
  const found = (namespace as Record<string, unknown>)[name];
  if (typeof found === 'function') {
    return found as NodeClass;
  }
  const names = Object.keys(namespace).filter((k) => typeof (namespace as Record<string, unknown>)[k] === 'function');
  const suggestion = closest(name, names);
  return fail(
    `match.${kind} "${name}" is no abaplint ${kind} (${label}.*)` +
      (suggestion === undefined ? '' : `; did you mean "${suggestion}"?`),
  );
}

function isBlockStatement(nodeClass: NodeClass): boolean {
  return (
    BLOCK_HEADERS.some((t) => (t as unknown) === nodeClass) ||
    /^End/.test(nodeClass.name) ||
    ['MethodImplementation', 'Form', 'FunctionModule'].includes(nodeClass.name)
  );
}
