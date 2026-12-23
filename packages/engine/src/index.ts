// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
export type { AbapSourceFile, SourcePosition, SourceRange } from './source.js';
/** Folder of the engine's own code (`dist`, or `src` in the tests): its contents are part of the prepare cache key. */
export const ENGINE_DIR: string = fileURLToPath(new URL('.', import.meta.url));
/** abaplint's classes as the engine sees them: mutator plugins use these for `instanceof`. */
export { Expressions, Nodes, Statements, Structures, type Token } from '@abaplint/core';
export { encodingOf, loadAbapGitFiles } from './parser/load-files.js';
export {
  ABAP_VERSIONS,
  DEFAULT_ABAP_VERSION,
  AbapProject,
  rangeOf,
  type AbapObjectInfo,
  type AbapProjectOptions,
  type AbapStatement,
  type AbapTestClassSource,
  type AbapVersion,
} from './parser/abap-project.js';
export {
  defineAbapMutator,
  type AbapMutation,
  type AbapMutator,
  type AbapNode,
  type BlockBody,
  type MutatorContext,
  type MutatorOrigin,
} from './mutators/abap-mutator.js';
export { MutatorRegistry, type MutatorDescriptor } from './mutators/registry.js';
export { builtinMutators, createDefaultRegistry } from './mutators/builtin.js';
export {
  MutatorFilter,
  STRYKER_JS_ONLY_MUTATORS,
  unknownMutatorNames,
  type MutatorFilterOptions,
} from './mutators/filter.js';
export { findMutations, type FindMutationsOptions, type FoundMutation } from './mutators/find-mutations.js';
export { selectChanged, type FileChanges, type LineChange } from './mutators/select-changed.js';
export { isDeclaration } from './mutators/declarations.js';
export { DEFAULT_IGNORE_REASON } from './mutators/directives.js';
export { identifyMutations, type IdentifiedMutation } from './schemata/mutant-id.js';
export {
  generateSchemata,
  generateSchemataAsync,
  rejectMutants,
  variantAt,
  SWITCH_CLASS,
  type AsyncSchemataOptions,
  type CompileErrorMutation,
  type IgnoredMutation,
  type InvalidObject,
  type SchemataOptions,
  type SchemataResult,
} from './schemata/generate-schemata.js';
export { switchedVariantAt } from './schemata/switched-variant.js';
export { DEFAULT_MAX_VARIANT_WORKERS, variantWorkers } from './schemata/variant-check.js';
export {
  MARKER_PREFIX,
  MAPPING_FILE,
  MAPPING_VERSION,
  readMapping,
  toMappedCompileError,
  toMappedIgnored,
  toMappedMutant,
  writeMapping,
  type JsLocation,
  type MappedCompileError,
  type MappedIgnored,
  type MappedMutant,
  type MappedSwitchMutant,
  type MutantMapping,
} from './mapping/mutant-mapping.js';
export {
  TEST_LIST_FILE,
  TEST_LIST_VERSION,
  readTestList,
  testIdOf,
  writeTestList,
  type TestClass,
  type TestClassSource,
  type TestList,
} from './mapping/test-list.js';
export { editDistance } from './similar-names.js';
export { mutableStatement, scopeOf, tokenRange } from './mutators/stryker/util.js';
export { RULE_OPERATORS, RuleError, normalizedText, ruleMutator, type RuleDefinition } from './rules/custom-rules.js';
export {
  RULES_SCHEMA_FILE,
  createProjectRegistry,
  loadMutatorPlugins,
  mutatorPluginFiles,
  loadRuleFile,
  type CustomMutatorOptions,
} from './rules/load.js';
