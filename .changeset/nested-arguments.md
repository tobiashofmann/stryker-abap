---
'@abap/stryker-engine': patch
---

Mutants that replace a function call with its argument keep nested calls: `condense( substring( val = x off = 1 ) )`
becomes `substring( val = x off = 1 )`, not `x`. This also applies to `reverse` and `abs`.
