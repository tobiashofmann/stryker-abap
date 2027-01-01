# @abap/stryker-pipeline

## 0.2.1

### Patch Changes

- 13701ea: A damaged incremental file is reported with its name and what to do, instead of a `SyntaxError` with a stack trace.
- f9aa8e4: A source folder can have the name of an object, e.g. `abap`. Before, the build failed with `ABAP_TYPEKIND not found`,
  because the type group `ABAP` of open-abap was left out.
- 47e1c0a: `npx stryker-abap` works in a project that has not installed `@abaplint/runtime`: the transpiled code then uses the
  copy that comes with stryker-abap. Before, `prepare`, `run` and `coverage` stopped with `Cannot find module`.
- 96e95a5: A relative `abap.openAbap.dir` is resolved against the project. Before, the classes in it were not found.
- Updated dependencies [c2fa65b]
  - @abap/stryker-engine@0.2.1
  - @abap/stryker-abap-lib@0.2.1

## 0.2.0

### Patch Changes

- @abap/stryker-abap-lib@0.2.0
  - @abap/stryker-engine@0.2.0

## 0.1.2

### Patch Changes

- Read the issues in the output of the transpiler without excessive backtracking on long lines (CodeQL `js/polynomial-redos`).
- Updated dependencies
  - @abap/stryker-abap-lib@0.1.2
  - @abap/stryker-engine@0.1.2

## 0.1.1

### Patch Changes

- Updated dependencies
  - @abap/stryker-abap-lib@0.1.1
  - @abap/stryker-engine@0.1.1

## 0.1.0

### Minor Changes

- First release of stryker-abap: ABAP mutation testing with StrykerJS. ABAP mutants are built into the code as switch
  points, the ABAP Unit tests run as JavaScript via the abaplint transpiler, and Stryker runs the mutation test. 46
  mutator groups with 249 operators, custom rules and mutator plugins, `Stryker disable` comments, ABAP reports (HTML,
  JSON, console, dashboard), build cache, incremental runs, runs over changed code only (`run --since`), ABAP line coverage, and the commands `run`, `prepare`,
  `list-mutators`, `explain`, `survivors`, `coverage` and `install-skill` with the skill `abap-survivor-analysis`.

### Patch Changes

- Updated dependencies
  - @abap/stryker-abap-lib@0.1.0
  - @abap/stryker-engine@0.1.0
