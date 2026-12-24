---
layout: home

hero:
  name: stryker-abap
  text: Mutation testing for ABAP
  tagline: Find out what your ABAP Unit tests miss – without an SAP system, on Node.js, with StrykerJS as the host.
  actions:
    - theme: brand
      text: Quickstart
      link: /quickstart
    - theme: alt
      text: Mutators
      link: /reference/mutators
    - theme: alt
      text: Quality reports
      link: /quality-reports
    - theme: alt
      text: GitHub
      link: https://github.com/tobiashofmann/stryker-abap

features:
  - title: Mutants as switch points
    details: The mutants are built into the ABAP code as switch points. One build serves all mutants; Stryker switches them at run time.
  - title: ABAP Unit on Node.js
    details: The abaplint transpiler turns code and tests into JavaScript, open-abap provides the standard classes. No SAP system and no licence needed.
  - title: A report that says what to do
    details: The HTML report starts with the places where a test is missing or checks too little, each with a next step. Below is the ABAP code with all mutants. JSON, clear text, dashboard and LCOV come on top.
    link: /report
    linkText: Reading the report
  - title: Custom rules and skills
    details: Own mutators are declarative rules or JavaScript modules, disable comments switch off single places. A skill for coding assistants assesses the surviving mutants.
---

## What it does

stryker-abap checks whether the ABAP Unit tests of a project notice faults in the code. It builds small changes
(mutants) into the code, e.g. `>` → `>=`, and runs the tests against each change. If the tests stay green, the mutant
has _survived_: a test is missing there, or the place does not matter for the result.

```js
// stryker.config.mjs
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({ abap: { sourceDirs: ['src'] } });
```

```sh
npx stryker-abap run
```

The report is then in `reports/mutation/mutation.html`. It starts with the places to check:

[![The top of the report: 2 places to check, one where tests check too little and one that no test runs](./images/report/places-to-check.png)](/report)

How to work with it: [Reading the report](/report).

## Packages

| Package                  | Content                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| `@abap/stryker-engine`   | Parser (abapGit folders, abaplint), mutators and registry, custom rules and plugins                      |
| `@abap/stryker-abap-lib` | ABAP class `ZCL_STRYKER_ABAP` (switch points) in abapGit format                                          |
| `@abap/stryker-cli`      | Command `stryker-abap` (`run`, `prepare`, `list-mutators`, `explain`, `survivors`, `coverage`)           |
| `@abap/stryker-config`   | `defineAbapConfig()` for `stryker.config.mjs`                                                            |
| `@abap/stryker-pipeline` | Schemata, downport, transpiling, postprocessor, `mapping.json`                                           |
| `@abap/stryker-plugin`   | StrykerJS plugins: ignore plugin, test runner `abap-unit`, reporters `abap-html`, `abap-json` and others |
| `stryker-abap`           | Starts the command of `@abap/stryker-cli`, for `npx stryker-abap` without an installation                |

How the project itself is tested – code coverage, test results, dependencies and licences – is shown in the
[quality reports](/quality-reports).

## Credits and licence

stryker-abap is a community project, not affiliated with or endorsed by the Stryker Mutator team. It builds on
[StrykerJS](https://stryker-mutator.io/) and
[mutation-testing-elements](https://github.com/stryker-mutator/mutation-testing-elements), on
[abaplint](https://github.com/abaplint/abaplint), the [abaplint transpiler](https://github.com/abaplint/transpiler),
[open-abap](https://github.com/open-abap/open-abap) and [weapon-regex](https://github.com/stryker-mutator/weapon-regex).
Licence: [Apache License 2.0](https://github.com/tobiashofmann/stryker-abap/blob/main/LICENSE).
