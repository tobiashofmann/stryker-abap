---
'@abap/stryker-plugin': patch
---

With `incremental`, a report that does not match `mapping.json` no longer ends Stryker with an unhandled rejection
before it has written its incremental file.
