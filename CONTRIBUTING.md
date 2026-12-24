# Contributing

How to build and test stryker-abap itself. To use it in an ABAP project, see the [README](README.md).

ABAP mutants are built into the code as switch points, the ABAP Unit tests run as JavaScript via the
[abaplint transpiler](https://github.com/abaplint/transpiler), and [StrykerJS](https://stryker-mutator.io/) stays the host
for sandboxing, coverage, concurrency and reports. Architecture: [`ADR-001`](docs/adr/ADR-001-bridge.md), build steps:
[`pipeline.md`](docs/reference/pipeline.md).

Conduct in issues and pull requests: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

## Packages

| Package                                           | Content                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`@abap/stryker-engine`](packages/engine)         | Parser (abapGit folders, abaplint), mutators and registry, custom rules and plugins                                                              |
| [`@abap/stryker-abap-lib`](packages/abap-lib)     | ABAP class `ZCL_STRYKER_ABAP` (switch points) in abapGit format                                                                                  |
| [`@abap/stryker-cli`](packages/cli)               | Command `stryker-abap` (`run`, `prepare`, `list-mutators`, `explain`, `survivors`, `coverage`)                                                   |
| [`@abap/stryker-config`](packages/config)         | `defineAbapConfig()` for `stryker.config.mjs`                                                                                                    |
| [`@abap/stryker-pipeline`](packages/pipeline)     | Schemata, downport, transpile, postprocessor, `mapping.json`                                                                                     |
| [`@abap/stryker-plugin`](packages/stryker-plugin) | StrykerJS plugins: Ignore plugin `abap-markers`, TestRunner `abap-unit`, reporters `abap-html`, `abap-json`, `abap-clear-text`, `abap-dashboard` |
| [`stryker-abap`](packages/stryker-abap)           | Starts the command of `@abap/stryker-cli`, for `npx stryker-abap` without an installation                                                        |

## Development

Requires Node.js 24 or later.

```sh
npm ci
npm run build         # tsc -b
npm test              # Vitest, runs against the TypeScript sources; one test needs the build
npm run lint          # ESLint (type-aware, needs the build)
npm run ci            # format check, build, lint, test, as in CI
npm run test:e2e      # after the build: pipeline and stryker-abap run on the fixture
npm run test:mutation # Stryker on our own engine (target >= 70 %)
npm run test:reference # real ABAP projects, see reference-projects/README.md
node packages/cli/dist/bin.js list-mutators
npm run docs:generate # reference pages for options and mutators, after a change of either
npm run docs:dev      # documentation site (VitePress, docs/)
npm run reports       # quality reports in site-reports/: coverage, Allure, SBOM
```

The documentation site and the quality reports of stryker-abap itself (code coverage, Allure test report, SBOM with
licenses) are published to GitHub Pages by the workflow [`pages.yml`](.github/workflows/pages.yml) on every push to
`main`: [tobiashofmann.github.io/stryker-abap](https://tobiashofmann.github.io/stryker-abap/).

Project skills for Claude Code are in [`.claude/skills`](.claude/skills).

Releases are versioned with Changesets (`npm run changeset`) and published by hand from GitHub Actions:
[`docs/reference/release.md`](docs/reference/release.md).
