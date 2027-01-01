# @abap/stryker-cli

## 0.2.1

### Patch Changes

- fbc347a: `stryker-abap run` fails when it finds no mutants in the project, e.g. because of a wrong `abap.sourceDirs`, and removes
  the reports of the last run. Before, it ended with exit code 0. `run --since` still succeeds when the changes have no
  mutants.
- 6f41831: A config without `defineAbapConfig` that sets `testRunner` and `abap.workDir` itself gets the defaults and is checked
  like any other.
- 43492a7: `stryker-abap survivors --status` ignores upper and lower case and rejects unknown statuses. Before, `--status survived`
  listed nothing and ended with exit code 0.
- Updated dependencies [13701ea]
- Updated dependencies [f9aa8e4]
- Updated dependencies [77fedc3]
- Updated dependencies [c2fa65b]
- Updated dependencies [47e1c0a]
- Updated dependencies [6f41831]
- Updated dependencies [96e95a5]
  - @abap/stryker-pipeline@0.2.1
  - @abap/stryker-plugin@0.2.1
  - @abap/stryker-engine@0.2.1
  - @abap/stryker-config@0.2.1

## 0.2.0

### Minor Changes

- b6e0971: `stryker-abap` runs without a config file: the defaults apply, with the ABAP code in `src`. A `stryker.config.mjs` is
  only needed for other settings.

### Patch Changes

- @abap/stryker-config@0.2.0
  - @abap/stryker-engine@0.2.0
  - @abap/stryker-pipeline@0.2.0
  - @abap/stryker-plugin@0.2.0

## 0.1.2

### Patch Changes

- Updated dependencies
  - @abap/stryker-pipeline@0.1.2
  - @abap/stryker-plugin@0.1.2
  - @abap/stryker-config@0.1.2
  - @abap/stryker-engine@0.1.2

## 0.1.1

### Patch Changes

- No change in function: first release published by the GitHub workflow.
- Updated dependencies
  - @abap/stryker-config@0.1.1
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
  - @abap/stryker-config@0.1.0
  - @abap/stryker-engine@0.1.0
  - @abap/stryker-pipeline@0.1.0
  - @abap/stryker-plugin@0.1.0
