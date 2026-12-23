// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Nodes, Statements, Structures, type ABAPFile, type ABAPObject } from '@abaplint/core';
import { compareStrings } from '../compare.js';
import { AbapProject, isCodeStatement, rangeOf, toAbapStatement } from '../parser/abap-project.js';
import type { SourceRange } from '../source.js';
import type { AbapMutation, AbapMutator, BlockBody, MutatorContext } from './abap-mutator.js';
import { createDefaultRegistry } from './builtin.js';
import { Chains } from './chains.js';
import { isDeclaration } from './declarations.js';
import { FileDirectives } from './directives.js';
import { MutatorFilter } from './filter.js';
import type { MutatorRegistry } from './registry.js';

/** A mutation found in a project, with its place and the original text it replaces. */
export interface FoundMutation extends AbapMutation {
  /** Group name of the mutator */
  readonly mutatorName: string;
  readonly objectType: string;
  readonly objectName: string;
  readonly file: string;
  /** Original source text of `range` */
  readonly original: string;
  /** The code unit, e.g. `ZCL_X=>METHOD_NAME`, `LCL_LOCAL=>RUN`, `FORM MY_FORM`, `FUNCTION Z_MY_FUNCTION` */
  readonly codeUnit: string;
  /** The statement with the mutation, tokens joined by single spaces (independent of layout) */
  readonly statement: string;
  /** Where this statement is, for a block body its header (`IF …`); a chained statement (`CLEAR: a, b.`) from its keyword on */
  readonly statementRange: SourceRange;
  /**
   * Set when a `Stryker disable` comment covers the mutation: it is not built in and reported as `Ignored` with this
   * reason
   */
  readonly ignoreReason?: string;
}

export interface FindMutationsOptions {
  /** Default: the built-in mutators */
  readonly registry?: MutatorRegistry;
  /** Default: all operators except those that are off by default */
  readonly filter?: MutatorFilter;
  /** Receives warnings, e.g. a `Stryker disable` comment that names an unknown mutator */
  readonly onWarning?: (message: string) => void;
}

/** The switch class of the bridge must never be mutated. */
const SWITCH_CLASS = 'ZCL_STRYKER_ABAP';

/** Code units whose bodies are mutated. Their boundaries (`METHOD`, `ENDMETHOD`, ...) are not switchable. */
const CODE_UNITS = [Structures.Method, Structures.Form, Structures.FunctionModule] as const;

/**
 * Runs the active mutators over the production code of a project: the bodies of methods, forms and function
 * modules. Test includes (`*.testclasses.abap`), classes defined `FOR TESTING` and the switch class are skipped.
 * The result is sorted by object, file and position, so it is the same on every run.
 */
export function findMutations(project: AbapProject, options: FindMutationsOptions = {}): FoundMutation[] {
  const registry = options.registry ?? createDefaultRegistry();
  const filter = options.filter ?? new MutatorFilter();
  const mutators = registry.list().filter((m) => filter.isMutatorActive(m));
  const known = new Set(
    registry
      .list()
      .flatMap((m) => [m.name, ...(m.operators ?? []).map((op) => `${m.name}.${op}`)].map((n) => n.toLowerCase())),
  );
  const warn = options.onWarning ?? (() => undefined);
  const found: FoundMutation[] = [];
  for (const obj of project.abapObjects()) {
    if (obj.getName().toUpperCase() === SWITCH_CLASS) {
      continue;
    }
    for (const file of obj.getABAPFiles()) {
      if (!file.getFilename().toLowerCase().endsWith('.testclasses.abap')) {
        const directives = FileDirectives.of(file);
        for (const { name, row } of directives.usedNames()) {
          if (!known.has(name)) {
            warn(
              `Unused 'Stryker disable/restore' comment: no mutator named '${name}' (${file.getFilename()}:${row}). ` +
                'Run "stryker-abap list-mutators" for the names.',
            );
          }
        }
        found.push(...mutateFile(project, obj, file, mutators, filter, directives));
      }
    }
  }
  return found;
}

/** A method, form or function module and its lines (1-based, from the opening to the end statement). */
export interface CodeUnit {
  readonly objectType: string;
  readonly objectName: string;
  readonly file: string;
  readonly first: number;
  readonly last: number;
  /** A method of a class defined `FOR TESTING` */
  readonly isTest: boolean;
}

/** All code units of a project, also those that are not mutated. */
export function codeUnits(project: AbapProject): CodeUnit[] {
  return project.abapObjects().flatMap((obj) =>
    obj.getABAPFiles().flatMap((file) => {
      const structure = file.getStructure();
      const testClasses = testClassNames(file);
      return (structure?.findAllStructuresMulti([...CODE_UNITS]) ?? []).map((unit) => ({
        objectType: obj.getType(),
        objectName: obj.getName(),
        file: file.getFilename(),
        first: unit.getFirstToken().getRow(),
        last: unit.getLastToken().getRow(),
        isTest: testClasses.has(classOf(structure!, unit) ?? ''),
      }));
    }),
  );
}

function mutateFile(
  project: AbapProject,
  obj: ABAPObject,
  file: ABAPFile,
  mutators: readonly AbapMutator[],
  filter: MutatorFilter,
  directives: FileDirectives,
): FoundMutation[] {
  const structure = file.getStructure();
  if (structure === undefined) {
    return [];
  }
  const lines = file.getRaw().split('\n');
  const textOf = (range: SourceRange) => textOfRange(lines, range);
  const testClasses = testClassNames(file);
  const chains = new Chains(file);
  const found: FoundMutation[] = [];
  for (const unit of structure.findAllStructuresMulti([...CODE_UNITS])) {
    const className = classOf(structure, unit);
    if (className !== undefined && testClasses.has(className)) {
      continue;
    }
    const codeUnit = codeUnitName(unit, className);
    const bodies = blockBodies(unit);
    const bodyOf = (s: Nodes.StatementNode): BlockBody | undefined => bodies.get(s);
    const parents = parentStructures(unit);
    const enclosing = (s: Nodes.StatementNode): Nodes.StructureNode[] => {
      const result: Nodes.StructureNode[] = [];
      for (let p = parents.get(s); p !== undefined; p = parents.get(p)) {
        result.push(p);
      }
      return result;
    };
    for (const node of switchableStatements(unit)) {
      const ctx: MutatorContext = { project, statement: toAbapStatement(obj, file, node), textOf, bodyOf, enclosing };
      for (const mutator of mutators) {
        for (const proposed of mutator.mutate(node, ctx)) {
          const mutation = chains.fit(node, proposed);
          if (mutation !== undefined && filter.isActive(mutator, mutation.operator)) {
            const ignoreReason = directives.isEmpty
              ? undefined
              : directives.ignoreReason(node, mutator.name, mutation.operator);
            found.push({
              ...mutation,
              mutatorName: mutator.name,
              objectType: obj.getType(),
              objectName: obj.getName(),
              file: file.getFilename(),
              original: textOf(mutation.range),
              codeUnit,
              statement: node
                .getTokens()
                .map((t) => t.getStr())
                .join(' '),
              statementRange: rangeOf(node),
              ...(ignoreReason === undefined ? {} : { ignoreReason }),
            });
          }
        }
      }
    }
  }
  const rank = new Map(mutators.map((m, i) => [m.name, i]));
  return withoutDuplicates(found.sort(compareFound), (m) => rank.get(m.mutatorName) ?? mutators.length);
}

/**
 * Drops mutations that change the same range to the same text as another one: they would be the same mutant
 * (`IF x = 1. SORT lt. ENDIF.` yields `IfBodyRemoval` and `SortRemoval` for the same statement). The group that
 * comes first in the registry wins, so a Stryker group beats an ABAP group (`AbapSubrc` yields `sy-subrc = 0` →
 * `<>` like `EqualityOperator`); within a group the first in the sorted order wins. The filter has already run,
 * so excluding one group keeps the other.
 */
function withoutDuplicates(found: FoundMutation[], rankOf: (m: FoundMutation) => number): FoundMutation[] {
  const winner = new Map<string, FoundMutation>();
  const keyOf = (m: FoundMutation) => {
    const { start, end } = m.range;
    return `${start.line}:${start.column}-${end.line}:${end.column}\u0000${m.replacement}`;
  };
  for (const m of found) {
    const key = keyOf(m);
    const current = winner.get(key);
    if (current === undefined || rankOf(m) < rankOf(current)) {
      winner.set(key, m);
    }
  }
  return found.filter((m) => winner.get(keyOf(m)) === m);
}

/** The opening statement of the unit (for "empty the body") and all code statements inside, except declarations. */
function* switchableStatements(unit: Nodes.StructureNode): Generator<Nodes.StatementNode> {
  const [header, ...rest] = unit.findAllStatementNodes();
  if (header !== undefined) {
    yield header;
  }
  if (rest.some(isInlineJavaScript)) {
    return;
  }
  for (const node of rest.slice(0, -1)) {
    if (isCodeStatement(node) && !isDeclaration(node)) {
      yield node;
    }
  }
}

/**
 * `WRITE '@KERNEL <JavaScript>'.`: open-abap writes JavaScript into the transpiled code this way, line by line. A switch
 * point around one line would cut that code apart, so of such a method only the whole body can be switched.
 */
function isInlineJavaScript(node: Nodes.StatementNode): boolean {
  return /^WRITE\s+['`]@KERNEL\b/i.test(node.concatTokens());
}

/** Maps every statement and structure inside the unit to the structure that contains it. */
function parentStructures(
  unit: Nodes.StructureNode,
): Map<Nodes.StatementNode | Nodes.StructureNode, Nodes.StructureNode> {
  const parents = new Map<Nodes.StatementNode | Nodes.StructureNode, Nodes.StructureNode>();
  const visit = (node: Nodes.StructureNode) => {
    for (const child of node.getChildren()) {
      if (child instanceof Nodes.StructureNode) {
        parents.set(child, node);
        visit(child);
      } else if (child instanceof Nodes.StatementNode) {
        parents.set(child, node);
      }
    }
  };
  visit(unit);
  return parents;
}

/** Maps every block-opening statement in the unit to the code statements of its body. */
function blockBodies(unit: Nodes.StructureNode): Map<Nodes.StatementNode, BlockBody> {
  const bodies = new Map<Nodes.StatementNode, BlockBody>();
  const visit = (node: Nodes.StructureNode) => {
    const [first] = node.getChildren();
    const body = node.findDirectStructure(Structures.Body);
    if (first instanceof Nodes.StatementNode && body !== undefined) {
      bodies.set(first, { statements: body.findAllStatementNodes().filter(isCodeStatement) });
    }
    for (const child of node.getChildren()) {
      if (child instanceof Nodes.StructureNode) {
        visit(child);
      }
    }
  };
  visit(unit);
  return bodies;
}

/** Names (upper case) of the local classes in the file whose definition says `FOR TESTING`. */
function testClassNames(file: ABAPFile): Set<string> {
  const names = new Set<string>();
  for (const node of file.getStatements()) {
    if (node.get() instanceof Statements.ClassDefinition && / FOR TESTING\b/i.test(node.concatTokens())) {
      names.add(node.getTokens()[1]?.getStr().toUpperCase() ?? '');
    }
  }
  return names;
}

/** Name (upper case) of the class implementation that contains the unit, `undefined` outside classes. */
function classOf(root: Nodes.StructureNode, unit: Nodes.StructureNode): string | undefined {
  for (const impl of root.findAllStructures(Structures.ClassImplementation)) {
    if (impl.findAllStructures(Structures.Method).includes(unit)) {
      return impl.getFirstStatement()?.getTokens()[1]?.getStr().toUpperCase() ?? '';
    }
  }
  return undefined;
}

/** `CLASS=>METHOD`, `FORM NAME` or `FUNCTION NAME`, upper case. */
function codeUnitName(unit: Nodes.StructureNode, className: string | undefined): string {
  const name = unit.getFirstStatement()?.getTokens()[1]?.getStr().toUpperCase() ?? '';
  if (unit.get() instanceof Structures.Method) {
    return `${className ?? ''}=>${name}`;
  }
  return `${unit.get() instanceof Structures.Form ? 'FORM' : 'FUNCTION'} ${name}`;
}

/** Text of a range; lines and columns are 1-based, the end is exclusive. */
function textOfRange(lines: readonly string[], range: SourceRange): string {
  const { start, end } = range;
  if (start.line === end.line) {
    return (lines[start.line - 1] ?? '').slice(start.column - 1, end.column - 1);
  }
  const parts = [(lines[start.line - 1] ?? '').slice(start.column - 1)];
  for (let line = start.line + 1; line < end.line; line++) {
    parts.push(lines[line - 1] ?? '');
  }
  parts.push((lines[end.line - 1] ?? '').slice(0, end.column - 1));
  return parts.join('\n').replace(/\r/g, '');
}

function compareFound(a: FoundMutation, b: FoundMutation): number {
  return (
    a.range.start.line - b.range.start.line ||
    a.range.start.column - b.range.start.column ||
    a.range.end.line - b.range.end.line ||
    a.range.end.column - b.range.end.column ||
    compareStrings(a.mutatorName, b.mutatorName) ||
    compareStrings(a.operator, b.operator) ||
    compareStrings(a.replacement, b.replacement)
  );
}
