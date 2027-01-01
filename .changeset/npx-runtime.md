---
'@abap/stryker-pipeline': patch
---

`npx stryker-abap` works in a project that has not installed `@abaplint/runtime`: the transpiled code then uses the
copy that comes with stryker-abap. Before, `prepare`, `run` and `coverage` stopped with `Cannot find module`.
