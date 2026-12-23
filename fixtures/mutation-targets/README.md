# Fixture ZCL_MUTATION_TARGETS

| Folder | Content | On SAP | On Node (transpiler) |
|---|---|---|---|
| `src/` | `ZCL_MUTATION_TARGETS` and its local test classes, one method per mutator (see `docs/reference/mutator_mapping.md`) | import with abapGit | input |
| `ddic-stubs/` | Minimal abapGit definitions of SCARR, SPFLI, SFLIGHT and their data elements | **do not import**: the flight model exists in every SAP system | input, otherwise the class does not transpile |

The stubs only declare the fields the fixture uses, with the types of the SAP flight model
(e.g. `S_PRICE` = CURR 15,2). Keep them aligned with SAP when the fixture uses more fields.
Status of every method on the transpiler: `docs/compatibility-matrix.md`.
