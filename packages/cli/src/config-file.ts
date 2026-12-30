// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineAbapConfig, type AbapStrykerConfig, type ResolvedAbapStrykerConfig } from '@abap/stryker-config';

/** Config files Stryker looks for, in its order. */
export const CONFIG_FILES = [
  'stryker.config.json',
  'stryker.config.js',
  'stryker.config.mjs',
  'stryker.config.cjs',
  '.stryker.config.json',
  '.stryker.config.js',
  '.stryker.config.mjs',
  '.stryker.config.cjs',
  'stryker.conf.json',
  'stryker.conf.js',
  'stryker.conf.mjs',
  'stryker.conf.cjs',
];

export interface LoadedConfig {
  /** Absolute path of the config file; `undefined` when the project has none and the defaults apply */
  readonly file?: string;
  readonly config: ResolvedAbapStrykerConfig;
}

/**
 * Loads the Stryker config of the project: the given file or the first of {@link CONFIG_FILES}. A config written
 * without `defineAbapConfig` (e.g. JSON with an `abap` section) is resolved with it. Without a config file the defaults
 * of `defineAbapConfig` apply, as long as the project has their source folder.
 */
export async function loadConfig(projectDir: string, file?: string): Promise<LoadedConfig> {
  const found = file === undefined ? CONFIG_FILES.find((f) => existsSync(path.join(projectDir, f))) : file;
  if (found === undefined) {
    return { config: defaultConfig(projectDir) };
  }
  const absolute = path.resolve(projectDir, found);
  if (!existsSync(absolute)) {
    throw new Error(`Config file ${absolute} not found`);
  }
  const module = (await import(
    pathToFileURL(absolute).href,
    absolute.endsWith('.json') ? { with: { type: 'json' } } : undefined
  )) as { default?: unknown };
  const content = module.default;
  if (typeof content !== 'object' || content === null) {
    throw new Error(`${absolute} has no default export with the Stryker options`);
  }
  return { file: absolute, config: isResolved(content) ? content : defineAbapConfig(content as AbapStrykerConfig) };
}

function defaultConfig(projectDir: string): ResolvedAbapStrykerConfig {
  const config = defineAbapConfig();
  const missing = config.abap.sourceDirs.filter((dir) => !existsSync(path.join(projectDir, dir)));
  if (missing.length > 0) {
    throw new Error(
      `No Stryker config found in ${projectDir} (${CONFIG_FILES.slice(0, 3).join(', ')}, …), and no folder ` +
        `${missing.join(', ')} for the defaults. Run stryker-abap in the root folder of the project, or name the ` +
        `folders with the ABAP code in abap.sourceDirs of a stryker.config.mjs`,
    );
  }
  return config;
}

function isResolved(config: object): config is ResolvedAbapStrykerConfig {
  const abap = (config as { abap?: { workDir?: unknown } }).abap;
  return typeof abap?.workDir === 'string' && (config as { testRunner?: unknown }).testRunner !== undefined;
}
