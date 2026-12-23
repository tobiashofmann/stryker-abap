# stryker-abap

**Do your ABAP Unit tests notice when the code is wrong?** stryker-abap finds out. It changes your code in small ways,
for example `<` to `<=`, and runs your tests against every change. If all tests stay green, a test is missing there or
checks too little.

It works on the files in your abapGit repository and runs on your computer or in CI, **without an SAP system**.

![Report: 2 places to check, one where tests check too little and one that no test runs](docs/images/report/places-to-check.png)

## Usage

You need [Node.js](https://nodejs.org/) 24 or later and an abapGit repository with ABAP Unit tests:

```text
my-abap-project/
├── .abapgit.xml
├── src/
│   ├── zcl_order.clas.abap
│   └── zcl_order.clas.testclasses.abap
└── stryker.config.mjs      ← new, see step 2
```

> [!NOTE]
> The packages are not on npm yet. Until the first release, build them from a clone and install the files instead of
> step 1: [Quickstart, "Install"](docs/quickstart.md#1-install).

**1. Install** in the root folder of the repository:

```sh
npm init -y
npm i -D -E @abap/stryker-cli @abap/stryker-config
```

**2. Configure:** create `stryker.config.mjs` next to `src/`. `sourceDirs` names the folders with your ABAP code:

```js
// stryker.config.mjs
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({ abap: { sourceDirs: ['src'] } });
```

**3. Run:**

```sh
npx stryker-abap run
```

**4. Open the report** `reports/mutation/mutation.html`. It starts with the places where you should do something.

Your ABAP files are not changed. Add the generated folders to `.gitignore`:

```text
node_modules/
reports/
.stryker-abap/
.stryker-tmp/
```

## What you get

This method has two green tests, for the ages 5 and 40:

```abap
METHOD age_group.
  rv = COND #( WHEN iv_age < 18 THEN `minor` ELSE `adult` ).
ENDMETHOD.
```

stryker-abap still finds a gap:

```diff
[Survived] EqualityOperator.LessThanBoundary in ZCL_STMT_COND=>AGE_GROUP
-       rv = COND #( WHEN iv_age < 18 THEN `minor` ELSE `adult` ).
+       rv = COND #( WHEN iv_age <= 18 THEN `minor` ELSE `adult` ).
```

No test fails, because none checks the boundary. With 17 and 18 instead of 5 and 40, the tests notice the change. How to
work through such places: [Reading the report](docs/report.md).

## Common tasks

| I want to …                                   | How                                                                                                                     |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| test only what changed on my branch           | `npx stryker-abap run --since main` ([details](docs/reference/performance.md#test-only-what-changed))                   |
| list the gaps on the console                  | `npx stryker-abap survivors`                                                                                            |
| test only some classes                        | `mutate: ['src/**/zcl_order.clas.abap']` in the config, next to `abap`                                                  |
| use Z objects or DDIC types of other packages | `dependencyDirs: ['deps']` in `abap`, a folder with these objects in abapGit format                                     |
| accept a change that does not matter          | `" Stryker disable next-line EqualityOperator: reason` before the statement ([details](docs/reference/custom-rules.md)) |
| run it in GitHub Actions                      | [Quickstart, "Add it to CI"](docs/quickstart.md#6-add-it-to-ci)                                                         |
| have a coding assistant assess the gaps       | `npx stryker-abap install-skill` ([details](docs/reference/ai-skills.md))                                               |

**The tests fail before any change is made?** They run as JavaScript on Node.js, where some code behaves differently than
on an SAP system or needs objects that are not in the repository. See [known issues](docs/known-issues.md).

## Documentation

- [Quickstart](docs/quickstart.md) ([auf Deutsch](docs/de/quickstart.md)) and
  [Reading the report](docs/report.md) ([auf Deutsch](docs/de/report.md))
- [All options](docs/reference/configuration.md) and [all mutators](docs/reference/mutators.md)
- [How it works](docs/adr/ADR-001-bridge.md), for the curious
- [Contributing](CONTRIBUTING.md): packages, build and tests of stryker-abap itself. Security issues:
  [`SECURITY.md`](SECURITY.md)

## Credits and license

stryker-abap is a community project, not affiliated with or endorsed by the Stryker Mutator team. It builds on
[StrykerJS](https://stryker-mutator.io/) and its report UI
[mutation-testing-elements](https://github.com/stryker-mutator/mutation-testing-elements), on
[abaplint](https://github.com/abaplint/abaplint), the [abaplint transpiler](https://github.com/abaplint/transpiler)
and [open-abap](https://github.com/open-abap/open-abap), and on
[weapon-regex](https://github.com/stryker-mutator/weapon-regex) for regular expressions.

Licensed under the [Apache License 2.0](LICENSE), see also [`NOTICE`](NOTICE).
