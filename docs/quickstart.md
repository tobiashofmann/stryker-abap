# Quickstart

stryker-abap checks whether the ABAP Unit tests of a project notice faults in the code. It builds small changes (mutants) into the ABAP code, e.g. `>` → `>=`, and runs the tests against each change. If the tests stay green, the mutant has _survived_: a test is missing there, or the place does not matter for the result. Everything runs on Node.js, without an SAP system.

## Prerequisites

- Node.js 24 or later
- ABAP sources in abapGit format (e.g. `src/zcl_order.clas.abap` with `src/zcl_order.clas.testclasses.abap`), exported from the SAP system with abapGit or gCTS, for instance
- Access to GitHub on the first run: stryker-abap downloads open-abap (standard classes such as `CL_ABAP_UNIT_ASSERT` for the transpiler) and keeps it in a cache. Without access, use `abap.openAbap: { dir }` or `{ url }` ([`configuration.md`](reference/configuration.md))

## 1. Install

```sh
npm init -y
npm i -D -E @abap/stryker-cli @abap/stryker-config
```

**Until the first release on npm**, build the packages from a clone next to your project:

```sh
git clone https://github.com/tobiashofmann/stryker-abap.git
cd stryker-abap
npm ci
npm run build
npm pack --workspaces
```

Then install the six files in your project:

```sh
npm init -y
npm i -D ../stryker-abap/abap-stryker-*.tgz
```

## 2. Configure

`stryker.config.mjs` in the project folder:

```js
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({
  abap: { sourceDirs: ['src'] },
});
```

`defineAbapConfig` adds everything Stryker needs for ABAP (test runner, reporters, plugins). All options: [`configuration.md`](reference/configuration.md); the available mutators: [`mutators.md`](reference/mutators.md). Code that the sources need but that should not be mutated (Z objects of other packages, DDIC stubs) goes into `abap.dependencyDirs`. Sources with syntax newer than 7.57 need `abap.version`, e.g. `'v758'` or `'Cloud'`.

If the project runs its unit tests on Node.js already, name its config in `abap.transpileConfig` (e.g. `'abap_transpile.json'`): the file filters, skipped tests, setup and transpiler options in it then apply here too. Its `libs` go into `abap.dependencyDirs` as folders. Single tests that are red on Node.js are left out with `abap.skipTests`.

## 3. Run

```sh
npx stryker-abap run
```

`run` transpiles the code with all mutants (`prepare`) and then starts Stryker. At the end the console shows a table per file and per mutator, and the run time. A second run without changes reuses the build ([`performance.md`](reference/performance.md)).

If the run already fails without mutants, the tests are not green on Node.js. Typical causes and workarounds are in [`known-issues.md`](known-issues.md) and [`compatibility-matrix.md`](compatibility-matrix.md).

## 4. Look at the result

- `reports/mutation/mutation.html`: first the places to check (where a test is missing or checks too little), below them the ABAP code with all mutants. How to work with it: [Reading the report](report.md)
- `npx stryker-abap survivors`: all undetected mutants with their change, location and the tests that ran them
- `npx stryker-abap explain <id>`: one mutant in detail

## 5. Deal with surviving mutants

There are three ways for each surviving mutant:

- **Sharpen a test:** a test case that sees the difference (for `>` → `>=` the boundary case with equal values)
- **Change the code:** when the mutant reveals dead or superfluous code
- **Exclude it:** when it cannot change the behaviour (equivalent), with a comment above the statement:
  `" Stryker disable next-line EqualityOperator.GreaterThanBoundary: equal values give the same result` ([`custom-rules.md`](reference/custom-rules.md))

A coding assistant can prepare the decision per mutant: the skill `abap-survivor-analysis` writes a report with a table ([`ai-skills.md`](reference/ai-skills.md)).

## 6. Add it to CI

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 24
- run: npm ci
- run: npx stryker-abap run
- uses: actions/upload-artifact@v4
  if: always()
  with:
    name: mutation-report
    path: reports/mutation/
```

With `thresholds.break` in the configuration the run fails below a minimum score; the reporter `abap-dashboard` uploads the result to the Stryker Dashboard ([`reporters.md`](reference/reporters.md)).

For a pull request, test only the changed methods, and the objects whose tests changed:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0 # --since needs the history
- run: npx stryker-abap run --since origin/${{ github.base_ref }}
```

Details: [`performance.md`](reference/performance.md#test-only-what-changed).

## Next steps

- Your own mutators as rules or JavaScript modules: [`custom-rules.md`](reference/custom-rules.md)
- Run time, cache, incremental runs, line coverage: [`performance.md`](reference/performance.md)
- How it works: [`pipeline.md`](reference/pipeline.md), [`stryker-plugins.md`](reference/stryker-plugins.md), [ADR-001](adr/ADR-001-bridge.md)
