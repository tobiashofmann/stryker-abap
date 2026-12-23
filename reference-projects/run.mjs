// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Runs stryker-abap on real ABAP projects (projects.json, see README.md): npm run test:reference [-- <name> … --prepare]
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');
const DIR = path.resolve(
  process.env.STRYKER_ABAP_REFERENCE_DIR ?? path.join(homedir(), '.cache/stryker-abap/reference-projects'),
);
const { libs, projects } = JSON.parse(readFileSync(new URL('projects.json', import.meta.url), 'utf8'));

const args = process.argv.slice(2);
const prepareOnly = args.includes('--prepare');
const names = args.filter((a) => !a.startsWith('--'));
const unknown = names.filter((n) => projects[n] === undefined);
if (unknown.length > 0) {
  throw new Error(`Unknown project(s) ${unknown.join(', ')}; there are: ${Object.keys(projects).join(', ')}`);
}

/** The repository at the pinned commit; changes nothing if it is there already. */
function checkout(folder, { url, commit }) {
  const dir = path.join(DIR, folder);
  const git = (...a) =>
    execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  if (!existsSync(path.join(dir, '.git'))) {
    mkdirSync(dir, { recursive: true });
    git('init', '--quiet');
    git('remote', 'add', 'origin', url);
  } else if (git('rev-parse', 'HEAD') === commit) {
    return dir;
  }
  git('fetch', '--quiet', '--depth', '1', 'origin', commit);
  git('-c', 'advice.detachedHead=false', 'checkout', '--quiet', commit);
  return dir;
}

function run(cwd, ...cliArgs) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, ...cliArgs], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}

const tail = (output) => output.split('\n').slice(-25).join('\n');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Nothing got lost on the way: tests, mutated code and objects. */
function checkBuild(dir, output, expect) {
  const problems = [];
  const tests = readJson(path.join(dir, '.stryker-abap/tests.json')).classes.reduce((n, c) => n + c.methods.length, 0);
  if (tests !== expect.tests) {
    problems.push(`${tests} tests instead of ${expect.tests}`);
  }
  // `run` may mutate only a part (`run` in projects.json)
  const { mutants } = readJson(path.join(dir, '.stryker-abap/mapping.json'));
  const least = prepareOnly ? expect.minMutants : (expect.minMutantsRun ?? expect.minMutants);
  if (mutants.length < least) {
    problems.push(`${mutants.length} mutants, expected at least ${least}`);
  }
  const warnings = output.split('\n').filter((line) => /is not mutated|is left out/.test(line));
  return [...problems, ...warnings];
}

/** The statuses are plausible: hardly any mutant ends in an error of the runtime or a timeout. */
function checkReport(reportFile, expect) {
  if (!existsSync(reportFile)) {
    return ['no report'];
  }
  const count = { Killed: 0, Timeout: 0, Survived: 0, NoCoverage: 0, RuntimeError: 0 };
  for (const { status } of Object.values(readJson(reportFile).files).flatMap((f) => f.mutants)) {
    count[status] = (count[status] ?? 0) + 1;
  }
  const detected = count.Killed + count.Timeout;
  const score = (100 * detected) / (detected + count.Survived + count.NoCoverage);
  console.log(`  ${JSON.stringify(count)}, score ${score.toFixed(1)} %`);
  const problems = [];
  if (!(score >= expect.minScore)) {
    problems.push(`score ${score.toFixed(1)} %, expected at least ${expect.minScore} %`);
  }
  if (count.Timeout > expect.maxTimeouts) {
    problems.push(`${count.Timeout} timeouts, expected at most ${expect.maxTimeouts}`);
  }
  if (count.RuntimeError > (expect.maxRuntimeErrors ?? 0)) {
    problems.push(`${count.RuntimeError} runtime errors, expected at most ${expect.maxRuntimeErrors ?? 0}`);
  }
  return problems;
}

mkdirSync(DIR, { recursive: true });
// The transpiled code and the config of the projects find the packages of this repository
rmSync(path.join(DIR, 'node_modules'), { force: true });
symlinkSync(path.join(ROOT, 'node_modules'), path.join(DIR, 'node_modules'));
const core = checkout('libs/open-abap-core', libs['open-abap-core']);
const failed = [];
for (const [name, project] of Object.entries(projects).filter(([n]) => names.length === 0 || names.includes(n))) {
  const dir = checkout(name, project);
  const mutate = prepareOnly ? project.mutate : (project.run ?? project.mutate);
  const config = {
    ...(mutate === undefined ? {} : { mutate }),
    reporters: ['abap-json', 'abap-html'],
    timeoutMS: 10000,
    abap: {
      ...project.abap,
      openAbap: { dir: core },
      dependencyDirs: [
        ...(project.abap.dependencyDirs ?? []),
        ...project.libs.map((lib) => path.join(checkout(`libs/${lib}`, libs[lib]), 'src')),
      ],
    },
  };
  writeFileSync(
    path.join(dir, 'stryker.config.mjs'),
    `import { defineAbapConfig } from '@abap/stryker-config';\nexport default defineAbapConfig(${JSON.stringify(config, null, 2)});\n`,
  );
  const reportFile = path.join(dir, 'reports/mutation/mutation.json');
  rmSync(reportFile, { force: true });
  const start = Date.now();
  const { code, output } = await run(dir, prepareOnly ? 'prepare' : 'run');
  writeFileSync(path.join(dir, 'stryker-abap.log'), output);
  const seconds = ((Date.now() - start) / 1000).toFixed(0);
  const summary = /^stryker-abap: .* mutants?, .*$/m.exec(output)?.[0].slice('stryker-abap: '.length) ?? 'no build';
  console.log(`${name}: exit code ${code}, ${seconds} s, ${summary}`);
  const problems = code === 0 ? checkBuild(dir, output, project.expect) : [`exit code ${code}\n${tail(output)}`];
  if (code === 0 && !prepareOnly) {
    problems.push(...checkReport(reportFile, project.expect));
  }
  if (problems.length > 0) {
    failed.push(name);
    problems.forEach((problem) => console.log(`  PROBLEM: ${problem}`));
  }
}
if (failed.length > 0) {
  console.error(`Failed: ${failed.join(', ')}`);
  process.exitCode = 1;
}
