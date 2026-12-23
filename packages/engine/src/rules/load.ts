// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import { glob, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Ajv, type ErrorObject } from 'ajv';
import type { AbapMutator } from '../mutators/abap-mutator.js';
import { createDefaultRegistry } from '../mutators/builtin.js';
import type { MutatorRegistry } from '../mutators/registry.js';
import { RuleError, ruleMutator, type RuleDefinition } from './custom-rules.js';

/** JSON schema of `stryker-abap.rules.json`, shipped in `@abap/stryker-engine/schemas`. */
export const RULES_SCHEMA_FILE = new URL('../../schemas/stryker-abap-rules.schema.json', import.meta.url);

let validateRules: ReturnType<Ajv['compile']> | undefined;

/**
 * The mutators of a rules file, checked against the JSON schema and the rules of {@link ruleMutator}.
 * Throws a {@link RuleError} that names the file (as `label`, e.g. relative to the project) and the rule.
 */
export async function loadRuleFile(file: string, label = file): Promise<AbapMutator[]> {
  let content: unknown;
  try {
    content = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new RuleError(`${label}: cannot read the rules: ${(error as Error).message}`);
  }
  validateRules ??= new Ajv({ allErrors: true, strict: false }).compile(
    JSON.parse(readFileSync(RULES_SCHEMA_FILE, 'utf8')) as object,
  );
  if (!validateRules(content)) {
    const errors = (validateRules.errors ?? []).map((e) => `  ${schemaError(e)}`);
    throw new RuleError(`${label}: invalid rules:\n${errors.join('\n')}`);
  }
  const { rules } = content as { rules: RuleDefinition[] };
  return rules.map((rule, i) => ruleMutator(rule, `${label}: rules[${i}]`));
}

/** `rules[0].match has the unknown property "patern"` instead of ajv's `/rules/0/match must NOT have …`. */
function schemaError(error: ErrorObject): string {
  const where =
    error.instancePath === ''
      ? 'the file'
      : error.instancePath
          .slice(1)
          .replace(/\/(\d+)/g, '[$1]')
          .replace(/\//g, '.');
  const params = error.params as Record<string, unknown>;
  switch (error.keyword) {
    case 'additionalProperties':
      return `${where} has the unknown property "${String(params.additionalProperty)}"`;
    case 'required':
      return `${where} needs "${String(params.missingProperty)}"`;
    case 'enum':
      return `${where} must be one of ${(params.allowedValues as unknown[]).map((v) => `"${String(v)}"`).join(', ')}`;
    case 'pattern':
      return `${where} must be PascalCase, e.g. "CustomLoggerRemoval"`;
    default:
      return `${where} ${error.message ?? 'is invalid'}`;
  }
}

/**
 * The mutators of code plugins: modules matched by the globs, relative to the project, whose default
 * export is a mutator or an array of mutators with `origin: 'custom'`. Plugins import `defineAbapMutator`,
 * `Statements`, `Expressions` and the helpers from `@abap/stryker-engine`, so `instanceof` checks see the same
 * abaplint classes as the engine.
 */
export async function loadMutatorPlugins(patterns: readonly string[], projectDir: string): Promise<AbapMutator[]> {
  const mutators: AbapMutator[] = [];
  for (const file of await mutatorPluginFiles(patterns, projectDir)) {
    const module = (await import(pathToFileURL(file).href)) as { default?: unknown };
    const exported = Array.isArray(module.default) ? (module.default as unknown[]) : [module.default];
    exported.forEach((m, i) => mutators.push(checkedPlugin(m, exported.length > 1 ? `${file} [${i}]` : file)));
  }
  return mutators;
}

/**
 * The absolute paths of the plugin modules the globs match, in load order (per glob, sorted). A glob without a match
 * is an error.
 */
export async function mutatorPluginFiles(patterns: readonly string[], projectDir: string): Promise<string[]> {
  const all: string[] = [];
  for (const pattern of patterns) {
    const files: string[] = [];
    for await (const file of glob(pattern, { cwd: projectDir })) {
      files.push(path.resolve(projectDir, file));
    }
    if (files.length === 0) {
      throw new RuleError(`abap.mutatorPlugins: "${pattern}" matches no file in ${projectDir}`);
    }
    all.push(...files.sort());
  }
  return all;
}

function checkedPlugin(value: unknown, where: string): AbapMutator {
  const m = value as Partial<AbapMutator> | undefined;
  if (typeof m !== 'object' || typeof m.name !== 'string' || typeof m.mutate !== 'function') {
    throw new RuleError(
      `${where}: the default export must be a mutator (defineAbapMutator({ name, origin: 'custom', mutate })) or an array of them`,
    );
  }
  if (m.origin !== 'custom') {
    throw new RuleError(`${where} (${m.name}): a plugin mutator needs origin: 'custom'`);
  }
  return m as AbapMutator;
}

/** Where custom mutators come from: rules files and plugin globs, relative to the project. */
export interface CustomMutatorOptions {
  readonly projectDir: string;
  /** `abap.customRules`: rules files */
  readonly customRules?: readonly string[];
  /** `abap.mutatorPlugins`: globs of plugin modules */
  readonly mutatorPlugins?: readonly string[];
}

/**
 * The built-in mutators plus the custom ones of the project. A custom mutator with the name of another fails with
 * the file it comes from.
 */
export async function createProjectRegistry(options: CustomMutatorOptions): Promise<MutatorRegistry> {
  const registry = createDefaultRegistry();
  const add = (mutator: AbapMutator, source: string) => {
    try {
      registry.register(mutator);
    } catch (error) {
      throw new RuleError(`${source}: ${(error as Error).message}`);
    }
  };
  for (const file of options.customRules ?? []) {
    for (const mutator of await loadRuleFile(path.resolve(options.projectDir, file), file)) {
      add(mutator, file);
    }
  }
  for (const mutator of await loadMutatorPlugins(options.mutatorPlugins ?? [], options.projectDir)) {
    add(mutator, 'abap.mutatorPlugins');
  }
  return registry;
}
