// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { basename } from 'node:path';
import {
  Comment,
  Empty,
  Expressions,
  Nodes,
  Structures,
  Unknown,
  type ABAPFile,
  type ABAPObject,
  type IRegistry,
  type Issue,
  type Token,
} from '@abaplint/core';
import { builtinMutators } from '../mutators/builtin.js';
import { isDeclaration } from '../mutators/declarations.js';
import type { FoundMutation } from '../mutators/find-mutations.js';
import { BLOCK_HEADERS } from '../mutators/stryker/util.js';
import type { AbapProject, AbapVersion } from '../parser/abap-project.js';
import type { AbapSourceFile } from '../source.js';
import { identifyMutations, type IdentifiedMutation } from './mutant-id.js';
import { SourceText, applyEdits, overlaps, type TextEdit } from './source-text.js';
import { Validator, checkVariants, checkVariantsInWorkers, variantWorkers, type VariantTask } from './variant-check.js';

/** The switch class of the bridge (package `@abap/stryker-abap-lib`). */
export const SWITCH_CLASS = 'ZCL_STRYKER_ABAP';

/** A mutation that was not built into the code because the variant is not valid ABAP. */
export interface CompileErrorMutation extends IdentifiedMutation {
  /** abaplint issues of the variant */
  readonly reason: string;
}

/** A mutation a `Stryker disable` comment covers: not built in, reported as `Ignored`. */
export interface IgnoredMutation extends IdentifiedMutation {
  readonly ignoreReason: string;
}

/** An object with syntax errors before mutation: they would hide the errors of the variants. */
export interface InvalidObject {
  /** Object type and name, e.g. `CLAS`, `ZCL_X` */
  readonly type: string;
  readonly name: string;
  /** abaplint issues of the object */
  readonly reason: string;
}

export interface SchemataResult {
  /** All files of the project; files with mutants contain the switch points */
  readonly files: AbapSourceFile[];
  /** Mutants built in as switch points, in the order of the input */
  readonly mutants: IdentifiedMutation[];
  /** Mutants left out because their variant does not pass the syntax check (reported as `CompileError`) */
  readonly compileErrors: CompileErrorMutation[];
  /** Mutants left out because a `Stryker disable` comment covers them (reported as `Ignored`), not syntax checked */
  readonly ignored: IgnoredMutation[];
  /** Objects that keep their original code because it has syntax errors; their mutations are in no other list */
  readonly invalidObjects: InvalidObject[];
  /** How many variants were syntax checked one by one, see {@link SchemataOptions.checkVariants} */
  readonly checkedVariants: number;
}

export interface SchemataOptions {
  /** ABAP version of the syntax check; the one the project was parsed with. Default as for `AbapProject` */
  readonly version?: AbapVersion;
  /** Check the result with abaplint (default `true`). Off only for tests of the text layout. */
  readonly validate?: boolean;
  /**
   * Syntax check every variant on its own (about 30 ms per mutant in one thread) instead of the assembled files.
   * Default `false`: the assembled files are checked, and only objects whose errors cannot be assigned to single mutants
   * that way are checked variant by variant. The mutants and compile errors are the same either way.
   */
  readonly checkVariants?: boolean;
  /**
   * Objects the project uses but does not own (other Z packages, open-abap, DDIC stubs). They are loaded for the
   * syntax check only: they are not mutated, not checked themselves and not part of {@link SchemataResult.files}.
   */
  readonly dependencies?: readonly AbapSourceFile[];
}

/**
 * Builds the mutations into the ABAP source as switch points:
 *
 * ```abap
 * IF zcl_stryker_abap=>original( '<id>' ) = abap_true.
 *   <original, with the switch points of inner mutants>
 * ELSE.
 *   <the original with exactly this one mutation>
 * ENDIF.
 * ```
 *
 * - The switched unit is the statement with the mutation; a mutation in a block header (`IF`, `ELSEIF`, `WHEN`,
 *   `CATCH`, …) switches the whole construct up to its end keyword (`ENDIF`, `ENDCASE`, `ENDTRY`); a mutation that
 *   empties whole statements (`MethodBodyRemoval`, `SortRemoval`) switches exactly these statements.
 * - Several mutants of one unit are chained: each variant contains exactly one mutation.
 * - The original branch comes first, so inline declarations are declared before the mutant branch. In the mutant
 *   branch they become plain references (`DATA(x)` → `x`, `FIELD-SYMBOL(<fs>)` → `<fs>`), and declarations
 *   (`DATA`, `TYPES`, …) are left out, because the original branch declared them already.
 * - With validation, every variant is syntax checked in its final form; invalid ones become compile errors.
 *
 * The project must contain the switch class `ZCL_STRYKER_ABAP`. Objects with syntax errors are not mutated and listed in
 * {@link SchemataResult.invalidObjects}.
 */
export function generateSchemata(
  project: AbapProject,
  mutations: readonly FoundMutation[],
  options: SchemataOptions = {},
): SchemataResult {
  const plan = planSchemata(project, mutations, options);
  const check = separateCheck(plan, options);
  if (check === undefined) {
    return finishSchemata(plan);
  }
  return finishSchemata(plan, check, checkVariants(check.validator, check.bases, check.tasks));
}

/**
 * {@link generateSchemata} with the check of single variants, where it is needed, spread over worker threads (one per CPU core, at most
 * four, or {@link AsyncSchemataOptions.workers}). The result is the same: the variants do not depend on each other,
 * and their results are applied in the same order.
 */
export async function generateSchemataAsync(
  project: AbapProject,
  mutations: readonly FoundMutation[],
  options: AsyncSchemataOptions = {},
): Promise<SchemataResult> {
  const plan = planSchemata(project, mutations, options);
  const check = separateCheck(plan, options);
  if (check === undefined) {
    return finishSchemata(plan);
  }
  const { validator, bases, tasks } = check;
  const workers = variantWorkers(tasks.length, options.workers);
  const issues =
    workers <= 1
      ? checkVariants(validator, bases, tasks)
      : await checkVariantsInWorkers(
          {
            files: plan.files,
            dependencies: plan.dependencies,
            bases,
            tasks,
            ...(plan.version === undefined ? {} : { version: plan.version }),
          },
          workers,
        );
  return finishSchemata(plan, check, issues);
}

export interface AsyncSchemataOptions extends SchemataOptions {
  /** Most worker threads for the variant check; default the number of CPU cores, at most four; 1 checks in this thread */
  readonly workers?: number;
}

/** The schemata per file, before any syntax check of them. */
interface SchemataPlan {
  readonly identified: readonly IdentifiedMutation[];
  readonly ignored: IgnoredMutation[];
  readonly files: AbapSourceFile[];
  readonly dependencies: AbapSourceFile[];
  readonly schemata: Map<string, FileSchemata>;
  readonly compileErrors: CompileErrorMutation[];
  readonly invalidObjects: InvalidObject[];
  readonly version?: AbapVersion;
  /** The project before mutation; set when validating */
  readonly validator?: Validator;
}

function planSchemata(
  project: AbapProject,
  mutations: readonly FoundMutation[],
  options: SchemataOptions,
): SchemataPlan {
  const validate = options.validate ?? true;
  // Ignored mutations keep their place in the IDs: disabling one mutant does not change the IDs of the others
  const all = identifyMutations(mutations);
  const ignored = all.filter((m): m is IgnoredMutation => m.ignoreReason !== undefined);
  const identified = all.filter((m) => m.ignoreReason === undefined);
  const files = projectFiles(project.registry);
  const empty = {
    identified,
    ignored,
    files,
    dependencies: [],
    schemata: new Map(),
    compileErrors: [],
    invalidObjects: [],
  };
  if (identified.length === 0) {
    return empty;
  }
  if (project.registry.getObject('CLAS', SWITCH_CLASS) === undefined) {
    throw new Error(`The switch class ${SWITCH_CLASS} is missing: add the sources of @abap/stryker-abap-lib`);
  }

  const compileErrors: CompileErrorMutation[] = [];
  const schemata = new Map<string, FileSchemata>();
  const byFile = Map.groupBy(identified, (m) => m.file);
  for (const [obj, file] of abapFiles(project)) {
    const own = byFile.get(file.getFilename());
    if (own !== undefined) {
      schemata.set(file.getFilename(), new FileSchemata(obj, file, own));
    }
  }
  const plan = {
    identified,
    ignored,
    files,
    schemata,
    compileErrors,
    invalidObjects: [],
    ...(options.version === undefined ? {} : { version: options.version }),
  };
  if (!validate) {
    compileErrors.push(...[...schemata.values()].flatMap((fs) => fs.rejected));
    return { ...plan, dependencies: [] };
  }

  const dependencies = withoutOwnFiles(options.dependencies ?? [], files);
  const validator = new Validator(files, dependencies, options.version);
  const { invalidObjects, invalidFiles } = findInvalid(validator, schemata.values());
  for (const file of invalidFiles) {
    schemata.delete(file);
  }
  for (const fs of schemata.values()) {
    compileErrors.push(...fs.rejected);
  }
  return {
    ...plan,
    ignored: ignored.filter((m) => !invalidFiles.has(m.file)),
    invalidObjects,
    dependencies,
    validator,
  };
}

/** The objects with syntax errors before mutation, each once, and all their files. */
function findInvalid(
  validator: Validator,
  schemata: Iterable<FileSchemata>,
): { invalidObjects: InvalidObject[]; invalidFiles: Set<string> } {
  const invalidObjects: InvalidObject[] = [];
  const invalidFiles = new Set<string>();
  for (const obj of new Set([...schemata].map((fs) => fs.obj))) {
    const issues = validator.issues(obj.getType(), obj.getName());
    if (issues.length > 0) {
      invalidObjects.push({ type: obj.getType(), name: obj.getName(), reason: issues.join('; ') });
      obj.getFiles().forEach((f) => invalidFiles.add(f.getFilename()));
    }
  }
  return { invalidObjects, invalidFiles };
}

/** The variants to check one by one, with everything that takes. */
interface SeparateCheck {
  readonly validator: Validator;
  readonly bases: Record<string, string>;
  readonly tasks: VariantTask[];
  /** The mutant of each task, same order */
  readonly variants: { readonly fs: FileSchemata; readonly mutant: IdentifiedMutation }[];
  /** The assembled files, if they have been checked before */
  readonly assembled?: AssembledFiles;
}

/**
 * Checks the assembled files and returns what still has to be checked variant by variant: the objects whose errors do
 * not show which mutants cause them, or all with `checkVariants`. `undefined` if nothing is left to check.
 */
function separateCheck(plan: SchemataPlan, options: SchemataOptions): SeparateCheck | undefined {
  const { validator, schemata } = plan;
  if (validator === undefined || schemata.size === 0) {
    return undefined;
  }
  const check: SeparateCheck = { validator, bases: {}, tasks: [], variants: [] };
  const all = [...schemata.values()];
  if (options.checkVariants === true) {
    all.forEach((fs) => addVariants(check, fs));
    return check;
  }
  const assembled = new AssembledFiles(plan);
  const unclear = checkAssembled(plan, validator, assembled);
  if (unclear.size === 0) {
    return undefined;
  }
  all.filter((fs) => unclear.has(fs.obj)).forEach((fs) => addVariants(check, fs));
  return { ...check, assembled };
}

function addVariants({ bases, tasks, variants }: SeparateCheck, fs: FileSchemata): void {
  bases[fs.path] = fs.baseText;
  for (const { unit, mutant } of fs.variants()) {
    tasks.push(variantTask(fs, unit, mutant));
    variants.push({ fs, mutant });
  }
}

function variantTask(fs: FileSchemata, unit: Unit, mutant: IdentifiedMutation): VariantTask {
  return { type: fs.obj.getType(), name: fs.obj.getName(), path: fs.path, ...fs.variantSplice(unit, mutant) };
}

/** The project with all switch points built in. */
class AssembledFiles {
  private readonly rendered: Map<string, Rendered>;
  private readonly validator: Validator;

  constructor(plan: SchemataPlan) {
    this.rendered = new Map([...plan.schemata].map(([path, fs]) => [path, fs.render()]));
    this.validator = new Validator(
      plan.files.map((f) => ({ path: f.path, content: this.rendered.get(f.path)?.text ?? f.content })),
      plan.dependencies,
      plan.version,
    );
  }

  issues(obj: ABAPObject): readonly Issue[] {
    return this.validator.findIssues(obj.getType(), obj.getName());
  }

  /** The innermost mutant whose switch point contains the issue */
  mutantAt(issue: Issue): IdentifiedMutation | undefined {
    return this.rendered.get(issue.getFilename())?.mutantAt(issue.getStart().getRow());
  }

  /** Builds the file again after mutants were taken out. */
  update(fs: FileSchemata): void {
    const rendered = fs.render();
    this.rendered.set(fs.path, rendered);
    this.validator.update(fs.path, rendered.text);
  }

  /** Puts the file back without switch points. */
  reset(fs: FileSchemata): void {
    this.rendered.delete(fs.path);
    this.validator.update(fs.path, fs.baseText);
  }
}

/**
 * How often the assembled files of an object are checked at most before its variants are checked one by one. abaplint
 * reports all errors at once, so more than two rounds are rare: a parser error can hide a syntax error of the same mutant
 * or of an outer one.
 */
const MAX_ROUNDS = 5;

/**
 * Checks the assembled files and takes out the mutants that break them. A mutant is only taken out if its variant is
 * also invalid on its own. Returns the objects for which this is not enough: an error that belongs to no invalid
 * mutant, too many rounds, or replacements that can make another variant valid.
 */
function checkAssembled(plan: SchemataPlan, validator: Validator, assembled: AssembledFiles): Set<ABAPObject> {
  const byObject = Map.groupBy(plan.schemata.values(), (fs) => fs.obj);
  const unclear = new Set<ABAPObject>();
  const giveUp = (obj: ABAPObject) => {
    unclear.add(obj);
    byObject.get(obj)?.forEach((fs) => assembled.reset(fs));
    byObject.delete(obj);
  };
  const rounds = new Map<ABAPObject, number>();
  for (const [obj, own] of [...byObject]) {
    if (own.some((fs) => fs.mutants().some(affectsOthers))) {
      giveUp(obj);
    }
  }

  let pending = [...byObject.keys()];
  while (pending.length > 0) {
    const failed = pending.flatMap((obj) => {
      const issues = assembled.issues(obj);
      return issues.length === 0 ? [] : [{ obj, issues }];
    });
    for (const { obj, issues } of failed) {
      const round = (rounds.get(obj) ?? 0) + 1;
      rounds.set(obj, round);
      const invalid = round > MAX_ROUNDS ? undefined : invalidMutants(plan, validator, assembled, issues);
      if (invalid === undefined) {
        giveUp(obj);
        continue;
      }
      for (const { fs, mutant, reason } of invalid) {
        plan.compileErrors.push({ ...mutant, reason });
        fs.remove(mutant);
      }
      new Set(invalid.map(({ fs }) => fs)).forEach((fs) => assembled.update(fs));
    }
    // After the last repair everything is checked once more: an include can be part of another object
    const repaired = failed.map(({ obj }) => obj).filter((obj) => !unclear.has(obj));
    const complete = pending.length === byObject.size;
    pending = repaired.length > 0 ? repaired : failed.length === 0 && complete ? [] : [...byObject.keys()];
  }
  return unclear;
}

/** The mutants the issues point to, or `undefined` if one of them is valid on its own or an issue points to none. */
function invalidMutants(
  { schemata }: SchemataPlan,
  validator: Validator,
  assembled: AssembledFiles,
  issues: readonly Issue[],
): { fs: FileSchemata; mutant: IdentifiedMutation; reason: string }[] | undefined {
  const found = new Map<string, { fs: FileSchemata; mutant: IdentifiedMutation; reason: string }>();
  for (const issue of issues) {
    const fs = schemata.get(issue.getFilename());
    const mutant = assembled.mutantAt(issue);
    const unit = mutant === undefined ? undefined : fs?.unitOf(mutant);
    if (fs === undefined || mutant === undefined || unit === undefined) {
      return undefined;
    }
    if (found.has(mutant.id)) {
      continue;
    }
    const [reasons] = checkVariants(validator, { [fs.path]: fs.baseText }, [variantTask(fs, unit, mutant)]);
    if (reasons === undefined || reasons.length === 0) {
      return undefined;
    }
    found.set(mutant.id, { fs, mutant, reason: reasons.join('; ') });
  }
  return [...found.values()];
}

/**
 * Whether the replacement declares something or has more than one statement (custom mutators only, the built-in ones do neither in a way that matters). The
 * assembled file can then be valid although a variant is not: it uses a variable that only another variant declares,
 * or closes a block that another one opens.
 */
function affectsOthers({ mutatorName, replacement }: IdentifiedMutation): boolean {
  if (builtinMutators.some((m) => m.name === mutatorName)) {
    return false;
  }
  const code = replacement.replace(/'(?:[^']|'')*'|`(?:[^`]|``)*`/g, "''");
  return (
    /(?<![\w-])(?:DATA|FINAL|FIELD-SYMBOL)\(/i.test(code) ||
    /^\s*(?:DATA|STATICS|CONSTANTS|TYPES|FIELD-SYMBOLS)[\s:]/i.test(code) ||
    /\.\s*[a-z<@]/i.test(code)
  );
}

/** Applies the results of the separate check (issues per task), checks the assembled files again and renders them. */
function finishSchemata(plan: SchemataPlan, check?: SeparateCheck, issues: readonly string[][] = []): SchemataResult {
  const { schemata, compileErrors } = plan;
  if (check !== undefined) {
    check.variants.forEach(({ fs, mutant }, i) => {
      const found = issues[i] ?? [];
      if (found.length > 0) {
        compileErrors.push({ ...mutant, reason: found.join('; ') });
        fs.remove(mutant);
      }
    });
    const assembled = check.assembled ?? new AssembledFiles(plan);
    if (check.assembled !== undefined) {
      new Set(check.variants.map(({ fs }) => fs)).forEach((fs) => assembled.update(fs));
    }
    compileErrors.push(...checkResult(assembled, schemata));
  }

  return resultOf(plan, check?.tasks.length ?? 0);
}

function resultOf(plan: SchemataPlan, checkedVariants: number): SchemataResult {
  const { identified, ignored, files, schemata, compileErrors, invalidObjects } = plan;
  const placed = new Set([...schemata.values()].flatMap((fs) => fs.mutants()).map((m) => m.id));
  const failed = new Map(compileErrors.map((e) => [e.id, e]));
  const result: SchemataResult = {
    files: files.map((f) => {
      const fs = schemata.get(f.path);
      return fs === undefined ? f : { path: f.path, content: fs.render().text };
    }),
    mutants: identified.filter((m) => placed.has(m.id)),
    compileErrors: identified.flatMap((m) => {
      const error = failed.get(m.id);
      return error === undefined ? [] : [error];
    }),
    ignored,
    invalidObjects,
    checkedVariants,
  };
  plans.set(result, plan);
  return result;
}

/** What each result was built from, for {@link variantAt} and {@link rejectMutants}. */
const plans = new WeakMap<SchemataResult, SchemataPlan>();

/**
 * The mutant whose variant (the code after `ELSE`) contains this line of a generated file; `undefined` for original
 * code, also inside a switch point.
 */
export function variantAt(result: SchemataResult, file: string, line: number): IdentifiedMutation | undefined {
  return plans.get(result)?.schemata.get(file)?.render().variantAt(line);
}

/**
 * The result without these mutants (reason by ID), which become compile errors: for errors that only a later build step
 * finds. `result` must not be used afterwards.
 */
export function rejectMutants(result: SchemataResult, reasons: ReadonlyMap<string, string>): SchemataResult {
  const plan = plans.get(result);
  if (plan === undefined) {
    throw new Error('Not a result of generateSchemata');
  }
  for (const fs of plan.schemata.values()) {
    for (const mutant of fs.mutants()) {
      const reason = reasons.get(mutant.id);
      if (reason !== undefined && fs.remove(mutant)) {
        plan.compileErrors.push({ ...mutant, reason });
      }
    }
  }
  return resultOf(plan, result.checkedVariants);
}

/**
 * Checks the assembled files after the separate check: a switch point that breaks them although its variant is valid
 * on its own is taken out and the check repeated.
 */
function checkResult(assembled: AssembledFiles, schemata: Map<string, FileSchemata>): CompileErrorMutation[] {
  const errors: CompileErrorMutation[] = [];
  const objects = new Set([...schemata.values()].map((fs) => fs.obj));
  for (;;) {
    const issues = [...objects].flatMap((o) => assembled.issues(o)).filter((i) => schemata.has(i.getFilename()));
    if (issues.length === 0) {
      return errors;
    }
    const changed = new Set<FileSchemata>();
    for (const issue of issues) {
      const fs = schemata.get(issue.getFilename());
      const mutant = assembled.mutantAt(issue);
      if (fs !== undefined && mutant !== undefined && fs.remove(mutant)) {
        errors.push({ ...mutant, reason: `${issue.getKey()} ${issue.getMessage()}` });
        changed.add(fs);
      }
    }
    if (changed.size === 0) {
      const [issue] = issues;
      throw new Error(
        `Switch points broke ${issue?.getFilename()} outside any mutant: ${issue?.getKey()} ${issue?.getMessage()}`,
      );
    }
    changed.forEach((fs) => assembled.update(fs));
  }
}

/** A switched region of a file (offsets in the original text) and the mutants switched there, in chain order. */
interface Unit {
  readonly start: number;
  readonly end: number;
  readonly mutants: IdentifiedMutation[];
  readonly children: Unit[];
}

interface Rendered {
  readonly text: string;
  /** The innermost mutant whose switch point contains the line (1-based) */
  mutantAt(line: number): IdentifiedMutation | undefined;
  /** The mutant whose variant contains the line (1-based) */
  variantAt(line: number): IdentifiedMutation | undefined;
}

/** Structures that continue a construct: a mutation in their header switches the whole parent construct. */
const CONTINUATIONS = [
  Structures.ElseIf,
  Structures.Else,
  Structures.When,
  Structures.WhenType,
  Structures.Catch,
  Structures.Cleanup,
] as const;

class FileSchemata {
  readonly obj: ABAPObject;
  readonly path: string;
  readonly rejected: CompileErrorMutation[] = [];
  private readonly source: SourceText;
  private readonly statements: StatementIndex;
  private readonly rewrites = new Map<Unit, TextEdit[]>();
  private readonly chains = new Map<Token, OffsetRange>();
  private readonly roots: Unit[] = [];
  private readonly parents = new Map<Nodes.StatementNode | Nodes.StructureNode, Nodes.StructureNode>();

  constructor(obj: ABAPObject, file: ABAPFile, mutants: readonly IdentifiedMutation[]) {
    this.obj = obj;
    this.path = file.getFilename();
    const statements = file
      .getStatements()
      .filter((s) => !(s.get() instanceof Comment || s.get() instanceof Empty || s.get() instanceof Unknown));
    this.source = new SourceText(withoutFinal(file.getRaw(), statements));
    this.statements = new StatementIndex(statements, (s) => this.rangeOf(s));
    for (const statement of statements) {
      const colon = statement.getColon();
      if (colon !== undefined) {
        const { start, end } = this.rangeOf(statement);
        const chain = this.chains.get(colon) ?? { start, end };
        this.chains.set(colon, { start: Math.min(chain.start, start), end: Math.max(chain.end, end) });
      }
    }
    const structure = file.getStructure();
    if (structure !== undefined) {
      this.indexParents(structure);
    }
    this.buildUnits(mutants);
  }

  /** Every (unit, mutant) pair, for validation. */
  *variants(): Generator<{ unit: Unit; mutant: IdentifiedMutation }> {
    for (const unit of this.allUnits()) {
      for (const mutant of [...unit.mutants]) {
        yield { unit, mutant };
      }
    }
  }

  mutants(): IdentifiedMutation[] {
    return [...this.allUnits()].flatMap((u) => u.mutants);
  }

  /** The unit the mutant is switched in; `undefined` if it was not placed. */
  unitOf(mutant: IdentifiedMutation): Unit | undefined {
    return [...this.allUnits()].find((u) => u.mutants.includes(mutant));
  }

  /** Takes a mutant out of its unit; `false` if it was not placed. */
  remove(mutant: IdentifiedMutation): boolean {
    const unit = this.unitOf(mutant);
    unit?.mutants.splice(unit.mutants.indexOf(mutant), 1);
    return unit !== undefined;
  }

  /** The text the variants are made from: the file, with `FINAL(` declarations as `DATA(` */
  get baseText(): string {
    return this.source.text;
  }

  /**
   * The file with only this one switch point, the original branch without inner switch points, as a change of
   * {@link baseText}: `insert` in place of `start`…`end`.
   */
  variantSplice(unit: Unit, mutant: IdentifiedMutation): { start: number; end: number; insert: string } {
    const original = this.source.text.slice(unit.start, unit.end);
    return { start: unit.start, end: unit.end, insert: this.switchPoint(mutant, original, unit) };
  }

  render(): Rendered {
    const eol = this.source.eol;
    let out = '';
    const spans: { start: number; variant: number; end: number; mutant: IdentifiedMutation }[] = [];
    const renderRange = (start: number, end: number, children: readonly Unit[]) => {
      let pos = start;
      for (const child of children) {
        out += this.source.text.slice(pos, child.start);
        renderUnit(child);
        pos = child.end;
      }
      out += this.source.text.slice(pos, end);
    };
    const renderUnit = (unit: Unit) => {
      const indent = this.indentOf(unit);
      const starts: number[] = [];
      for (const mutant of unit.mutants) {
        starts.push(out.length);
        out += `${switchCondition(mutant.id)}${eol}${indent}`;
      }
      renderRange(unit.start, unit.end, unit.children);
      for (let i = unit.mutants.length - 1; i >= 0; i--) {
        const mutant = unit.mutants[i]!;
        out += `${eol}${indent}ELSE.${eol}`;
        const variant = out.length;
        out += `${this.indented(this.mutantCopy(unit, mutant), indent)}${indent}ENDIF.`;
        spans.push({ start: starts[i]!, variant, end: out.length, mutant });
      }
    };
    renderRange(0, this.source.text.length, this.roots);
    const text = new SourceText(out);
    return {
      text: out,
      variantAt: (line) =>
        spans.find((s) => text.lineOf(s.variant) <= line && line < text.lineOf(Math.max(s.start, s.end - 1)))?.mutant,
      mutantAt: (line) =>
        spans
          .filter((s) => text.lineOf(s.start) <= line && line <= text.lineOf(Math.max(s.start, s.end - 1)))
          .sort((a, b) => a.end - a.start - (b.end - b.start))[0]?.mutant,
    };
  }

  private switchPoint(mutant: IdentifiedMutation, original: string, unit: Unit): string {
    const eol = this.source.eol;
    const indent = this.indentOf(unit);
    const copy = this.indented(this.mutantCopy(unit, mutant), indent);
    return `${switchCondition(mutant.id)}${eol}${indent}${original}${eol}${indent}ELSE.${eol}${copy}${indent}ENDIF.`;
  }

  /** The mutant branch on its own lines; nothing for an empty branch (removed statements). */
  private indented(copy: string, indent: string): string {
    return copy === '' ? '' : `${indent}${copy}${this.source.eol}`;
  }

  /**
   * The white space before the unit if it starts its line, so the generated lines line up with it. Only spaces and
   * tabs are copied; a unit that shares its line with other code gets no indentation.
   */
  private indentOf(unit: Unit): string {
    const text = this.source.text;
    const lineStart = text.lastIndexOf('\n', unit.start - 1) + 1;
    const before = text.slice(lineStart, unit.start);
    return /^[ \t]*$/.test(before) ? before : '';
  }

  /** The unit's original text with the one mutation, inline declarations as references and declarations removed. */
  private mutantCopy(unit: Unit, mutant: IdentifiedMutation): string {
    const mutation: TextEdit = {
      start: this.source.offset(mutant.range.start),
      end: this.source.offset(mutant.range.end),
      text: mutant.replacement,
    };
    const rewrites = this.rewritesIn(unit).filter((e) => !overlaps(e, mutation));
    return applyEdits(this.source.text.slice(unit.start, unit.end), unit.start, [mutation, ...rewrites]);
  }

  private rewritesIn(unit: Unit): TextEdit[] {
    let edits = this.rewrites.get(unit);
    if (edits === undefined) {
      edits = this.findRewrites(unit);
      this.rewrites.set(unit, edits);
    }
    return edits;
  }

  private findRewrites(unit: Unit): TextEdit[] {
    const edits: TextEdit[] = [];
    for (const { statement, range } of this.statements.within(unit)) {
      if (isDeclaration(statement)) {
        edits.push({ ...(this.chainOf(statement) ?? range), text: '' });
        continue;
      }
      for (const inline of statement.findAllExpressionsRecursive(Expressions.InlineData)) {
        const name = inline.findDirectExpression(Expressions.TargetField)?.concatTokens();
        if (name !== undefined) {
          edits.push({ ...this.rangeOf(inline), text: name });
        }
      }
      for (const inline of statement.findAllExpressionsRecursive(Expressions.InlineFS)) {
        const name = inline.findDirectExpression(Expressions.TargetFieldSymbol)?.concatTokens();
        if (name !== undefined) {
          edits.push({ ...this.rangeOf(inline), text: name });
        }
      }
    }
    // The parts of a chain share the tokens before the colon and bring the same edit several times
    const unique = new Map(edits.map((e) => [`${e.start}:${e.end}`, e]));
    return [...unique.values()].map((e) => (e.text === '' ? this.wholeLine(e, unit) : e));
  }

  /** A removal that leaves only white space on its line takes the whole line with it (still inside the unit). */
  private wholeLine(edit: TextEdit, unit: Unit): TextEdit {
    const text = this.source.text;
    let start = edit.start;
    while (start > unit.start && (text[start - 1] === ' ' || text[start - 1] === '\t')) {
      start--;
    }
    let end = edit.end;
    while (text[end] === ' ' || text[end] === '\t' || text[end] === '\r') {
      end++;
    }
    const startsLine = start === 0 || text[start - 1] === '\n';
    return startsLine && text[end] === '\n' && end + 1 <= unit.end ? { start, end: end + 1, text: '' } : edit;
  }

  private buildUnits(mutants: readonly IdentifiedMutation[]): void {
    const byRange = new Map<string, Unit>();
    for (const mutant of mutants) {
      const range = this.unitRange(mutant);
      if (typeof range === 'string') {
        this.rejected.push({ ...mutant, reason: range });
        continue;
      }
      const key = `${range.start}:${range.end}`;
      const unit = byRange.get(key) ?? { ...range, mutants: [], children: [] };
      unit.mutants.push(mutant);
      byRange.set(key, unit);
    }
    const units = [...byRange.values()].sort((a, b) => a.start - b.start || b.end - a.end);
    const stack: Unit[] = [];
    for (const unit of units) {
      while (stack.length > 0 && stack[stack.length - 1]!.end <= unit.start) {
        stack.pop();
      }
      const parent = stack[stack.length - 1];
      if (parent !== undefined && unit.end > parent.end) {
        for (const mutant of unit.mutants) {
          this.rejected.push({ ...mutant, reason: 'Its switch point would overlap another switch point' });
        }
        continue;
      }
      (parent?.children ?? this.roots).push(unit);
      stack.push(unit);
    }
  }

  /** The region to switch for a mutation, or the reason why it cannot be switched. */
  private unitRange(mutant: IdentifiedMutation): { start: number; end: number } | string {
    const start = this.source.offset(mutant.range.start);
    const end = this.source.offset(mutant.range.end);
    // Whole statements removed (MethodBodyRemoval, SortRemoval): exactly these statements are switched. A removal
    // that starts with a continuation header (a whole WHEN branch) cannot be wrapped: it switches the construct.
    const first = this.statements.startingAt(start);
    if (mutant.replacement.trim() === '' && first !== undefined && this.statements.endsAt(end)) {
      const construct = this.constructContinuedBy(first);
      return construct === undefined ? { start, end } : this.rangeOf(construct);
    }
    const statement = this.statements.around(start, end);
    if (statement === undefined) {
      return 'The mutation is not inside one statement';
    }
    if (BLOCK_HEADERS.some((t) => statement.get() instanceof t)) {
      let structure = this.parents.get(statement);
      while (structure !== undefined && CONTINUATIONS.some((t) => structure!.get() instanceof t)) {
        structure = this.parents.get(structure);
      }
      if (structure !== undefined) {
        return this.rangeOf(structure);
      }
    }
    return this.chainOf(statement) ?? this.rangeOf(statement);
  }

  /** The whole chain (`CLEAR: a, b.`) the statement is part of. */
  private chainOf(statement: Nodes.StatementNode): OffsetRange | undefined {
    const colon = statement.getColon();
    return colon === undefined ? undefined : this.chains.get(colon);
  }

  /** The construct (`CASE`, `IF`, `TRY`) whose continuation (`WHEN`, `ELSE`, `CATCH`, …) the statement opens. */
  private constructContinuedBy(statement: Nodes.StatementNode): Nodes.StructureNode | undefined {
    let structure = this.parents.get(statement);
    if (structure === undefined || !CONTINUATIONS.some((t) => structure!.get() instanceof t)) {
      return undefined;
    }
    if (structure.getFirstStatement() !== statement) {
      return undefined;
    }
    while (structure !== undefined && CONTINUATIONS.some((t) => structure!.get() instanceof t)) {
      structure = this.parents.get(structure);
    }
    return structure;
  }

  private rangeOf(node: Nodes.StatementNode | Nodes.StructureNode | Nodes.ExpressionNode): {
    start: number;
    end: number;
  } {
    const first = node.getFirstToken().getStart();
    const last = node.getLastToken().getEnd();
    return {
      start: this.source.offset({ line: first.getRow(), column: first.getCol() }),
      end: this.source.offset({ line: last.getRow(), column: last.getCol() }),
    };
  }

  private indexParents(node: Nodes.StructureNode): void {
    for (const child of node.getChildren()) {
      if (child instanceof Nodes.StructureNode) {
        this.parents.set(child, node);
        this.indexParents(child);
      } else if (child instanceof Nodes.StatementNode) {
        this.parents.set(child, node);
      }
    }
  }

  private *allUnits(): Generator<Unit> {
    const visit = function* (units: readonly Unit[]): Generator<Unit> {
      for (const unit of units) {
        yield unit;
        yield* visit(unit.children);
      }
    };
    yield* visit(this.roots);
  }
}

interface OffsetRange {
  readonly start: number;
  readonly end: number;
}

/**
 * Finds the statements of a file by offset without going through all of them. The statements of a chain
 * (`DATA: a, b.`) start at the same offset and overlap, so of several matches the first in the file counts.
 */
class StatementIndex {
  private readonly ranges: OffsetRange[];
  private readonly starts = new Map<number, Nodes.StatementNode>();
  private readonly ends: Set<number>;
  /** The largest end of the statements up to this one */
  private readonly endsUpTo: number[] = [];
  /** The smallest start of the statements from this one on */
  private readonly startsFrom: number[] = [];

  constructor(
    private readonly statements: readonly Nodes.StatementNode[],
    rangeOf: (statement: Nodes.StatementNode) => OffsetRange,
  ) {
    this.ranges = statements.map(rangeOf);
    this.ends = new Set(this.ranges.map((r) => r.end));
    let largest = -1;
    this.ranges.forEach((r, i) => {
      largest = Math.max(largest, r.end);
      this.endsUpTo.push(largest);
      if (!this.starts.has(r.start)) {
        this.starts.set(r.start, statements[i]!);
      }
    });
    let smallest = Infinity;
    for (let i = this.ranges.length - 1; i >= 0; i--) {
      smallest = Math.min(smallest, this.ranges[i]!.start);
      this.startsFrom[i] = smallest;
    }
  }

  startingAt(offset: number): Nodes.StatementNode | undefined {
    return this.starts.get(offset);
  }

  endsAt(offset: number): boolean {
    return this.ends.has(offset);
  }

  /** The first statement that contains the range */
  around(start: number, end: number): Nodes.StatementNode | undefined {
    for (let i = this.firstEndingFrom(end); i < this.ranges.length && this.startsFrom[i]! <= start; i++) {
      const range = this.ranges[i]!;
      if (range.start <= start && end <= range.end) {
        return this.statements[i];
      }
    }
    return undefined;
  }

  /** All statements inside the range */
  *within({ start, end }: OffsetRange): Generator<{ statement: Nodes.StatementNode; range: OffsetRange }> {
    for (let i = this.firstEndingFrom(start); i < this.ranges.length && this.startsFrom[i]! <= end; i++) {
      const range = this.ranges[i]!;
      if (range.start >= start && range.end <= end) {
        yield { statement: this.statements[i]!, range };
      }
    }
  }

  /** Position of the first statement that ends at or after the offset */
  private firstEndingFrom(offset: number): number {
    let low = 0;
    let high = this.endsUpTo.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.endsUpTo[mid]! < offset) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return low;
  }
}

function switchCondition(id: string): string {
  return `IF zcl_stryker_abap=>original( '${id}' ) = abap_true.`;
}

/**
 * `FINAL(x)` declares a variable that must not change; in a mutant branch it becomes `x`, a write. Every `FINAL(` is
 * therefore turned into ` DATA(`, which has the same length (positions stay valid) and the same behaviour.
 */
function withoutFinal(raw: string, statements: readonly Nodes.StatementNode[]): string {
  const source = new SourceText(raw);
  const edits: TextEdit[] = [];
  for (const statement of statements) {
    for (const inline of statement.findAllExpressionsRecursive(Expressions.InlineData)) {
      const token = inline.getFirstToken();
      if (token.getStr().toUpperCase() === 'FINAL') {
        const start = source.offset({ line: token.getStart().getRow(), column: token.getStart().getCol() });
        edits.push({ start, end: start + 'FINAL'.length, text: ' DATA' });
      }
    }
  }
  return applyEdits(raw, 0, edits);
}

/** Drops dependency files the project has itself (the switch class may come from both sides). */
function withoutOwnFiles(dependencies: readonly AbapSourceFile[], files: readonly AbapSourceFile[]): AbapSourceFile[] {
  const own = new Set(files.map((f) => basename(f.path).toLowerCase()));
  return dependencies.filter((d) => !own.has(basename(d.path).toLowerCase()));
}

function projectFiles(registry: IRegistry): AbapSourceFile[] {
  return [...registry.getObjects()]
    .flatMap((o) => o.getFiles())
    .map((f) => ({ path: f.getFilename(), content: f.getRaw() }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

function* abapFiles(project: AbapProject): Generator<[ABAPObject, ABAPFile]> {
  for (const obj of project.abapObjects()) {
    for (const file of obj.getABAPFiles()) {
      yield [obj, file];
    }
  }
}
