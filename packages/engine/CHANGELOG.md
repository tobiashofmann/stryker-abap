# @abap/stryker-engine

## 0.2.1

### Patch Changes

- c2fa65b: Mutants that replace a function call with its argument keep nested calls: `condense( substring( val = x off = 1 ) )`
  becomes `substring( val = x off = 1 )`, not `x`. This also applies to `reverse` and `abs`.

## 0.2.0

No changes in this release.

## 0.1.2

No changes in this release.

## 0.1.1

No changes in this release.

## 0.1.0

### Minor Changes

- First release of stryker-abap: ABAP mutation testing with StrykerJS. ABAP mutants are built into the code as switch
  points, the ABAP Unit tests run as JavaScript via the abaplint transpiler, and Stryker runs the mutation test. 46
  mutator groups with 249 operators, custom rules and mutator plugins, `Stryker disable` comments, ABAP reports (HTML,
  JSON, console, dashboard), build cache, incremental runs, runs over changed code only (`run --since`), ABAP line coverage, and the commands `run`, `prepare`,
  `list-mutators`, `explain`, `survivors`, `coverage` and `install-skill` with the skill `abap-survivor-analysis`.
