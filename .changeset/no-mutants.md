---
'@abap/stryker-cli': patch
---

`stryker-abap run` fails when it finds no mutants in the project, e.g. because of a wrong `abap.sourceDirs`, and removes
the reports of the last run. Before, it ended with exit code 0. `run --since` still succeeds when the changes have no
mutants.
