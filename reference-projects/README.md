# Reference projects

Real ABAP projects on which stryker-abap is validated: `projects.json` names them, `run.mjs` runs them. The fixtures
show that every mutator works; these projects show that stryker-abap copes with code nobody wrote for it.

Their code is not part of this repository. It is cloned at a pinned commit into `~/.cache/stryker-abap/reference-projects`
(`STRYKER_ABAP_REFERENCE_DIR` for another folder), together with the open-abap libraries they need.

```sh
npm run build
npm run test:reference                       # all projects, about 4 minutes
npm run test:reference -- abapGit            # only this one
npm run test:reference -- --prepare          # only build all mutants, without running them
```

Each project folder then contains `stryker-abap.log` and the report `reports/mutation/mutation.html`. The workflow
`weekly.yml` does both every week: `--prepare` for the whole projects, then the run.

## Status on Node.js

Measured on an Apple M4 (10 cores). "Mutants" is what `--prepare` builds for the whole project. The score
belongs to the part in "Mutated in the run" and says something about the tests that run on Node.js, not about the quality
of a project: tests that need an SAP system count as missing.

| Project                                                                          | Tests | Mutants | `prepare` | Mutated in the run       | Score  | Duration |
| -------------------------------------------------------------------------------- | ----- | ------- | --------- | ------------------------ | ------ | -------- |
| [abap-string-interpreter](https://github.com/MagPasulke/abap-string-interpreter) | 102   | 652     | 3 s       | everything               | 35.7 % | 8 s      |
| [abap-openapi](https://github.com/abap-openapi/abap-openapi)                     | 27    | 2,957   | 4 s       | everything               | 14.7 % | 11 s     |
| [abap-file-formats-tools](https://github.com/SAP/abap-file-formats-tools)        | 191   | 5,049   | 6 s       | 4 classes, 1,546 mutants | 80.3 % | 68 s     |
| [abap2xlsx](https://github.com/abap2xlsx/abap2xlsx)                              | 152   | 17,180  | 19 s      | 3 classes, 1,381 mutants | 55.2 % | 16 s     |
| [abapGit](https://github.com/abapGit/abapGit)                                    | 1,072 | 52,524  | 43 s      | 5 classes, 4,569 mutants | 65.4 % | 95 s     |

- **abap2xlsx:** two of its 154 tests are red on Node.js without mutants too (`date_to_excel_string6`,
  `excel_string_to_time5` of `ZCL_EXCEL_COMMON`) and are left out with `abap.skipTests`.
- **abapGit:** 58 of the 734 detected mutants of `ZCL_ABAPGIT_DIFF3` are detected only because a page test reaches code with a
  type the transpiler does not know (`Error: Void type: TLOCK`), not by an assertion. On an SAP system they might survive;
  without them the score of the run is 64.2 %. The three allowed runtime errors are a mutant that recurses until the
  process ends and two that make a class constructor fail while the class is loaded; they do not count for the score.
- Tests that the projects skip on Node.js themselves (`abap_transpile.json`) and, for abapGit, those with
  `RISK LEVEL CRITICAL` do not run here either.

## Fields in `projects.json`

| Field                                                | Meaning                                                                                 |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `url`, `commit`                                      | Repository and pinned commit                                                            |
| `libs`                                               | Names from the `libs` list, used as `dependencyDirs`; open-abap-core is always included |
| `abap`                                               | The `abap` options of the project's `stryker.config.mjs`, which `run.mjs` writes        |
| `mutate`, `run`                                      | Globs for `--prepare` and, if the whole project would take too long, for the run        |
| `expect.tests`                                       | Exact number of tests: a lost test must be noticed                                      |
| `expect.minMutants`, `minMutantsRun`                 | Least number of mutants for `--prepare` and for the run                                 |
| `expect.minScore`, `maxTimeouts`, `maxRuntimeErrors` | Bounds for the run; `maxRuntimeErrors` is 0 if missing                                  |

A class that is not mutated or is left out because of errors is always a problem.

To add or update a project, change its entry and run it once with `--prepare` and once without. Compare the number of tests
with the project's own test run before you put it into `expect`.
