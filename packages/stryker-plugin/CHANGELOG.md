# @abap/stryker-plugin

## 0.2.1

### Patch Changes

- 77fedc3: With `incremental`, a report that does not match `mapping.json` no longer ends Stryker with an unhandled rejection
  before it has written its incremental file.
- Updated dependencies [c2fa65b]
  - @abap/stryker-engine@0.2.1

## 0.2.0

### Patch Changes

- @abap/stryker-engine@0.2.0

## 0.1.2

### Patch Changes

- `abap-clear-text`: trim source lines without excessive backtracking on long runs of spaces (CodeQL `js/polynomial-redos`).
- Updated dependencies
  - @abap/stryker-engine@0.1.2

## 0.1.1

### Patch Changes

- Updated dependencies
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
  - @abap/stryker-engine@0.1.0
