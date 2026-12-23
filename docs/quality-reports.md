# Quality reports

These reports show the quality of stryker-abap itself, that is of the TypeScript code of the packages
`@abap/stryker-*`, not of ABAP classes. The workflow
[`pages.yml`](https://github.com/tobiashofmann/stryker-abap/blob/main/.github/workflows/pages.yml) builds them on every
push to `main` and publishes them together with this site. They do not exist in local development
(`npm run docs:dev`); there, `npm run reports` writes them to `site-reports/`.

| Report                                                                              | Content                                                                                                 | Built by                   |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------- |
| <a href="/stryker-abap/reports/coverage/" target="_self">Code coverage</a>          | Line, branch and function coverage of the unit tests (Vitest, V8) over `packages/*/src`                 | `npm run reports:tests`    |
| <a href="/stryker-abap/reports/allure/" target="_self">Allure report</a>            | Results of the unit and end-to-end tests per package and file, duration, failures, trend over deployments | `npm run reports:allure` |
| <a href="/stryker-abap/reports/sbom-prod.html" target="_self">SBOM (runtime)</a>    | Dependencies and licences shipped with the packages (CycloneDX, without devDependencies)                | `npm run reports:sbom`     |
| <a href="/stryker-abap/reports/sbom-dev.html" target="_self">SBOM (development)</a> | As above, with all devDependencies (build, tests, documentation)                                        | `npm run reports:sbom`     |

The SBOMs are also available as CycloneDX JSON:
<a href="/stryker-abap/reports/sbom.prod.json" target="_self">sbom.prod.json</a>,
<a href="/stryker-abap/reports/sbom.dev.json" target="_self">sbom.dev.json</a>.

## What the reports check

- **Code coverage**: which lines of the packages the unit tests (`npm test`) execute. The end-to-end tests run against
  the build in `dist/` and are not counted here.
- **Allure**: every test with its result and duration. The trend charts build on the history of the last published
  report; the workflow downloads it from the site before generating.
- **SBOM**: licences outside the OSI list and strong copyleft (GPL, AGPL) show up as a red banner at the top of the
  report, with the affected packages.
