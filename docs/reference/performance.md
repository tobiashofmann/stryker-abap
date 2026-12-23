# Run time, cache, incremental mode and line coverage

## Run times of the fixture

Measured on an Apple M4 (10 cores), macOS 27.2.1, Node.js 24.22.2, with `fixtures/mutation-targets` (about 900 mutants,
170 tests, `concurrency: 4`):

| Run | Duration |
|---|---|
| `stryker-abap prepare` without cache (`--no-cache`) | 3.0–3.1 s |
| `stryker-abap prepare` with cache, nothing changed | 0.04 s (process 0.3 s) |
| `stryker-abap run`, first run | 6.8 s (prepare 3.0 s, Stryker 3.8 s) |
| `stryker-abap run`, second run without changes | 2.3 s (prepare 0.04 s, Stryker 2.2 s) |
| `stryker-abap coverage` | 2.1 s |

`prepare --timings` shows where the time goes (first run):

```
stryker-abap: prepare stages:
  open-abap                    0.03 s  1 %
  cache check                  0.03 s  1 %
  load and parse               0.09 s  3 %
  find mutations               0.07 s  2 %
  schemata and syntax check     1.0 s  33 %
  transpile and postprocess     1.9 s  60 %
  mapping and tests            0.00 s  0 %
  total                         3.1 s
```

About 0.8 s of the syntax check is open-abap, which it parses too: without `cx_static_check`, classes that use exception
classes of the project would not be mutated.

The syntax check runs once over the assembled files instead of once per mutant ([`pipeline.md`](pipeline.md)); its time
grows with the size of the code, not with size times mutants. A generated class with 10,006 lines and 22,998 mutants takes
1.6 s for schemata and syntax check.

### Real code

The fixture is written for mutation testing; open-abap (pinned commit) is not. Mutated were its folders `json`, `conv`,
`date_time`, `ixml`, `uuid`, `bigint` and the class `cl_http_utility`: 19 files, 5,595 lines. All of open-abap (`src`) was
the project, `concurrency: 4`, `AssignmentRemoval` included (same machine):

| | |
|---|---|
| Mutants | 2,983, plus 2 compile errors |
| Tests | 1,294 |
| `prepare` without cache | 5.9 s (transpile 3.3 s, schemata and syntax check 1.3 s) |
| Stryker | 15 s |
| Result | 2,189 Killed, 55 Timeout, 324 Survived, 415 NoCoverage: score 75.2 % |

`AbapAssignment.AssignmentRemoval` made 127 of these mutants (4 %): 111 detected, 15 survived, 1 without coverage.
`AbapClear.ClearRemoval` made 16: 4 killed, 12 survived. Most of the 12 reset a variable that is empty or completely overwritten
anyway, so the `CLEAR` is redundant there; in a loop it can also hide that no test has two rows.

`prepare` for all of open-abap (without `mutate`): 11,840 mutants, 11 compile errors, 10.1 s.

Five open source projects, among them abapGit (52,524 mutants, `prepare` 43 s) and abap2xlsx (17,180 mutants, 19 s), are built
completely every week, and a part of their mutants is run; numbers and status in
[`reference-projects/README.md`](https://github.com/tobiashofmann/stryker-abap/blob/main/reference-projects/README.md).

### Parallel syntax check of single variants

Only for objects whose errors cannot be assigned to single mutants, and with `checkVariants: true`, which the
numbers below were measured with.

The variants do not depend on each other: each is the text of the file with exactly one switch point. `prepare`
therefore distributes them over worker threads, one per CPU core (`os.availableParallelism()`), at most four, with at
least 40 variants per thread. Each thread parses the project itself and takes batches of 8 variants from a queue, so
fast and slow cores (performance and efficiency cores) finish at the same time. The results are taken over in the
order of the variants: mapping and JavaScript are byte-identical to the check in one thread.
`packages/engine/e2e/variant-workers.e2e.test.ts` checks this on the built engine package: the whole result of the
fixture with 4 threads and with one, and that with 200 variants, every seventh of them invalid, the errors land
exactly at their places. The worker file exists only in the build: unit tests and pipeline e2e tests run on the
TypeScript sources and therefore in one thread, the CLI e2e tests (`dist/bin.js`) with threads.

Syntax check of the fixture (869 mutants):

| Threads | Apple M4, 10 cores | Linux, 2 CPUs (runner for private repos) | Linux, 4 CPUs (runner for public repos) |
|---|---|---|---|
| 1 | 25.3–25.8 s, 0.5 GB | 29.7 s | 29.1 s |
| 2 | 14.4 s | 19.5 s (default) | – |
| 4 (default from 4 cores) | 10.2–11.4 s, 1.4 GB | – | 13.6 s |
| 6 | 9.4 s | – | – |
| 10 | 9.9–10.1 s, 3.2 GB | – | – |

Linux: container `node:24` under podman, limited to 2 or 4 CPUs (`--cpuset-cpus`).

The checks of parallel threads slow each other down (one check takes 29 ms alone, 43 ms with 4 threads, 83–100 ms
with 10 threads; probably memory bandwidth and V8's garbage collection). Separate processes instead of threads were
only about 10 % faster in a test (4 processes 9.3 s, 8 processes 8.3 s). More than four threads hardly help but cost
about 0.2–0.3 GB of memory each; hence the upper limit.

### Concurrency

Stryker part of `stryker-abap run` on the fixture, warm cache:

| `concurrency` | `coverageAnalysis: 'perTest'` | `coverageAnalysis: 'off'` |
|---|---|---|
| 1 | 1.9 s | 485 s |
| 2 | 2.0 s | 283 s |
| 4 | 2.2 s | 187 s |
| 8 | 2.2 s | 140 s |

With `perTest` (default of `defineAbapConfig`) mostly one test runs per mutant; the test runs together cost about
1 s, the rest is the start of Stryker and its workers. More workers only help when the tests themselves take time,
as with `off` (all 170 tests per mutant): from 1 to 8 workers 3.5 times faster. For projects with slow tests,
`concurrency` up to the number of cores pays off; Stryker's default (cores − 1, from 4 cores) fits.

## Cache of the prepare stage

`prepare` (and therefore `stryker-abap run`) rebuilds only when something that affects the build has changed.
Otherwise it returns the last build in the `workDir` and reports
`… reused the unchanged build in 0.04 s (--no-cache builds anew)`.

The key is a SHA-256 over:

- the content of all files in `sourceDirs` and `dependencyDirs` (including XML, without `.git`, `node_modules` and the
  `workDir` itself), of an own open-abap checkout (`openAbap: { dir }`), of the rule files (`customRules`) and of the
  plugin modules that the globs of `mutatorPlugins` match. The default clone of open-abap lies in the `workDir` and
  is not included with its content: its state is fixed by the pinned commit in the pipeline's code;
- the options `sourceDirs`, `dependencyDirs`, `mutate`, the changes of `run --since`, `mutators` (with `mutator.excludedMutations`), `customRules`,
  `mutatorPlugins`, `version`, `downport`, `setup` (path and function), `transpileConfig` (with the content of the file), `skipTests`,
  `skipCritical`, `openAbap`, `workDir`;
- the code of stryker-abap (engine, pipeline, switch class) and the versions of `@abaplint/core`,
  `@abaplint/cli`, `@abaplint/transpiler-cli` and `@abaplint/runtime`.

Paths are included relatively, modification times are not: a moved or freshly checked-out project with the same
content hits the cache. Not in the key:

- **Modules a plugin imports:** whoever splits a plugin over several files rebuilds with `--no-cache` after a change.
- **The content of the `setup` module:** the tests import it at run time; the build does not depend on it.
- **Stryker options** such as `concurrency`, `timeoutMS`, `reporters`, `incremental`: they only take effect in the
  Stryker run.

The build counts as reusable only if `prepare-cache.json` (key, warnings, run times) matches and `mapping.json`,
`tests.json` and `output/index.mjs` still exist. `prepare` deletes the file at the start of a build and writes it last:
an aborted build is never reused. Warnings (e.g. about disable comments) are stored in the file and also appear for a
reused build.

Switch off: `abap: { cache: false }` in the configuration or `--no-cache` for `prepare` and `run`.

## Incremental mode

`incremental: true` works as with Stryker. Because every switch point holds the same literal `true`, stryker-abap
removes the results of changed ABAP mutants from the incremental file before the run
([`stryker-plugins.md`](stryker-plugins.md#incremental-mode)). Together with the cache: without changes `prepare`
reuses the build and Stryker all results; after a statement has changed, `prepare` rebuilds (1.6 s on the fixture
`custom-rules`) and Stryker tests only its mutants (`7 of … mutant result(s) are reused`, checked in
`packages/cli/e2e/prepare-cache.e2e.test.ts`).

## Test only what changed

`run --since <ref>`:

```sh
npx stryker-abap run --since main
```

For feature branches and pull requests: only code that changed since the branch left the given Git revision (branch, tag
or commit) is mutated. Uncommitted changes and new files that Git does not track yet count as well; commits that only
the other branch has do not.

- **Changed code:** all mutants of every method, form and function module with a changed line, not only those on the
  line itself.
- **Changed tests:** all mutants of an object whose `*.testclasses.abap` changed, or of a program with a changed test
  method: only the run shows which code the tests reach.
- **Not selected:** changes outside of code units (declarations, constants, types, DDIC objects), and code that is only
  indirectly affected, e.g. the callers of a changed method. Changed global test classes and shared test helpers do
  not select the objects they test either. A regular run over the whole project covers these cases.
- `mutate` and `mutators` of the configuration apply in addition.
- **What still runs over everything:** a change in ABAP is always transpiled with the whole project, and the initial
  test run executes all tests of `sourceDirs`; they must be green. Per mutant only the tests that reach it run.
- **Incremental mode** is off for this run and its file stays as it is, so the results of a full run are not lost.
- The reports contain only the tested mutants and overwrite those of the last run; `thresholds.break` applies to their
  score. The next run without `--since` builds the full set again.

Without changed ABAP files the command ends at once with exit code 0. In CI, Git needs the history: with
`actions/checkout`, set `fetch-depth: 0` and use the remote branch (`--since origin/main`).

## Line coverage (`stryker-abap coverage`)

Shows which ABAP lines the unit tests execute, independent of the mutants.

```sh
npx stryker-abap coverage            # reports/coverage/lcov.info and reports/coverage/html/index.html
npx stryker-abap coverage -o cov.info --no-html
```

```
stryker-abap: line coverage:
  src/zcl_mutation_targets.clas.abap    328/331 lines   99.1 %
  All files                             328/331 lines   99.1 %
stryker-abap: line coverage written to reports/coverage/lcov.info
```

Process: the sources are transpiled without mutants to `<workDir>/coverage/output`; the transpiler's source maps then
point to the original sources. The tests of each object run separately under V8 coverage (`NODE_V8_COVERAGE`), with
`setup` and `authorityCheck` as in the mutation run. Every ABAP line with code gets the execution count of the most
frequently executed code on it; the runs of the objects are added up.

- **Executable lines:** lines with code according to the source map, without comments, without frames (`METHOD`,
  `CLASS … IMPLEMENTATION`, `FORM`, `FUNCTION`, `MODULE`) and without end statements (`ENDMETHOD`, `ENDIF`,
  `ENDLOOP`, …), recognised by abaplint's statement class (a variable `method` stays an assignment). Their source map
  points to declarations or closing braces that V8 attributes to the block before; an `ENDIF` after a branch that was
  not entered would otherwise count 0. `ELSE` and `CATCH` count how often their branch was entered; `WHEN` counts how
  often its condition was checked (`WHEN OTHERS` has no code of its own). Whether a `WHEN` branch ran is shown by the
  lines inside it.
- **Reported** are the files in `sourceDirs` without test classes; not `dependencyDirs` and open-abap.
- **Objects that cannot be transpiled**, e.g. because a class they use is missing, are left out with a warning.
- **Red tests** do not stop the run; coverage is counted anyway, with one warning per object.
- **Format:** LCOV (`SF`, `DA`, `LF`, `LH`), paths relative to the project, readable e.g. by SonarQube or VS Code
  (Coverage Gutters). Plus an HTML report in the folder `html` next to the LCOV file (`--no-html` without): Istanbul's
  report (as with nyc and Vitest), one page per folder and file with the ABAP source, executed lines green, lines not
  executed red. Every executable line is a "statement" there; the columns "Functions" and "Branches" stay empty
  (0/0), because only lines are measured.
- **Not part of the mutation report:** that already shows `NoCoverage` per mutant, Stryker's mutant
  coverage. A line view there would add no information: executed is executed.

Checked in `packages/cli/e2e/coverage.e2e.test.ts`: on `fixtures/mutation-targets` the lines not executed are exactly
those that no test reaches (1321, 1339, 1343).
