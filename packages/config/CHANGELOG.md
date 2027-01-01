# @abap/stryker-config

## 0.2.1

### Patch Changes

- 6f41831: A config without `defineAbapConfig` that sets `testRunner` and `abap.workDir` itself gets the defaults and is checked
  like any other.
- Updated dependencies [13701ea]
- Updated dependencies [f9aa8e4]
- Updated dependencies [77fedc3]
- Updated dependencies [c2fa65b]
- Updated dependencies [47e1c0a]
- Updated dependencies [96e95a5]
  - @abap/stryker-pipeline@0.2.1
  - @abap/stryker-plugin@0.2.1
  - @abap/stryker-engine@0.2.1

## 0.2.0

### Patch Changes

- @abap/stryker-engine@0.2.0
  - @abap/stryker-pipeline@0.2.0
  - @abap/stryker-plugin@0.2.0

## 0.1.2

### Patch Changes

- Updated dependencies
  - @abap/stryker-pipeline@0.1.2
  - @abap/stryker-plugin@0.1.2
  - @abap/stryker-engine@0.1.2

## 0.1.1

### Patch Changes

- Updated dependencies
  - @abap/stryker-engine@0.1.1
  - @abap/stryker-pipeline@0.1.1
  - @abap/stryker-plugin@0.1.1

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
  - @abap/stryker-pipeline@0.1.0
  - @abap/stryker-plugin@0.1.0
