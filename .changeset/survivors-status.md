---
'@abap/stryker-cli': patch
---

`stryker-abap survivors --status` ignores upper and lower case and rejects unknown statuses. Before, `--status survived`
listed nothing and ended with exit code 0.
