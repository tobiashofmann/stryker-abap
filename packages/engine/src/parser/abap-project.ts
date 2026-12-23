// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import {
  ABAPObject,
  Comment,
  Config,
  Empty,
  MemoryFile,
  Registry,
  Unknown,
  Version,
  type ABAPFile,
  type IRegistry,
  type Issue,
  type Nodes,
  type Token,
} from '@abaplint/core';
import { compareStrings } from '../compare.js';
import type { AbapSourceFile, SourcePosition, SourceRange } from '../source.js';
import { loadAbapGitFiles } from './load-files.js';

type StatementNode = Nodes.StatementNode;
type ExpressionNode = Nodes.ExpressionNode;

/** ABAP versions abaplint knows, for `abap.version`. */
export const ABAP_VERSIONS: readonly AbapVersion[] = Object.values(Version);

/** The ABAP version used without `abap.version`. */
export const DEFAULT_ABAP_VERSION: AbapVersion = 'v757';

/** An ABAP version of abaplint, e.g. `v757` or `Cloud`. */
export type AbapVersion = `${Version}`;

export interface AbapProjectOptions {
  /** ABAP language version used for parsing. Default: 7.57 (the fixture needs at least 7.55). */
  readonly version?: AbapVersion;
}

export interface AbapObjectInfo {
  /** abapGit object type, e.g. `CLAS` */
  readonly type: string;
  /** Object name in upper case, e.g. `ZCL_MUTATION_TARGETS` */
  readonly name: string;
  /** Paths of the ABAP source files of the object */
  readonly files: readonly string[];
}

/** One executable or declarative ABAP statement, with its position in the original source. */
export interface AbapStatement {
  readonly objectType: string;
  readonly objectName: string;
  /** Path of the source file, relative to the project root */
  readonly file: string;
  /** abaplint statement class name, e.g. `Move`, `If`, `Data` */
  readonly type: string;
  readonly node: StatementNode;
  readonly range: SourceRange;
  /** Tokens of the statement joined by single spaces, as abaplint normalizes them */
  readonly text: string;
}

/** An ABAP Unit test class (`FOR TESTING`, usually local) and where its test methods are implemented. */
export interface AbapTestClassSource {
  readonly objectType: string;
  /** Object name in upper case */
  readonly objectName: string;
  /** Class name in lower case, e.g. `ltc_operators` */
  readonly localClass: string;
  /** Path of the source file with the class, relative to the project root */
  readonly file: string;
  /** Position of the method name after `METHOD`, by method name in lower case; only implemented methods */
  readonly methods: Readonly<Record<string, SourcePosition>>;
}

/** abaplint rules that decide whether source can be mutated at all; style rules are not run. */
const VALIDITY_RULES = ['parser_error', 'check_syntax'];

/** Statements that carry no code: comments, empty statements and source abaplint could not parse. */
const SKIPPED_STATEMENTS = [Comment, Empty, Unknown] as const;

/**
 * An ABAP code base in abapGit format, parsed with abaplint.
 * Positions are taken from the original source, so they can be reported as they are.
 */
export class AbapProject {
  readonly registry: IRegistry;

  private constructor(registry: IRegistry) {
    this.registry = registry;
  }

  /** Loads and parses all abapGit files below `rootDir`. */
  static async load(rootDir: string, options: AbapProjectOptions = {}): Promise<AbapProject> {
    return AbapProject.fromFiles(await loadAbapGitFiles(rootDir), options);
  }

  /** Parses the given files. File names must follow the abapGit naming (`zcl_x.clas.abap`). */
  static fromFiles(files: readonly AbapSourceFile[], options: AbapProjectOptions = {}): AbapProject {
    const defaults = Config.getDefault((options.version ?? DEFAULT_ABAP_VERSION) as Version).get();
    const rules = Object.fromEntries(VALIDITY_RULES.map((rule) => [rule, true]));
    const config = new Config(JSON.stringify({ ...defaults, rules }));
    const registry = new Registry(config);
    registry.addFiles(files.map((f) => new MemoryFile(f.path, f.content)));
    registry.parse();
    return new AbapProject(registry);
  }

  /** All ABAP objects that contain ABAP source, sorted by type and name. */
  objects(): AbapObjectInfo[] {
    return this.abapObjects().map((o) => ({
      type: o.getType(),
      name: o.getName(),
      files: o.getABAPFiles().map((f) => f.getFilename()),
    }));
  }

  /**
   * All statements, object by object in the order of {@link objects}, each file in source order. Comments, empty statements and
   * statements abaplint could not parse (`Unknown`) are left out; see {@link parserIssues}.
   */
  *statements(): Generator<AbapStatement> {
    for (const obj of this.abapObjects()) {
      for (const file of obj.getABAPFiles()) {
        yield* statementsOf(obj, file);
      }
    }
  }

  /** Statements abaplint could not parse, by file: they get no mutants. The usual reason is syntax newer than the version. */
  unparsedStatements(): { readonly file: string; readonly lines: readonly number[] }[] {
    return this.abapObjects()
      .flatMap((obj) => obj.getABAPFiles())
      .map((file) => ({
        file: file.getFilename(),
        lines: file
          .getStatements()
          .filter((s) => s.get() instanceof Unknown)
          .map((s) => s.getStart().getRow()),
      }))
      .filter(({ lines }) => lines.length > 0);
  }

  /** Issues that make the source unusable for mutation: parser errors and syntax errors (only these rules run). */
  parserIssues(): readonly Issue[] {
    return this.registry.findIssues();
  }

  /** The test classes (`CLASS … DEFINITION FOR TESTING`) of all objects, in the order of {@link objects}. */
  testClasses(): AbapTestClassSource[] {
    const result: AbapTestClassSource[] = [];
    for (const obj of this.abapObjects()) {
      for (const file of obj.getABAPFiles()) {
        const info = file.getInfo();
        for (const definition of info.listClassDefinitions()) {
          if (!definition.isForTesting) {
            continue;
          }
          const implementation = info.getClassImplementationByName(definition.name);
          const methods: Record<string, SourcePosition> = {};
          for (const method of implementation?.methods ?? []) {
            const start = method.getStart();
            methods[method.getName().toLowerCase()] = { line: start.getRow(), column: start.getCol() };
          }
          result.push({
            objectType: obj.getType(),
            objectName: obj.getName(),
            localClass: definition.name.toLowerCase(),
            file: file.getFilename(),
            methods,
          });
        }
      }
    }
    return result;
  }

  /** @internal ABAP objects sorted by type, then name, independent of the order the files were added in. */
  abapObjects(): ABAPObject[] {
    return [...this.registry.getObjects()]
      .filter((o): o is ABAPObject => o instanceof ABAPObject)
      .sort((a, b) => compareStrings(a.getType(), b.getType()) || compareStrings(a.getName(), b.getName()));
  }
}

function* statementsOf(obj: ABAPObject, file: ABAPFile): Generator<AbapStatement> {
  for (const node of file.getStatements()) {
    if (!isCodeStatement(node)) {
      continue;
    }
    yield toAbapStatement(obj, file, node);
  }
}

/** @internal The {@link AbapStatement} of a statement node. */
export function toAbapStatement(obj: ABAPObject, file: ABAPFile, node: StatementNode): AbapStatement {
  return {
    objectType: obj.getType(),
    objectName: obj.getName(),
    file: file.getFilename(),
    type: node.get().constructor.name,
    node,
    range: rangeOf(node),
    text: node.concatTokens(),
  };
}

/** @internal Whether the statement carries code (not a comment, an empty statement or unparsable source). */
export function isCodeStatement(node: StatementNode): boolean {
  const statement = node.get();
  return !SKIPPED_STATEMENTS.some((t) => statement instanceof t);
}

/** Source range of a statement, expression or token, end exclusive. */
export function rangeOf(node: StatementNode | ExpressionNode | Token): SourceRange {
  const [first, last] = 'getFirstToken' in node ? [node.getFirstToken(), node.getLastToken()] : [node, node];
  const start = first.getStart();
  const end = last.getEnd();
  return {
    start: { line: start.getRow(), column: start.getCol() },
    end: { line: end.getRow(), column: end.getCol() },
  };
}
