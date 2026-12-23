---
name: abap-fixture-maintenance
description: Rules for keeping the ABAP fixture fixtures/mutation-targets (ZCL_MUTATION_TARGETS, its local test classes, DDIC stubs) consistent with docs/reference/mutator_mapping.md and docs/compatibility-matrix.md - one method per mutator, identically named test methods, unmutated behaviour only, deterministic tests. Use it whenever fixture ABAP code or its tests are added, renamed or changed, when a mapping row is added, or when a fixture test fails on the transpiler, even if the request only says "add a test case for mutator X".
metadata:
  internal: true
---

# Maintaining the mutation fixture

`fixtures/mutation-targets` is the shared ground truth: golden tests of the engine and end-to-end
runs read it, and `docs/reference/mutator_mapping.md` points into it. Drift between the three breaks
tests in places that are hard to trace back.

## Invariants

1. **One method per mutation** in `zcl_mutation_targets.clas.abap`; it shows the _unmutated_
   behaviour and nothing else, so the expected mutations of a method are exactly those of its
   mapping row(s).
2. **Test method with the same name** in the test class named in the mapping row
   (`ltc_operators`, `ltc_control_flow`, `ltc_strings`, `ltc_internal_tables`, `ltc_open_sql`,
   `ltc_side_effects`).
3. **The test must kill the intended mutant**: assert values on both sides of a boundary
   (`a < b` needs a case with `a = b`), and assert the effect, not only that no exception occurs.
4. **Deterministic**: no dependence on user, date, system data or execution order. SQL tests use
   the test double with the data set documented above `ltc_open_sql`.
5. Every mapping row (except n/a rows) names exactly one existing method.

## Adding a method

1. Add the row to `mutator_mapping.md` (next free number in the right table and category).
2. Add the method declaration in the matching section of the class definition and the
   implementation in the same section order.
3. Add the test method (declaration + implementation) to the test class.
4. Transpile and run the test (`abap-transpile-debug` skill). It must be green unmutated. Then apply
   the intended mutation by hand once and check that the test fails with an assertion.
5. Update `docs/compatibility-matrix.md` (status, whether the mutant can be killed).

## When a fixture test is red on the transpiler

Do not bend the fixture around transpiler or runtime gaps: it must stay valid for a real SAP system.
Document the gap in `docs/known-issues.md` and the compatibility matrix with cause and workaround. Changing the fixture to
avoid a gap is a decision for the user (collect it as an open question).

## DDIC

The fixture uses SCARR, SPFLI, SFLIGHT and their data elements. On Node they come from the abapGit
XML stubs in `fixtures/mutation-targets/ddic-stubs/`, kept outside `src/` because every SAP system
already has the flight model and an abapGit import must not touch it. Keep field types aligned with
the SAP flight model so code that runs on Node also runs on SAP.
