---
name: stryker-plugin-dev
description: Conventions and debugging recipes for the StrykerJS plugins of stryker-abap (Ignore plugin abap-markers, TestRunner abap-unit, abap-* reporters) - plugin declaration with strykerPlugins/declareClassPlugin/commonTokens, the instrumenter namespace (__stryker__, currentTestId, activeMutant, mutantCoverage), running a local plugin via the plugins option, and debugging with concurrency 1 and --inspect. Use it whenever code in packages/stryker-plugin is written or changed, when Stryker reports "No tests were executed", odd mutant statuses, missing coverage, or when someone asks how Stryker talks to the ABAP test runner.
metadata:
  internal: true
---

# Developing the Stryker plugins

Stryker has no mutator plugins (removed in v4). stryker-abap therefore only uses the official plugin
kinds **Ignore**, **TestRunner** and **Reporter**; changing Stryker core packages is off limits.
Background: `docs/adr/ADR-001-bridge.md`.

Versions are pinned: `@stryker-mutator/*` 10.1.1. After an upgrade, re-check the names below
against the installed packages instead of trusting memory.

## Declaring plugins

```ts
import { PluginKind, declareClassPlugin, commonTokens, tokens } from '@stryker-mutator/api/plugin';

export const strykerPlugins = [
  declareClassPlugin(PluginKind.Ignore, 'abap-markers', AbapMarkersIgnorer),
  declareClassPlugin(PluginKind.TestRunner, 'abap-unit', AbapUnitTestRunner),
  declareClassPlugin(PluginKind.Reporter, 'abap-html', AbapHtmlReporter), // also abap-json, -clear-text, -dashboard
];
export const strykerValidationSchema = /* schema/abap-unit-options.json: abapUnit, abap, abapHtmlReporter, abapJsonReporter */;
```

Class plugins receive dependencies by injection: `static inject = tokens(commonTokens.options, commonTokens.logger)`
(`'globalNamespace'` is not a token Stryker provides; use `INSTRUMENTER_CONSTANTS.NAMESPACE`).
`defineAbapConfig` (`packages/config`) adds the plugin as an absolute path to Stryker's `@stryker-mutator/*`.
Every option a plugin reads must be in `strykerValidationSchema`, or Stryker warns about it.
Plugins run from `dist`: run `npm run build` before trying them with Stryker.

Stryker's `deepMerge` (config file + CLI/API options) crashes on `null` in both: never put `plugins: null` or
other nulls into a generated config.

## The instrumenter contract

Use `INSTRUMENTER_CONSTANTS` from `@stryker-mutator/api/core` instead of string literals:

| Constant                     | Value                       | Who sets it                               |
| ---------------------------- | --------------------------- | ----------------------------------------- |
| `NAMESPACE`                  | `__stryker__`               | global object the instrumented code reads |
| `CURRENT_TEST_ID`            | `currentTestId`             | test runner, **before** a test's `setup`  |
| `ACTIVE_MUTANT`              | `activeMutant`              | test runner, before a mutant run          |
| `MUTATION_COVERAGE_OBJECT`   | `mutantCoverage`            | instrumented code (`static` / `perTest`)  |
| `ACTIVE_MUTANT_ENV_VARIABLE` | `__STRYKER_ACTIVE_MUTANT__` | command runner only                       |

Coverage recorded while no test is current lands in `static`; those mutants force a run of all tests.
For ABAP this happens in class constructors and `class_setup`, so set the test ID early.

## Ignore plugin

`shouldIgnore(path)` is called per AST node. Return a reason string to ignore it. Only BooleanLiterals
with a `/*stryker-abap:<ID>*/` comment are ABAP mutants; Babel attaches the comment as
`trailingComments` of the literal. The BooleanLiteral mutator also removes `!` from unary expressions;
ignore those too.

## TestRunner abap-unit

`packages/stryker-plugin/src/test-runner/abap-unit-runner.ts`; behaviour documented in
`docs/reference/stryker-plugins.md`. Points that are easy to break:

- Test list: `<workDir>/tests.json` from `prepare` (only the mutated objects; never import
  `output/index.mjs`, it starts a test run). Test id = name = `OBJECT: localclass->method`.
- Order per local test class: `class_setup` → (`setup` → method → `teardown`)* → `class_teardown`;
  `class_teardown` always runs (`cl_osql_test_environment=>create` fails after an undestroyed one).
- `init.mjs` is imported once per process and cannot be unloaded → `reloadEnvironment: false`. For
  `mutantActivation: 'static'` set `activeMutant` **before** the first import.
- Hits during `class_setup` are moved from `static` to every test of the class; otherwise each such
  mutant costs a new worker and a run of all tests.
- `fileName` of a test result must be absolute (Stryker warns "Test file … not found in input files").
- Failure messages: `kernel_cx_assert` has an empty JS `message`; read `msg`, `expected`, `actual`
  (ABAP values, `.get()`).

The dry run must be green, or Stryker stops ("There were failed tests in the initial test run").
The fixture needs `abap.authorityCheck: true` for `auth_check` (KI-5).

## Checking statuses

A fast run with a high score can still be wrong. On the fixture every method has a test of the same
name, so join the JSON report with `mapping.json` and check that each Killed mutant's `killedBy`
names that test (`packages/cli/e2e/stryker-run.e2e.test.ts` does this). In the report, lines and
**columns are 1-based** (`mapping.json` columns are 0-based); inside the instrumenter, lines are
0-based. Join only `BooleanLiteral` mutants: excluded JS mutants sit at the same position and are
reported as `Ignored`. Comparing with `coverageAnalysis: 'off'` and `concurrency: 1` must give the
same statuses (NoCoverage there is Survived).

## Reporters abap-*

All four call `toAbapReport` (`src/reporters/abap-report.ts`) once per run (`abapReportOf` caches by report object),
with `mapping.json` and `tests.json` from `abapUnit.outDir`. Rules learned on the fixture:

- Join only `BooleanLiteral` results to switch points: Stryker also reports excluded mutators
  (`ConditionalExpression`, …) on the same `true`, as `Ignored`, often before the literal's own result.
- Report column = `mapping.json` column + 1; lines are equal.
- Tests in `report.testFiles` are numbered by Stryker (`"0"`, `"1"`, …); `killedBy`/`coveredBy` use these
  numbers. Match a test to its ABAP class by `name` (`OBJECT: class->method`), and keep the number as `id`.
- `report.config.mutate` still names the transpiled `.mjs` files; that is Stryker's real config, leave it.
- An error in `wrapUp` is only logged by Stryker (`An error occurred during 'wrapUp'`), so the abap-* reporters
  set `process.exitCode = 1` themselves (Stryker also uses `process.exitCode` and never resets it), and
  `abap-html`/`abap-json` delete their old file in `onDryRunCompleted` so a stale report never survives.
- `mutatorName` in the report is `Group.Operator` (`mutatorNameOf`). Mutants under a `Stryker disable` comment are
  not in Stryker's result at all: they come from `mapping.json` (`ignored`) as `Ignored` with the comment's reason,
  like `compileErrors` as `CompileError`.
- Score check: `calculateMutationTestMetrics` (mutation-testing-metrics 3.8.4, as in core 10.1.1) on Stryker's
  JSON report and on the ABAP report must give the same `mutationScore`. Docs: `docs/reference/reporters.md`.

## Debugging

- Fixture: `npm run build`, then `cd fixtures/mutation-targets && node ../../packages/cli/dist/bin.js run`
  (config `stryker.config.mjs`, report `reports/mutation.json`).
- `concurrency: 1`, `cleanTempDir: false`, then inspect `.stryker-tmp/sandbox-*` (instrumented file,
  resolved paths of `setup.mjs` and `node_modules`).
- `testRunnerNodeArgs: ['--inspect-brk']` and attach a debugger to the child process.
- `logLevel: 'debug'` / `fileLogLevel: 'trace'` show every runner call.
- Count mutants by status, not in total: ignored JS literals appear in the raw report as `Ignored`.
- A mutant killed by `TypeError`/`ReferenceError` instead of an assertion usually means a broken
  postprocessor or switch point, not a good test.
