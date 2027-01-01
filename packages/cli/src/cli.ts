// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import { prepareOptionsOf, switchPointFiles } from '@abap/stryker-config';
import {
  createDefaultRegistry,
  createProjectRegistry,
  type FileChanges,
  type MutatorRegistry,
} from '@abap/stryker-engine';
import {
  DEFAULT_INCREMENTAL_FILE,
  changesSince,
  lineCoverage,
  objectLabel,
  prepare as runPrepare,
  pruneIncrementalReport,
  type PrepareOptions,
  type PrepareResult,
} from '@abap/stryker-pipeline';
import { DEFAULT_HTML_FILE, DEFAULT_JSON_FILE, type AbapReporterStrykerOptions } from '@abap/stryker-plugin';
import type { StrykerOptions } from '@stryker-mutator/api/core';
import { CONFIG_FILES, loadConfig, type LoadedConfig } from './config-file.js';
import { explainMutant } from './explain.js';
import { DEFAULT_SKILL_TARGET, bundledSkills, installSkills } from './install-skill.js';
import { formatMutatorJson, formatMutatorTable } from './list-mutators.js';
import { UNDETECTED, formatSurvivors, listSurvivors } from './survivors.js';

/** Version of @abap/stryker-cli, from its package.json (one folder above src/ and dist/). */
export const CLI_VERSION = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }
).version;

export interface CliEnvironment {
  readonly registry?: MutatorRegistry;
  readonly write?: (text: string) => void;
  /** Project folder; default the current working directory */
  readonly cwd?: string;
  /** The build of `@abap/stryker-pipeline`; replaced in tests */
  readonly prepare?: (options: PrepareOptions) => Promise<PrepareResult>;
  /** Starts Stryker with the given options (`new Stryker(options).runMutationTest()`); replaced in tests */
  readonly runStryker?: (options: Partial<StrykerOptions>) => Promise<void>;
  /** Measures line coverage; replaced in tests */
  readonly lineCoverage?: typeof lineCoverage;
}

interface ConfigOption {
  readonly config?: string;
}

interface BuildOption extends ConfigOption {
  /** `false` with `--no-cache`: build even if nothing changed */
  readonly cache?: boolean;
  /** `--timings`: print the duration of each prepare stage */
  readonly timings?: boolean;
}

interface RunOption extends BuildOption {
  /** `--since <ref>`: test only what changed since the branch left this Git revision */
  readonly since?: string;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(ms < 1000 ? 2 : 1)} s`;

/** Builds the `stryker-abap` command line program. */
export function createProgram(env: CliEnvironment = {}): Command {
  const write = env.write ?? ((text: string) => void process.stdout.write(text));
  const cwd = () => env.cwd ?? process.cwd();
  const program = new Command('stryker-abap')
    .description('ABAP mutation testing with StrykerJS')
    .version(CLI_VERSION, '-v, --version', 'print the version of stryker-abap');

  program
    .command('list-mutators')
    .description('List all available mutators with their operators, with the custom ones of the project config')
    .option('--json', 'output the catalog as JSON')
    .option('-c, --config <file>', 'Stryker config file; default stryker.config.* in the project, if there is one')
    .action(async (options: { json?: boolean; config?: string }) => {
      const catalog = (env.registry ?? (await projectRegistry(options.config))).describe();
      write(options.json === true ? formatMutatorJson(catalog) : formatMutatorTable(catalog));
    });

  /** Built-in mutators plus rules and plugins of the config; only the built-in ones without a config. */
  const projectRegistry = async (file: string | undefined): Promise<MutatorRegistry> => {
    if (file === undefined && !CONFIG_FILES.some((f) => existsSync(path.join(cwd(), f)))) {
      return createDefaultRegistry();
    }
    const { abap } = (await loadConfig(cwd(), file)).config;
    return createProjectRegistry({
      projectDir: cwd(),
      ...(abap.customRules === undefined ? {} : { customRules: abap.customRules }),
      ...(abap.mutatorPlugins === undefined ? {} : { mutatorPlugins: abap.mutatorPlugins }),
    });
  };

  const build = async (options: BuildOption, loaded: LoadedConfig, changes?: FileChanges) => {
    if (loaded.file === undefined) {
      write(
        `stryker-abap: no config file, using the defaults (ABAP code in ${loaded.config.abap.sourceDirs.join(', ')})\n`,
      );
    }
    const start = performance.now();
    const prepareOptions = {
      ...prepareOptionsOf(loaded.config.abap, cwd()),
      ...(changes === undefined ? {} : { changes }),
    };
    const result = await (env.prepare ?? runPrepare)(
      options.cache === false ? { ...prepareOptions, cache: false } : prepareOptions,
    );
    const elapsed = performance.now() - start;
    for (const warning of result.warnings) {
      write(`stryker-abap: warning: ${warning}\n`);
    }
    const tests = result.testList.classes.reduce((n, c) => n + c.methods.length, 0);
    write(
      `stryker-abap: ${result.mapping.mutants.length} mutants, ${result.mapping.compileErrors.length} compile errors, ` +
        `${result.mapping.ignored.length} ignored, ${tests} tests, ` +
        (result.reused
          ? `reused the unchanged build in ${seconds(elapsed)} (--no-cache builds anew)\n`
          : `prepared in ${seconds(elapsed)}\n`),
    );
    if (options.timings === true) {
      write(formatTimings(result.reused ? result.buildTimings : result.timings, result.reused));
    }
    // Also without `incremental` in the config: `npx stryker run --incremental` may follow a prepare
    // Not for a part of the mutants: that would drop the results of all others
    const { incrementalFile, force } = loaded.config;
    if (force !== true && changes === undefined) {
      const dropped = await pruneIncrementalReport(
        path.resolve(cwd(), incrementalFile ?? DEFAULT_INCREMENTAL_FILE),
        new Set(result.mapping.mutants.map((m) => m.id)),
      );
      if (dropped > 0) {
        write(
          `stryker-abap: incremental: ${dropped} ${dropped === 1 ? 'result' : 'results'} of changed ABAP mutants ` +
            `dropped, Stryker tests them again\n`,
        );
      }
    }
    return elapsed;
  };

  program
    .command('prepare')
    .description('Build the ABAP mutants as switch points and transpile them (before "stryker run")')
    .option('-c, --config <file>', 'Stryker config file; default stryker.config.* in the project, if there is one')
    .option('--no-cache', 'build even if sources, config and versions are unchanged')
    .option('--timings', 'print the duration of each prepare stage')
    .action(async (options: BuildOption) => {
      await build(options, await loadConfig(cwd(), options.config));
    });

  program
    .command('run')
    .description('Prepare, then run Stryker on the transpiled ABAP')
    .option('-c, --config <file>', 'Stryker config file; default stryker.config.* in the project, if there is one')
    .option('--no-cache', 'build even if sources, config and versions are unchanged')
    .option('--timings', 'print the duration of each prepare stage')
    .option(
      '--since <ref>',
      'test only the methods changed since the branch left this Git revision (e.g. main), and objects whose tests changed',
    )
    .action(async (options: RunOption) => {
      const loaded = await loadConfig(cwd(), options.config);
      const changes =
        options.since === undefined
          ? undefined
          : await changesSince(cwd(), options.since, loaded.config.abap.sourceDirs);
      if (changes !== undefined) {
        write(
          `stryker-abap: since ${options.since!}: ${changes.size} changed ABAP ${changes.size === 1 ? 'file' : 'files'}\n`,
        );
        if (changes.size === 0) {
          write('stryker-abap: nothing to test\n');
          return;
        }
      }
      const elapsed = await build(options, loaded, changes);
      const mutate = switchPointFiles(loaded.config.abap.workDir, cwd());
      if (mutate.length === 0) {
        if (changes !== undefined) {
          write('stryker-abap: no mutants, nothing to test\n');
          return;
        }
        // Not an empty success: a CI run with a wrong source folder would look green
        removeReports(loaded.config, cwd());
        throw new Error(
          `No mutants in ${loaded.config.abap.sourceDirs.join(', ')}, nothing was tested. ` +
            'Check abap.sourceDirs, mutate and abap.mutators in the Stryker config',
        );
      }
      const start = performance.now();
      await (env.runStryker ?? startStryker)({
        ...loaded.config,
        ...(loaded.file === undefined ? {} : { configFile: loaded.file }),
        mutate,
        // The incremental file is for runs over the whole project; a partial run would leave only its own results
        ...(changes === undefined ? {} : { incremental: false }),
      });
      const stryker = performance.now() - start;
      write(
        `stryker-abap: prepare ${seconds(elapsed)}, Stryker ${seconds(stryker)}, total ${seconds(elapsed + stryker)}\n`,
      );
    });

  program
    .command('coverage')
    .description('Line coverage of the ABAP sources by their unit tests, without mutants, as LCOV')
    .option('-c, --config <file>', 'Stryker config file; default stryker.config.* in the project, if there is one')
    .option('-o, --output <file>', 'LCOV file, relative to the project', 'reports/coverage/lcov.info')
    .option('--no-html', 'no HTML report (default: folder html next to the LCOV file)')
    .action(async (options: ConfigOption & { output: string; html: boolean }) => {
      const { config } = await loadConfig(cwd(), options.config);
      const result = await (env.lineCoverage ?? lineCoverage)({
        ...prepareOptionsOf(config.abap, cwd()),
        ...(config.abap.authorityCheck === undefined ? {} : { authorityCheck: config.abap.authorityCheck }),
        reportFile: options.output,
        ...(options.html ? {} : { htmlDir: false as const }),
      });
      for (const { key, reason } of result.skipped) {
        write(`stryker-abap: warning: ${objectLabel(key)} is left out, it cannot be transpiled: ${reason}\n`);
      }
      for (const run of result.failedRuns) {
        write(
          `stryker-abap: warning: the tests of ${run.object} failed; their coverage still counts:\n${run.output}\n`,
        );
      }
      write(formatCoverage(result.files));
      write(`stryker-abap: line coverage written to ${path.relative(cwd(), result.reportFile)}\n`);
      if (result.htmlDir !== undefined) {
        write(`stryker-abap: HTML report: ${path.relative(cwd(), path.join(result.htmlDir, 'index.html'))}\n`);
      }
    });

  program
    .command('explain')
    .description('Show a mutant of the last prepare: the change, its status and the tests that cover it')
    .argument('<id>', 'mutant ID or its start, as the reports show it')
    .option('-c, --config <file>', 'Stryker config file; default stryker.config.* in the project, if there is one')
    .action(async (id: string, options: ConfigOption) => {
      const { config } = await loadConfig(cwd(), options.config);
      const reportFile = (config as { abapJsonReporter?: { fileName?: string } }).abapJsonReporter?.fileName;
      write(
        await explainMutant(id, {
          projectDir: cwd(),
          workDir: config.abap.workDir,
          ...(reportFile === undefined ? {} : { reportFile }),
        }),
      );
    });

  program
    .command('survivors')
    .description(
      'List the mutants the tests did not detect, from the ABAP JSON report of the last run: the change and the tests that cover it',
    )
    .option('-c, --config <file>', 'Stryker config file; default stryker.config.* in the project, if there is one')
    .option('-r, --report <file>', 'ABAP JSON report; default abapJsonReporter.fileName of the config')
    .option('--status <statuses>', `statuses to list, comma separated; default ${UNDETECTED.join(',')}`)
    .option('--json', 'print JSON (for scripts and AI assistants)')
    .action(async (options: ConfigOption & { report?: string; status?: string; json?: boolean }) => {
      let reportFile = options.report;
      if (reportFile === undefined) {
        const found = CONFIG_FILES.some((f) => existsSync(path.join(cwd(), f)));
        if (found || options.config !== undefined) {
          const { config } = await loadConfig(cwd(), options.config);
          reportFile = (config as { abapJsonReporter?: { fileName?: string } }).abapJsonReporter?.fileName;
        }
      }
      const list = listSurvivors({
        projectDir: cwd(),
        ...(reportFile === undefined ? {} : { reportFile }),
        ...(options.status === undefined
          ? {}
          : {
              statuses: options.status
                .split(',')
                .map((s) => s.trim())
                .filter((s) => s !== ''),
            }),
      });
      write(options.json === true ? JSON.stringify(list, null, 2) + '\n' : formatSurvivors(list));
    });

  program
    .command('install-skill')
    .description(`Copy the skills for AI coding assistants into the project (${bundledSkills().join(', ')})`)
    .argument('[names...]', 'skills to copy; default all')
    .option('-d, --dir <folder>', `target folder, relative to the project; default ${DEFAULT_SKILL_TARGET}`)
    .option('-f, --force', 'overwrite a skill that is there already')
    .action((names: string[], options: { dir?: string; force?: boolean }) => {
      const written = installSkills({
        projectDir: cwd(),
        names,
        ...(options.dir === undefined ? {} : { target: options.dir }),
        ...(options.force === undefined ? {} : { force: options.force }),
      });
      write(written.map((w) => `stryker-abap: skill copied to ${w}\n`).join(''));
    });

  return program;
}

/** Removes the ABAP reports of the last run, as the reporters do at the start of the mutation tests. */
function removeReports(config: Partial<AbapReporterStrykerOptions>, projectDir: string): void {
  const files = {
    'abap-html': config.abapHtmlReporter?.fileName ?? DEFAULT_HTML_FILE,
    'abap-json': config.abapJsonReporter?.fileName ?? DEFAULT_JSON_FILE,
  };
  for (const [reporter, file] of Object.entries(files)) {
    if (config.reporters?.includes(reporter) === true) {
      rmSync(path.resolve(projectDir, file), { force: true });
    }
  }
}

async function startStryker(options: Partial<StrykerOptions>): Promise<void> {
  const { Stryker } = await import('@stryker-mutator/core');
  await new Stryker(options).runMutationTest();
}

/** The stages of a prepare as a small table, the slowest marked by its share. */
function formatTimings(timings: readonly { stage: string; ms: number }[], reused: boolean): string {
  const total = timings.reduce((sum, t) => sum + t.ms, 0);
  const width = Math.max(...timings.map((t) => t.stage.length), 5);
  const lines = timings.map(
    (t) =>
      `  ${t.stage.padEnd(width)}  ${seconds(t.ms).padStart(8)}  ${total === 0 ? '' : `${Math.round((t.ms / total) * 100)} %`}`,
  );
  return (
    `stryker-abap: prepare stages${reused ? ' of the reused build' : ''}:\n${lines.join('\n')}\n` +
    `  ${'total'.padEnd(width)}  ${seconds(total).padStart(8)}\n`
  );
}

/** Lines hit per file and in total, as a table. */
function formatCoverage(files: readonly { file: string; lines: ReadonlyMap<number, number> }[]): string {
  const rows = files.map((f) => {
    const found = f.lines.size;
    const hit = [...f.lines.values()].filter((count) => count > 0).length;
    return { name: f.file, found, hit };
  });
  const total = rows.reduce((t, r) => ({ name: 'All files', found: t.found + r.found, hit: t.hit + r.hit }), {
    name: 'All files',
    found: 0,
    hit: 0,
  });
  const width = Math.max(...[...rows, total].map((r) => r.name.length));
  const line = (r: { name: string; found: number; hit: number }) =>
    `  ${r.name.padEnd(width)}  ${`${r.hit}/${r.found}`.padStart(9)} lines  ${
      r.found === 0 ? '' : `${((r.hit / r.found) * 100).toFixed(1).padStart(5)} %`
    }`;
  return `stryker-abap: line coverage:\n${[...rows, total].map(line).join('\n')}\n`;
}
