# Fixture for removed statements, Open SQL conditions and chained statements

`ZCL_STATEMENT_TARGETS` has one method per row of table 3 in
[`mutator_mapping.md`](../../docs/reference/mutator_mapping.md) that runs on the transpiler, and one test method of the
same name. `packages/cli/e2e/statement-targets.e2e.test.ts` runs Stryker on it and expects that each mutation of table 3
is killed by the test of its method.

`zcl_mutation_targets` (tables 1 and 2) is in [`../mutation-targets`](../mutation-targets/README.md); its DDIC stubs
are used here too.
