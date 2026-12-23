---
name: abap-mutator-authoring
description: Step-by-step workflow for adding or changing an ABAP mutator in stryker-abap (packages/engine/src/mutators) - choosing group and operator names, finding the abaplint node, writing the golden test, extending the fixture ZCL_MUTATION_TARGETS and keeping docs/reference/mutator_mapping.md in sync. Use it whenever someone wants a new mutation (e.g. "mutate IS BOUND", "add a mutator for COLLECT"), changes what an existing mutator produces, adds operators to a group, or asks why a mutator does or does not fire on some ABAP code, even if the word "mutator" is not used.
metadata:
  internal: true
---

# Authoring an ABAP mutator

A mutator turns one piece of ABAP into one or more mutated variants. The engine reads the original
source with `@abaplint/core`, the mutator yields `AbapMutation`s, and later stages build them into
switch points (see `docs/adr/ADR-001-bridge.md`). Positions must refer to the **original** source,
because reports show them to ABAP developers.

## 0. Built-in or project-specific?

A mutation that only makes sense for one project (its logger, its currency, its framework calls) does not
belong in the engine: users write it as a declarative rule (`abap.customRules`) or a mutator plugin
(`abap.mutatorPlugins`), see `docs/reference/custom-rules.md` and `fixtures/custom-rules`. If a rule cannot
express it, extend the rule interpreter (`packages/engine/src/rules/custom-rules.ts`) rather than adding a
built-in. Disable comments, the include/exclude filter and deduplication work for every mutator alike
(`find-mutations.ts`); a mutator never checks them itself.

## 1. Pick group and operator

- Reuse a Stryker group name when an ABAP counterpart exists (`EqualityOperator`,
  `ArithmeticOperator`, …); users configure and compare by these names. Otherwise use an
  `Abap…` group (`stryker-abap list-mutators` shows the existing ones).
- Operator names are PascalCase and describe the change (`LessThanBoundary`, `IsInitialNegation`).
  Users can exclude `Group.Operator`, so a name must stay stable once released.
- Check `docs/reference/mutator_mapping.md`: every mutation has a row number, a fixture method and a
  test class there. A new kind of mutation needs a new row, and the `Operator` column names the
  `Group.Operator` that produces the row's mutation.
- What is mutated at all (code units only, no declarations or tests; Open SQL only by `AbapSql*`) and the replacement
  conventions (`abap_true = abap_true` for "true", `LOOP … WHERE`) are in `docs/reference/mutation-rules.md`.

## 2. Find the abaplint node

Mutate the smallest node that carries the change, and report its exact token range:

```ts
import { Expressions, Statements } from '@abaplint/core';
import { AbapProject, rangeOf } from '@abap/stryker-engine';

const project = AbapProject.fromFiles([{ path: 'zcl_x.clas.abap', content: src }]);
for (const s of project.statements()) {
  if (s.node.get() instanceof Statements.Move) {
    const op = s.node.findFirstExpression(Expressions.ArithOperator);
    // rangeOf(op) is 1-based, end exclusive
  }
}
```

To find the right class names, parse a snippet and print `s.type` and the expression tree
(`node.getChildren()`); `abaplint.d.ts` in `@abaplint/core` lists all `Statements.*` and `Expressions.*`.

Set `scope: 'block'` when the mutation sits in a block header (`IF`, `ELSEIF`, `WHILE`, `LOOP … WHERE`,
`CASE`, `WHEN`, `DO`, `TRY`, `CATCH`): the schemata generator then duplicates the whole construct up
to its end keyword. Otherwise use `'statement'`.

## 3. Write the golden test first

Add the expectation for the fixture method(s) of the mapping rows to
`packages/engine/test/mutators/expected-table1.ts` (Stryker groups) or `expected-table2.ts` (ABAP groups), as
`Operator: original -> replacement` lines. `table1.test.ts`/`table2.test.ts` run only that group on that method
and compare the sets; a row the group cannot cover goes into `table2Deviations` with the reason. Write the expectation from `mutator_mapping.md` _before_ implementing: the mapping
table, not the implementation, defines what is correct. Then:

- add edge cases to `mutators.test.ts` (snippets are asserted to parse, so "nothing mutated" is real);
- update the whole-fixture snapshot with `npx vitest run -u packages/engine/test/mutators/fixture-snapshot.test.ts`
  and read the diff line by line;
- `validity.test.ts` applies every mutation and fails on new abaplint issues.

Also test what must **not** be mutated: declarations (`DATA`, `TYPES`, `CONSTANTS`, `METHODS`) are
not switchable and must yield nothing.

## 4. Implement

```ts
export const myMutator = defineAbapMutator({
  name: 'AbapSomething',
  origin: 'abap',
  description: 'One line for list-mutators',
  operators: ['SomethingNegation'],
  *mutate(node, ctx) {
    /* yield { operator, range, replacement, scope } */
  },
});
```

Put Stryker groups in `packages/engine/src/mutators/stryker/`, ABAP groups in `src/mutators/abap/` (one file per
theme: `predicates.ts`, `arithmetic.ts`, `control-flow.ts`, `internal-tables.ts`, `string-functions.ts`,
`open-sql.ts`, `side-effects.ts`). Shared helpers (`mutableStatement`, `scopeOf`, `builtinCalls`, literal
parsing) are in `stryker/util.ts`; Stryker groups start `mutate` with `mutableStatement(node)`, which skips chained block headers
and Open SQL, and use `scopeOf(statement, ctx)`. ABAP groups start with `abapStatement(node, ctx)` (or
`abapSqlStatement` for `SELECT`) from `abap/util.ts`, which also returns an `emit(operator, range, replacement)`
with the right scope. Register the mutator in `packages/engine/src/mutators/builtin.ts`. Keep `mutate` pure and
deterministic: mutant IDs are derived from position, mutator and index, and Stryker's incremental mode depends on
them being stable between runs.

More helpers in `abap/util.ts`: `predicateOf` (`IS [NOT] …`), `membershipOf` (`[NOT] BETWEEN/IN`),
`compareNegation`, `integerSource`, `declaresInline`, `withoutPeriod`, `keywordCaseOf`; `relationalReplacements`
(in `equality-operator.ts`) is the relational operator table, also used for SQL. `ctx.enclosing(statement)` lists
the structures around a statement, innermost first: use it for "only inside a loop" (`EXIT`), "last CATCH of the
TRY" or "another WHEN in this CASE". Removing a statement that declares something inline (`DATA(x)`,
`FIELD-SYMBOL(<fs>)`) breaks later uses: check `declaresInline` first.

**Overlap with another group:** if a mutation is exactly what another group already yields (same range, same
replacement), emit the _same_ text. `findMutations` keeps one mutant and gives it to the group that comes first in
the registry (Stryker before ABAP before custom); the other group takes over when the first one is excluded. A
different text for the same behaviour (`NOT ( a > b )` next to `a <= b`) would count one fault twice.

## 5. Fixture, mapping, verification

- New mutation kind → add a method to the fixture and a test method of the same name; follow the
  `abap-fixture-maintenance` skill.
- Update the row(s) in `docs/reference/mutator_mapping.md`.
- Check the method in `docs/compatibility-matrix.md`: if its test is red on the transpiler, the
  mutant cannot be killed there; mention it instead of hiding it.
- Run `npm test` and `npx stryker run` (dogfooding, engine score ≥ 70 %).
- Read the snapshot diff of `fixture-mutations.txt`: a new group should only add lines. A removed line means it
  took a mutant away from another group.
- `npm run test:e2e` runs Stryker on the fixture; its table 2 check wants every mutation of `expected-table2.ts`
  killed by the test of its method. A new survivor is either a gap in the fixture tests (document it in
  `docs/compatibility-matrix.md`) or a mutation the transpiler runs differently than SAP.

Mutators that are known to be equivalent or can loop forever (`WHILE` → `true`) stay disabled by
default. Whether a mutator is on by default is a product decision: ask instead of
guessing.
