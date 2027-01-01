---
'@abap/stryker-pipeline': patch
---

A source folder can have the name of an object, e.g. `abap`. Before, the build failed with `ABAP_TYPEKIND not found`,
because the type group `ABAP` of open-abap was left out.
