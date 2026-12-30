# Stryker plugins, configuration and CLI

How Stryker tests the ABAP mutants: configuration with `defineAbapConfig`, the commands `stryker-abap prepare` and `run`, the ignore plugin `abap-markers` and the test runner `abap-unit`. Background: [ADR-001](../adr/ADR-001-bridge.md). How the switch points are made is described in [`pipeline.md`](pipeline.md), the reporters in [`reporters.md`](reporters.md).

## Configuration

```js
// stryker.config.mjs
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({
  mutate: ['src/**/*.clas.abap'], // ABAP files; without it, all files from abap.sourceDirs
  reporters: ['abap-html', 'abap-json', 'abap-clear-text', 'progress'], // default: abap-clear-text, progress, abap-html, abap-json
  mutator: { excludedMutations: ['StringLiteral', 'BlockStatement.SortRemoval'] }, // ABAP groups and operators
  abap: {
    sourceDirs: ['src'], // default
    dependencyDirs: ['ddic-stubs'], // only for the syntax check and transpiling, not mutated
    setup: { filename: 'stryker-setup.mjs', preFunction: 'setup' }, // e.g. SQLite for Open SQL
    authorityCheck: true, // check AUTHORITY-CHECK (KI-5), off by default
  },
});
```

All options with type and description, generated from the schema: [`configuration.md`](configuration.md).

| `abap` option | Default | Meaning |
|---|---|---|
| `sourceDirs` | `['src']` | ABAP sources in abapGit format; what `mutate` matches is mutated |
| `dependencyDirs` | – | Z objects of other packages, DDIC stubs: loaded, checked, transpiled, not mutated |
| `workDir` | `.stryker-abap` | Schemata, transpiled JS, `mapping.json`, `tests.json`, cache |
| `mutators` | all except those off by default | `include`/`exclude` with group or `Group.Operator` |
| `version` | `v757` | ABAP version of the sources for parser and syntax check, as in abaplint (`v758`, `Cloud`, …); objects with newer syntax are not mutated, with a warning |
| `downport` | off | `true` or `{ version }` (default v702) |
| `transpileConfig` | – | The project's `abap_transpile.json`, if it runs its unit tests on Node.js already: file filters (for `sourceDirs`), skipped tests, setup and transpiler options apply; folders and `libs` do not (use `dependencyDirs`) |
| `skipTests` | – | Unit tests to leave out, `{ object, class, method, note }`, e.g. because they fail on Node.js without mutants too |
| `skipCritical` | `false` | Leave out test classes with `RISK LEVEL CRITICAL` |
| `setup` | – | Module the test run calls first (`filename` relative to the project, `preFunction`) |
| `openAbap` | from GitHub, cache in `workDir/cache` | `{ dir }` own checkout, `{ url }` mirror, `false` without |
| `authorityCheck` | `false` | `AUTHORITY-CHECK` fails unless the test grants the authorisation |
| `customRules` | – | Rule files (`stryker-abap.rules.json`), relative to the project: [`custom-rules.md`](custom-rules.md) |
| `mutatorPlugins` | – | Globs of modules with own mutators (`defineAbapMutator`): [`custom-rules.md`](custom-rules.md) |
| `cache` | `true` | Reuse the last build in `workDir` if nothing has changed: [`performance.md`](performance.md) |

`defineAbapConfig` adds:

- `testRunner: 'abap-unit'`, `coverageAnalysis: 'perTest'`, `reporters: ['abap-clear-text', 'progress', 'abap-html', 'abap-json']` (all can be overridden).
- `plugins`: Stryker's own (`@stryker-mutator/*` or the ones given) plus `@abap/stryker-plugin` as an absolute path; installing `@abap/stryker-cli` is enough.
- `ignorers: ['abap-markers']`; `ignorePatterns` extended by `<workDir>/cache`, `<workDir>/abap` and `<workDir>/coverage` (build of `stryker-abap coverage`).
- `mutate` for Stryker: the transpiled files with switch points from `mapping.json`. The ABAP globs go to the engine.
- `mutator.excludedMutations` for Stryker: always all JS mutators except `BooleanLiteral`. The user's names go to the engine only. Otherwise, e.g., `BooleanLiteral` (also an ABAP group) would switch off every switch point.
- `abapUnit: { outDir, authorityCheck }` for the test runner.

Stryker validates `abap`, `abapUnit`, `abapClearTextReporter`, `abapHtmlReporter` and `abapJsonReporter` against the plugin's schema (`packages/stryker-plugin/schema/abap-unit-options.json`) and reports typos as for its own options.

**Validation before `prepare`:** `defineAbapConfig` already validates `abap` against the same schema when loading and stops with all errors at once, in Stryker's wording and with a suggestion for unknown options:

```
Invalid stryker-abap config:
  Config option "abap" has an unknown property "mutator". Did you mean "mutators"?
  Config option "abap.workDir" has the wrong type. It should be a string, but was a number.
```

`prepare` also rejects unknown names in `abap.mutators.include`/`exclude` and `mutator.excludedMutations` (`abap.mutators.exclude: unknown mutator "EqualityOperatr"; did you mean "EqualityOperator"?`), because a typo would otherwise silently do nothing. Known are all groups and `Group.Operator` of the registry, including custom rules and plugins. Stryker's JS mutators without an ABAP counterpart (`ArrowFunction`, `CallExpression`, `OptionalChaining`, `UpdateOperator`) are allowed and select nothing, so that a list copied from a JS project does not fail.

## Commands

| Command | What it does |
|---|---|
| `npx stryker-abap run` | `prepare`, then Stryker via its API (`new Stryker(options).runMutationTest()`); at the end the run time of `prepare`, Stryker and in total |
| `npx stryker-abap prepare` | Build only; afterwards `npx stryker run` works too (e.g. as an npm `pre` script) |
| `npx stryker-abap list-mutators` | Catalogue of the mutators; with a configuration also the custom rules and plugins (`--json` for JSON) |
| `npx stryker-abap coverage` | Line coverage of the ABAP sources by their unit tests, without mutants, as LCOV (`-o`, default `reports/coverage/lcov.info`) and HTML (`html` next to it, `--no-html` without): [`performance.md`](performance.md#line-coverage-stryker-abap-coverage) |
| `npx stryker-abap explain <id>` | One mutant of the last `prepare`: change, status and the tests that covered and killed it |
| `npx stryker-abap survivors` | The undetected mutants (`Survived`, `NoCoverage`) of the last run with change and covering tests, as text or `--json`; input of the skill `abap-survivor-analysis`: [`ai-skills.md`](ai-skills.md) |
| `npx stryker-abap install-skill` | Copies the bundled skills for coding assistants to `.claude/skills` (`-d` other folder, `-f` overwrite); without GitHub access, otherwise `npx skills add`: [`ai-skills.md`](ai-skills.md) |

`prepare` and `run` report warnings (e.g. a disable comment with an unknown mutator name) as `stryker-abap: warning: …` and then `<n> mutants, <n> compile errors, <n> ignored, <n> tests, prepared in …`, or `… reused the unchanged build in …` when the last build was reused. Both know `--no-cache` (rebuild even if nothing has changed) and `--timings` (duration of each stage of `prepare`); see [`performance.md`](performance.md).

**`explain`:** the ID is in the HTML report and in `abap-clear-text` (`[Survived] EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN (a1b2c3d4e5f6)`); a unique prefix is enough. Mutator, location and the lines before/after come from `mapping.json`. Status and tests come from the ABAP JSON report (`abapJsonReporter.fileName`, default `reports/mutation/mutation.json`), so only with the reporter `abap-json` (default; whoever sets `reporters` must list it); without it, `explain` lists the tests of the mutated object. For compile errors and ignored mutants the reason is shown.

```
Mutant ccf3e2fce82d: CustomLoggerRemoval.Removal in ZCL_PRICE_CALCULATOR=>PRICE_IN_EURO
src/zcl_price_calculator.clas.abap:25:5
-       zcl_logger=>log( |Price { iv_amount }| ).
+

Status: Killed (Expected table to contain 1 rows, got 0)
Covered by 1 test(s):
  ZCL_PRICE_CALCULATOR: ltc_price_calculator->price_in_euro  (killed it)
(from reports/mutation/mutation.json)
```

The commands read the first Stryker configuration in the project (`stryker.config.json`, `.js`, `.mjs`, … as Stryker does) or the one given with `-c, --config`. A configuration without `defineAbapConfig` (e.g. JSON with an `abap` section) is resolved with it. Without a configuration file the defaults of `defineAbapConfig()` apply, as long as the project has the folder `src`; `run` and `prepare` say so. Stryker then suggests `stryker init` in its log; ignore that, it knows nothing about ABAP. Only a direct `npx stryker run` after `prepare` still needs a configuration file. `list-mutators` works without a configuration and then shows only the built-in mutators.

## Ignore plugin `abap-markers`

Of all JS mutants, only the literals `true /*stryker-abap:<id>*/` remain, i.e. exactly one Stryker mutant (`true` → `false`) per ABAP mutant. Other `BooleanLiteral` mutants and the removal of `!` are ignored. Checked with Stryker's own instrumenter (`packages/stryker-plugin/test/ignorer.test.ts`).

## Test runner `abap-unit`

- **Test list:** `prepare` writes `tests.json` with the local test classes of the mutated objects, without the tests of open-abap and `dependencyDirs`, per class with ABAP file and position of the test methods (for the reporters). It reads `getData()` from the generated `output/index.mjs` in an empty VM context; `index.mjs` itself is not imported, because it starts the test run.
- **Test ID and name:** `OBJECT: local_class->method`, like `--filter` of the transpiler's runner.
- **Order per test class:** `class_setup` → (`setup` → method → `teardown`)* → `class_teardown`. `class_teardown` always runs. If `class_setup` fails, all tests of the class are red.
- **Coverage:** `currentTestId` is set before `setup`. Hits in `class_setup` count for all tests of the class instead of as static. Only what runs at load time (e.g. class constructors) stays static.
- **Loading:** import `output/init.mjs` once per process (runtime, all modules, setup), then the modules of the local test classes. ES modules cannot be unloaded, hence `reloadEnvironment: false`: for static mutants Stryker starts a new worker, and the runner loads the code with the mutant already active.
- **State between runs:** before each run after the first, the runner puts back what the one before changed (`runtime-state.ts`): static attributes, also of local test classes and test doubles, and the objects they reference, global data of function groups and programs, `sy`, ABAP memory, event registrations and the rows of SQLite databases. Otherwise a mutant would hand its state to the next one in the same process, and tests would fail or pass for the wrong reason. On the fixture this takes about 6 ms per mutant. Not reset: tables that code creates or changes with DDL, databases other than SQLite (with a warning), files, and state that a `setup` module keeps in JavaScript. If tests depend on such state, Stryker's `maxTestRunnerReuse: 1` starts a new process per mutant, which is much slower.
- **Mutant run:** `testFilter`, stop at the first failure unless `disableBail`, `hitLimit` → timeout. Endless loops that do not pass their switch point again (the switch point is before the loop) are ended by Stryker's timeout (`timeoutMS`).
- **Failure messages:** `cl_abap_unit_assert` → `msg` with `expected`/`actual`; other ABAP exceptions → class name and `get_text( )`; JS errors → name and message.
- **Authorisations (KI-5):** with `authorityCheck: true`, open-abap's authority test double is restricted to an empty set of authorisations after loading (`cl_aunit_authority_check=>get_controller( )->restrict_authorizations_to( … )`).

## Incremental mode

`incremental: true` works with Stryker's standard process. Stryker matches the transpiled files by diff, not by lines. Tested on a copy of the fixture: after two lines inserted before all methods, which shifts every switch point in the ABAP and in the JS, all results were reused. As with Stryker, the result file is `reports/stryker-incremental.json` (`incrementalFile`).

**Changed statements:** Stryker reuses a result as long as the code at the mutant's location stays the same. For a switch point that is always the literal `true`; which ABAP mutant is behind it is told only by the comment after it (`true /*stryker-abap:<id>*/`). If an ABAP statement changes, its mutant gets a new ID, and Stryker would have taken over the old result for it. So before the Stryker run (unless `force: true`), `stryker-abap prepare` and `run` remove every result from the incremental file (`incrementalFile`) whose ID no longer exists in the new build, and report `incremental: <n> results of changed ABAP mutants dropped`. The same rule then applies as with Stryker for JavaScript: a mutant is tested again when its own code changes. As with Stryker, changes elsewhere in the same method that affect the result are not detected; if in doubt, use `--force` or `force: true`. This always happens when the incremental file exists, even without `incremental` in the configuration: `stryker-abap prepare` does not see Stryker's command line, and a later `npx stryker run --incremental` should not take over results of changed mutants.

For your own experiments call Stryker directly (`node node_modules/@stryker-mutator/core/bin/stryker.js run`). In an npm workspace, `npx` changes to the folder with the nearest `package.json` and then does not find the configuration.

## Checks

`npm run test:e2e` (after `npm run build`) runs `stryker-abap run` on the fixture (`fixtures/mutation-targets/stryker.config.mjs`). It checks:

- The initial test run is green: 171 tests, with `authorityCheck`.
- Stryker receives exactly one mutant per ABAP mutant: 908 with the default operators.
- Status: 878 Killed, 24 Survived, 4 NoCoverage, 2 Timeout.
- Every killed mutant was killed by the test named like its method.
- `perTest` reduces the test runs: about one test per mutant instead of 171.

For comparison (not part of the e2e test): `coverageAnalysis: 'off'` gives the same statuses (NoCoverage there as Survived) but runs all tests for every mutant and takes about 100 times as long. With `concurrency: 1` the statuses are identical.

The 24 surviving mutants are gaps in the fixture's tests, e.g. boundaries `>` → `>=` or removing `rv_result = abap_false.` when the result is initial anyway. The timeouts are endless loops, e.g. `+=` → `-=` in a loop.
