---
'@abap/stryker-cli': patch
'@abap/stryker-config': patch
---

A config without `defineAbapConfig` that sets `testRunner` and `abap.workDir` itself gets the defaults and is checked
like any other.
