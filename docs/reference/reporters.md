# Reporters

Stryker reports on the transpiled JavaScript file: one `BooleanLiteral` mutant per switch point, plus thousands of ignored JS mutants. The `abap-*` reporters map this report onto the ABAP source. Background: [ADR-001](../adr/ADR-001-bridge.md). Configuration and test runner: [`stryker-plugins.md`](stryker-plugins.md).

## Reporters

| Name | Output | Options |
|---|---|---|
| `abap-html` | One HTML file: first the [places to check](#places-to-check), then the [overview per mutator](#overview-per-mutator), then all mutants with [mutation-testing-elements](https://github.com/stryker-mutator/mutation-testing-elements) | `abapHtmlReporter.fileName`, default `reports/mutation/mutation.html` |
| `abap-json` | Report in the [mutation-testing-report-schema](https://github.com/stryker-mutator/mutation-testing-elements/tree/master/packages/report-schema) | `abapJsonReporter.fileName`, default `reports/mutation/mutation.json` |
| `abap-clear-text` | Undetected mutants with ABAP lines, score table per ABAP file and per mutator | `clearTextReporter.reportMutants`, `clearTextReporter.reportScoreTable` (Stryker's options), `abapClearTextReporter.reportMutatorTable` (default `true`) |
| `abap-dashboard` | Upload to the [Stryker Dashboard](https://dashboard.stryker-mutator.io) | Stryker's `dashboard` options, API key in `STRYKER_DASHBOARD_API_KEY` |

The default files are the same as those of Stryker's `html` and `json` reporters: an ABAP project has no JavaScript of its own that Stryker would report on. Whoever also turns on Stryker's `html` or `json` (for debugging, say) must set a different file name for one of the two, otherwise they overwrite each other.

Without an explicit setting, `defineAbapConfig` sets `reporters: ['abap-clear-text', 'progress', 'abap-html', 'abap-json']`; `stryker-abap explain` needs `abap-json` for status and tests. Stryker's `html`, `json` and `clear-text` remain usable and report on the transpiled JavaScript, e.g. for debugging.

## Mapping to ABAP

All reporters use the same mapping (`toAbapReport`, computed once per run). It is based on `mapping.json` and `tests.json` from `abapUnit.outDir`:

- **Files:** the ABAP sources (`src/zcl_x.clas.abap`) with their source text, `language: 'abap'`. mutation-testing-elements has no ABAP highlighting and shows the code as plain text.
- **Mutants:** every switch literal (`true /*stryker-abap:<id>*/`, JS position from `mapping.json`) becomes its ABAP mutant:

  | Field | Value |
  |---|---|
  | `id` | ABAP mutant ID (stable, see [`pipeline.md`](pipeline.md)) |
  | `location` | Range in the ABAP source |
  | `mutatorName` | `Group.Operator`, e.g. `EqualityOperator.GreaterThanBoundary`: the same name as in `abap.mutators.include`/`exclude`; the filter in the HTML report shows one entry per operator |
  | `description` | `Group.Operator in code unit`, e.g. `EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN` |
  | `replacement` | ABAP replacement, e.g. `>=` (empty when removing) |
  | `status`, `statusReason`, `coveredBy`, `killedBy`, `testsCompleted`, `static`, `duration` | unchanged from Stryker |

- **Noise:** JS mutants without a switch point that Stryker ignored are dropped. Only `BooleanLiteral` is mapped; other JS mutators find the same literal (`true` as a condition) and are discarded as well.
- **Compile errors:** mutants that could not be built into the schemata are added with status `CompileError` and the reason as `statusReason`. As in Stryker, they do not count towards the score.
- **Disabled:** mutants covered by a `Stryker disable` comment ([`custom-rules.md`](custom-rules.md)) are added from `mapping.json` (`ignored`) with status `Ignored` and the comment's reason as `statusReason`; they do not count towards the score either.
- **Tests:** the test file is the ABAP source of the test class (`src/zcl_x.clas.testclasses.abap`), the position that of the method after `METHOD`. Test IDs remain Stryker's IDs so that `killedBy` and `coveredBy` stay valid; the name is `OBJECT: class->method`. Tests without a known source are listed under the empty file name, as the schema provides.
- **Errors:** if the report and `mapping.json` do not match (a result without a switch point or a switch point without a result), the reporter writes nothing and reports the error instead of silently losing mutants. The cause is usually a `stryker-abap prepare` without a subsequent Stryker run. Stryker only logs the error (`ERROR … An error occurred during 'wrapUp'`) and carries on; the reporter therefore sets exit code 1 itself (as Stryker does when `thresholds.break` is not reached), for `stryker-abap run` as well as for `npx stryker run`. `abap-html` and `abap-json` delete their file of the last run at the start of the mutation tests (after the dry run), so that no stale ABAP report is left behind when the run fails.

## Places to check

The HTML report starts with what a developer has to do (`todoList`), not with numbers. A guide with pictures is [Reading the report](../report.md); this section has the rules behind it.

| State | Meaning | Next step |
|---|---|---|
| No test runs this code | All tests miss the code (`NoCoverage`) | Write a test |
| Tests check too little | Tests run the code, but none fails when it changes (`Survived`) | Add a test case or an assertion |
| Accepted | A `Stryker disable` comment covers the mutants; folded, with the reason | – |
| In order | The tests noticed every change of the object; folded | – |

- **One entry per statement**, not per mutant: all surviving mutants of `WHERE quantity < 0` are one place, and so is a
  surviving `IfBodyRemoval` with the condition of its `IF`. Code no test runs is one entry per method.
- An entry shows the statement, the changes no test noticed, the tests that run it and a hint for the next step. The
  hint comes from the kind of the mutator (a boundary, a condition, a removal); it does not know the code.
- **The report cannot tell a weak test from a change without effect** (equivalent mutant), so it says "check". For the
  second case it offers the comment to copy: with a reason, before the statement, the place moves to "Accepted". There
  is no comment for a statement that follows another one on the same line, because it would apply to the first.
- Objects with the most places come first. They are unfolded up to 10 places in total.
- **Follows the navigation** of the report, like the overview per mutator: with a folder or file selected, only its
  places are listed, for a test file those that its tests run. "Show all places" leads back.
- The link of an entry opens its file; there, a second click jumps to the code.
- Compile and runtime errors are only counted, since they need no change of the tests.

The statement of a mutant is `statementRange` in `mapping.json`.

## `abap-clear-text`

```
[Survived] EqualityOperator.GreaterThanBoundary in ZCL_MUTATION_TARGETS=>BOOL_XSDBOOL (3f1c0a9b2d47)
src/zcl_mutation_targets.clas.abap:443:31
-       rv_result = xsdbool( iv_a > iv_b ).
+       rv_result = xsdbool( iv_a >= iv_b ).
```

`Survived` and `NoCoverage` are listed, with the mutant ID in parentheses for `stryker-abap explain <id>` ([`stryker-plugins.md`](stryker-plugins.md#commands)). Then follows the score table (`% score`, `% covered`, `# killed`, `# timeout`, `# survived`, `# no cov`, `# errors`) for all files and per ABAP file, then the [score table per mutator](#overview-per-mutator).

## Overview per mutator

mutation-testing-elements summarises only per file and folder; it shows the mutator only on the single mutant.
`abap-html` and `abap-clear-text` therefore also count the mutants per mutator group and per operator, across all
files (`mutatorSummary`):

- **Rows:** per group (part of `mutatorName` before the first dot) a total row, below it one row per `Group.Operator`,
  sorted by name. Only mutators that produced mutants in this run.
- **Columns:** score, killed, timeout, survived, no coverage, errors (runtime and compile errors), ignored, in HTML also
  total. The score is Stryker's (detected / valid, computed with `mutation-testing-metrics`); errors and ignored
  mutants do not count. `n/a` without valid mutants.
- **HTML:** section "Mutators" between the places to check and the report, open for a selected folder or file and
  collapsed for all files; groups collapsed (a click shows the operators).
  A click on a column sorts, groups by their total and operators within their group; first click: names A–Z, score
  worst first, counts largest first; second click reverses. The score is green, yellow or red according to
  `thresholds.high`/`low`. Follows the light and dark theme of the report.
  - **Click on a number** (e.g. survived for `EqualityOperator` or for `EqualityOperator.GreaterThanBoundary`)
    filters the report below to exactly these mutants: the table "All files" shows only the objects with such
    mutants, the file view only these mutants. In the tab "Tests" only the tests that cover or kill one of these
    mutants remain (`coveredBy`, `killedBy`), and only test files with such tests; without coverage data
    (`coverageAnalysis: 'off'`) the tests stay unchanged. A note above the report names the filter and the number of
    mutants, files and tests; "Remove filter" or another click on the number clears it. Under a filter, all status
    checkboxes are ticked in the file view (without a filter mutation-testing-elements shows only Survived,
    NoCoverage and Timeout, Killed only after ticking it). For this the page sets `selectedMutantStates` of the element
    `mte-file`, an internal property of mutation-testing-elements 3.8.4; check it when updating the version. The
    selected file or folder stays selected. The report shortens paths by the folders all files share; if only one
    package is left after filtering, it is hidden from the paths, and the overview maps that back.
  - **Follows the navigation** of the report (URL `#mutant/…`, `#test/…`): if a folder (package) or a file is
    selected, the table counts only its mutants, in the test view the mutants that the tests of the folder or test
    file cover or kill; the heading names the path. Without a selection, all mutants count. A filter stays in place
    while navigating.
  - Counting happens in the browser with the same functions as in the console (`summarize`, `mutantsInView`,
    `viewOf`, plus `filterReport` and `commonFolders`, written into the page as source text). Paths are those of the
    report, without the folders all files share (`normalizeFileNames` of mutation-testing-metrics).
- **Console:** after the score table per file, operators indented:

```
-----------------------------------|---------|----------|-----------|------------|----------|----------|----------
Mutator                            | % score | # killed | # timeout | # survived | # no cov | # errors | # ignored
-----------------------------------|---------|----------|-----------|------------|----------|----------|----------
EqualityOperator                   |   87.69 |       57 |         0 |          8 |        0 |        0 |         0
  GreaterThanBoundary              |   36.36 |        4 |         0 |          7 |        0 |        0 |         0
  LessThanBoundary                 |   85.71 |        6 |         0 |          1 |        0 |        0 |         0
…
```

  Switch off with `abapClearTextReporter: { reportMutatorTable: false }`. With all operators (fixture) these are about
  200 rows, considerably fewer in typical projects.

## `abap-dashboard`

`PUT <dashboard.baseUrl>/<project>/<version>[?module=<module>]`, header `X-Api-Key` from `STRYKER_DASHBOARD_API_KEY`, body the ABAP report (`reportType: 'full'`) or only the score (`mutationScore`).

Project and version come from `dashboard.project` and `dashboard.version`. If one of them is missing, the reporter reads it from the CI server: for GitHub Actions, CircleCI and Travis CI exactly like Stryker's `dashboard` reporter, additionally for GitLab CI.

| CI server | Detected by | Project | Version |
|---|---|---|---|
| GitHub Actions | `GITHUB_ACTION` | `github.com/<GITHUB_REPOSITORY>` | Branch or tag from `GITHUB_REF`, pull request `PR-<number>` |
| CircleCI | `CIRCLECI` | `<host from CIRCLE_REPOSITORY_URL>/<CIRCLE_PROJECT_USERNAME>/<CIRCLE_PROJECT_REPONAME>` | `CIRCLE_PR_NUMBER`, else `CIRCLE_BRANCH`, else `CIRCLE_TAG` |
| Travis CI | `HAS_JOSH_K_SEAL_OF_APPROVAL` | `github.com/<TRAVIS_REPO_SLUG>` | `TRAVIS_PULL_REQUEST_BRANCH`, else `TRAVIS_BRANCH` |
| GitLab CI | `GITLAB_CI` | `<CI_SERVER_HOST>/<CI_PROJECT_PATH>`, e.g. `gitlab.com/group/project` | Merge request `MR-<CI_MERGE_REQUEST_IID>`, else `CI_COMMIT_BRANCH`, `CI_COMMIT_TAG`, `CI_COMMIT_REF_NAME` |

Locally, as with Stryker, there is no detection: without both values the reporter uploads nothing and reports what is missing.

As things stand, the public dashboard (`dashboard.stryker-mutator.io`) accepts only GitHub repositories (login and API key via GitHub; not tried with a GitLab project). A GitLab project therefore needs its own dashboard (`dashboard.baseUrl`) or a different project name in `dashboard.project`.

## Checks

`npm run test:e2e` (after `npm run build`) checks on the fixture:

- `abap-json` is valid against the mutation-testing-report-schema 3.8.4 (ajv).
- The report contains exactly one file, `src/zcl_mutation_targets.clas.abap`, with its source text and all 908 ABAP mutants (878 Killed, 24 Survived, 4 NoCoverage, 2 Timeout, none ignored). Range, group, description and replacement match `mapping.json`.
- The mutation score is identical to Stryker's own count (`mutation-testing-metrics` on Stryker's JSON report): 96.92 % overall, 97.35 % of the covered.
- The 171 tests are in `src/zcl_mutation_targets.clas.testclasses.abap`, each with a position.
- `abap-html` contains the ABAP report; `abap-clear-text` lists the survivors with ABAP path and the score row.

In the HTML view, the overview shows `zcl_mutation_targets.clas.abap` with 96.92 %. In the file view the mutants are at their ABAP locations, e.g. the survivors in `bool_xsdbool` (line 443) and `bool_boolc` (line 447).
