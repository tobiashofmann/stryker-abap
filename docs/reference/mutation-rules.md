# Rules of the mutator engine

How `findMutations` (package `@abap/stryker-engine`) finds mutations. The groups and operator names are in the
column "Operator" of [`mutator_mapping.md`](mutator_mapping.md), the complete catalogue in
`stryker-abap list-mutators`. How the mutations get into the code as switch points is described in
[`pipeline.md`](pipeline.md).

## What gets mutated

- **Only production code in code units:** the bodies of methods, `FORM`s and function modules. The boundaries
  themselves (`METHOD`/`ENDMETHOD`, …) cannot be switched; "empty the body" is attached to them only.
- **Not mutated:**
  - declarations (`DATA`, `TYPES`, `CONSTANTS`, `STATICS`, `FIELD-SYMBOLS`, `RANGES`, `TABLES`, …) and definition
    parts of classes (e.g. `DEFAULT` values of parameters)
  - test code: `*.clas.testclasses.abap` completely (so also test doubles such as `ltd_mutation_targets`) and
    every class defined `FOR TESTING`
  - the switch-point class `ZCL_STRYKER_ABAP`
  - block headers in a chain (`IF: …`); all other chained statements are mutated, see below
  - methods with JavaScript of open-abap (`WRITE '@KERNEL …'`): only their whole body is switched, because the JavaScript is
    written line by line and a switch point would cut it apart
  - objects with a statement that is no valid ABAP in the version `abap.version` (default `v757`), e.g. `RETURN x.` from 7.58
    on; `prepare` warns with file and line
  - Open SQL statements (`SELECT`, `INSERT`/`UPDATE`/`MODIFY`/`DELETE` on the database, `OPEN CURSOR`, `WITH`) by
    all groups except `AbapSql*`
  - by `StringLiteral`: literals that name something instead of carrying data: all literals in `AUTHORITY-CHECK`,
    `CALL FUNCTION` and `CALL TRANSACTION`; in `MESSAGE` the message class, type and number
    (`ID 'ZMSG' TYPE 'E' NUMBER '001'`, `DISPLAY LIKE 'E'`), but not the text and `WITH` values; the ID in
    `SET`/`GET PARAMETER ID 'BUK'`, but not the value after `FIELD`; dynamic names in parentheses
    (`WITH KEY ('NAME') = 'x'`, `CREATE OBJECT o TYPE ('ZCL_X')`), but not the value `'x'`
- **Left out on purpose**, because no result would be possible:
  - event blocks of programs (`START-OF-SELECTION`, …): no ABAP Unit test can run them on Node (there is no `SUBMIT`), so
    every mutant would be `NoCoverage`
  - dialog modules (`MODULE … ENDMODULE`): the transpiler leaves them out

## Chained statements

`CLEAR: a, b.` is two statements that share the tokens before the colon. A mutation of one part (`b`) works as in a
single statement; removing a part takes its comma with it (`CLEAR: a.`), removing the only part takes the whole statement.
A mutation of the shared tokens would change all parts at once and is left out. The switch point always contains the
whole chain.

## Replacements

- **Conditions** are replaced by `abap_true = abap_true` ("true") or `abap_true = abap_false` ("false"); ABAP has no
  literal `true` for conditions.
- **`LOOP … WHERE`** requires a table component on the left: "true" removes the `WHERE` clause, "false" becomes
  `<first component> IS INITIAL AND <first component> IS NOT INITIAL`.
- **Case** of keywords is kept (`lt` → `le`, `add … to` → `subtract … from`).
- **Literals** keep their kind and escaping (`'it''s'`, `` `a``b` ``).
- **Ranges** always refer to the original source (line/column 1-based, end exclusive).
- **`scope: 'block'`** is given to mutations in block headers (`IF`, `ELSEIF`, `WHILE`, `LOOP`, `CASE`/`WHEN`,
  `DO`, `TRY`/`CATCH`, …) and to all "empty the body" mutations; the schemata generator then duplicates
  the whole block. The decision is made by statement type, not by whether abaplint provides a `Body`: empty blocks
  have none, `CASE` has `WHEN` structures instead of a body.
- **Equal mutants only once:** if two operators produce the same change (same file, same range, same replacement),
  only one remains. The winner is the group that comes first in the registry: Stryker groups before ABAP groups
  before custom rules, within each by name; within the same group the first in sorted order. Examples:
  `IfBodyRemoval` instead of `SortRemoval` for `IF x = 1. SORT lt. ENDIF.`, `EqualityOperator.EqualityNegation`
  instead of `AbapSubrc.SubrcEqualityNegation` for `IF sy-subrc = 0`. The filter runs before: whoever excludes
  `BlockStatement` gets `SortRemoval`; whoever excludes `EqualityOperator` gets `AbapSubrc`.

## ABAP-specific groups

The 33 groups `Abap…` (29 in table 2 of [`mutator_mapping.md`](mutator_mapping.md)) are in `packages/engine/src/mutators/abap/`. Their operators are
in tables 2 and 3 of [`mutator_mapping.md`](mutator_mapping.md). Settled where the table leaves it open:

- **Same text as a Stryker group:** where a row asks for exactly what a Stryker group already produces, the ABAP group
  produces the same text and one mutant of the Stryker group remains (see above): `AbapSubrc` (`= → <>`, check →
  true), `AbapReferenceCheck.*CheckRemoval`, `AbapBoolFunction` for a single comparison,
  `AbapLoopBoundary.WhereRemoval`, `AbapFlowControl.CheckRemoval`, `AbapCaseSwitch.CaseWhenOthersRemoval`,
  `AbapException.RaiseRemoval` as the only statement of an `IF`, `AbapItabRead.NotLineExistsNegation`,
  `AbapItabModify.DeleteAdjacentDuplicatesRemoval`, `AbapForAllEntries.EmptyCheckRemoval`,
  `AbapSideEffect.Commit/RollbackRemoval` as the only method body. At other places (`IF a = 1 AND sy-subrc = 0`) and
  with the Stryker group excluded, the ABAP group appears.
- **"Remove the check"** replaces the comparison with `abap_true = abap_true`, for `IS [NOT] BOUND`/`ASSIGNED` and
  `sy-subrc = 0`/`<> 0` (also `EQ`/`NE`) in both directions.
- **`xsdbool( c )`/`boolc( c )`:** a single comparison is negated as by its own group (`>` → `<=`, `CO` → `CN`,
  `IS INITIAL` → `IS NOT INITIAL`, remove `NOT`, `line_exists( )` → `NOT line_exists( )`), otherwise `c` becomes
  `NOT ( c )`.
- **`AbapPattern`** moves `*` only in a literal with exactly one wildcard at the start or end and without `#`.
- **`AbapRounding`:** `round( val = x … )` → `trunc( x )`; the rounding mode changes only with
  `mode = cl_abap_math=>…` (half_up ↔ half_down, half_even → half_up, up ↔ down, ceiling ↔ floor).
- **`AbapNumericLiteral`** changes every integer constant outside Open SQL: `0` → `1`, otherwise `n - 1` and `n + 1`,
  with sign (`-1` → `-2` / `0`). Offsets and lengths (`lv+2(3)`) do not count.
- **`AbapLoopBoundary`** appends ` - 1`/` + 1` to the source of `DO … TIMES`, `FROM` and `TO`. If the source itself
  is an integer, `AbapNumericLiteral` does that.
- **`AbapFlowControl`:** `EXIT` → `CONTINUE` only inside `LOOP`, `DO`, `WHILE`, `SELECT … ENDSELECT` (outside, `EXIT`
  leaves the method and `CONTINUE` would be a syntax error). `RETURN` as the last statement of the method is not
  removed (equivalent).
- **`AbapCaseSwitch`:** a `WHEN` branch of `CASE` is removed entirely only if there is another branch; the schemata
  generator then switches the whole `CASE`. In `SWITCH #( )` likewise only with at least two `WHEN`. Removing `ELSE`
  applies to `SWITCH` and `COND`; the result is the initial value.
- **`AbapException.CatchToCxRoot`** only on the last `CATCH` of a `TRY` (a later one would be unreachable) and only
  without `INTO` to a typed variable (`INTO DATA(…)` works).
- **`AbapItabModify`:** `APPEND x TO t` ↔ `INSERT x INTO t INDEX 1` and `COLLECT x INTO t` → `APPEND x TO t` only in
  this simple form; statements with an inline declaration (`ASSIGNING FIELD-SYMBOL(…)`) are not removed.
- **`AbapStringFunction.StrlenToZero`, `AbapItabRead.LinesToZero`:** `strlen( … )` and `lines( … )` become `0`, one
  mutant per call. Not when compared with the literal `0` (the condition would only become constant, which
  `ConditionalExpression` tests already) and not in `itab[ lines( itab ) ]` (`LastToFirstLine`). A survivor means that
  no test checks the length or the number of rows. Not in Open SQL.
- **`AbapTableExpression`:** `VALUE #( itab[ … ] OPTIONAL|DEFAULT d )` becomes `itab[ … ]`.
- **`AbapConstructor.ReduceSumToCount`:** `NEXT s = s + x` → `s + 1` (not for `x = 1`).
- **`AbapSqlWhere`** in `WHERE`, `HAVING` and the `ON` of a join, in `SELECT`, `UPDATE` and `DELETE`: `AND` ↔ `OR`, all comparison operators like
  `EqualityOperator` (same operator names), "remove condition" takes out each operand of an `AND` chain once.
- **`AbapSqlResult`:** `UP TO n ROWS` ±1 only for integer literals (`UP TO 0 ROWS` means "all");
  `SELECT SINGLE` → `SELECT … UP TO 1 ROWS. ENDSELECT.` only with `INTO` a structure or variable without an inline
  declaration.
- **`AbapSqlWrite`** removes `INSERT`, `UPDATE`, `MODIFY` and `DELETE` on the database. `sy-subrc` then keeps the value
  of the statement before.
- **`AbapCall`** removes calls that are a statement of their own (`obj->run( ).`, `CALL METHOD`, `CALL FUNCTION`,
  `PERFORM`, `RAISE EVENT`), but not `super->constructor( )`, which ABAP requires. A survivor means that no test notices
  whether the call happens.
- **`AbapClear`** removes `CLEAR`, `REFRESH` and `FREE`; **`AbapAssignment.AssignmentRemoval`** removes `x = y` where the
  target is a plain variable or field (not `x += y`, `x ?= y`, inline declarations); results on real code in
  [`performance.md`](performance.md#real-code).
- **`AbapSqlAggregate`** leaves out `COUNT(*)`; **`AbapSqlJoin`** treats `JOIN` without addition as `INNER JOIN`.
- **`AbapForAllEntries`** applies to `IF itab IS NOT INITIAL` when the body contains a
  `SELECT … FOR ALL ENTRIES IN @itab`.
- **`AbapSideEffect`:** `MESSAGE e…` and `MESSAGE … TYPE 'E'` → `W` and `I`; other message types stay.
- **Spelling:** new keywords follow the case of the original (`NOT` follows the first keyword of the statement,
  `lines( )` the table name).

## Off by default

| Operator | Reason |
|---|---|
| `BlockStatement.WhileBodyRemoval` | An empty `WHILE` body never changes the condition: endless loop until the timeout |
| `ConditionalExpression.WhileConditionToTrue` | An always true `WHILE` condition: endless loop until the timeout |
| `AbapItabRead.BinarySearchRemoval` | Equivalent: changes only the run time, not the result |
| `AbapSqlResult.SingleToUpToOneRows` | Equivalent: `SELECT … UP TO 1 ROWS … ENDSELECT` returns the same row as `SELECT SINGLE` |

Turn them on only explicitly: `abap.mutators.include: ['*', 'BlockStatement.WhileBodyRemoval']`. `*` or the group
name alone does not turn them on. `exclude` always wins over `include`.

A name in `include`/`exclude` that no group and no operator carries is an error, so that a typo does not
silently turn everything on. The Stryker groups without an ABAP counterpart (`ArrowFunction`, `CallExpression`,
`OptionalChaining`, `UpdateOperator`) stay allowed, so that an existing Stryker configuration keeps working.

## Disabling in code and custom mutators

`Stryker disable` comments in the ABAP code switch off single places; the mutants then appear in the report with
status `Ignored` and the reason. Custom mutators come as declarative rules (`abap.customRules`) or as JavaScript
modules (`abap.mutatorPlugins`); they obey the same rules as the built-in ones (above: what gets mutated, filter,
disable comments). Both are described in [`custom-rules.md`](custom-rules.md).

If a built-in and a custom group hit the same place with the same replacement, the mutation of the built-in group
remains (rank: Stryker before `Abap…` before custom).

## Checks

- **Expected mutations:** `packages/engine/test/mutators/table1.test.ts` checks for every applicable row 1–91 of table 1,
  `table2.test.ts` for every row 92–187 of table 2, that the group produces exactly the expected mutations in the
  fixture method (`expected-table1.ts`, `expected-table2.ts`). The end-to-end test
  (`packages/cli/e2e/stryker-run.e2e.test.ts`) checks that every mutation of table 2 is in the report and is killed by
  the test of its method; the exceptions are in [`../compatibility-matrix.md`](../compatibility-matrix.md).
  `packages/cli/e2e/statement-targets.e2e.test.ts` does the same for table 3.
- **Regression:** `fixture-mutations.txt` (snapshot of all mutations of the fixture, reviewed once).
- **Validity:** `validity.test.ts` applies every mutation and checks with abaplint (`parser_error`, `check_syntax`)
  that no new errors appear. abaplint occasionally accepts invalid ABAP (e.g. predicate functions as operands); the
  final check remains the validation when the switch points are built ([`pipeline.md`](pipeline.md)).

## Design decisions

Everything can be switched off via `Group.Operator`.

1. **Removing `SORT` and `DELETE ADJACENT DUPLICATES`** (`MethodExpression.SortRemoval`,
   `DeleteAdjacentDuplicatesRemoval`, rows 57/59) overlaps with `AbapItabModify` (row 152) and `AbapItabRead`
   (row 141, `SORT` before it). They stay in `MethodExpression`; `AbapItabModify` produces the same
   text and takes over only when `MethodExpression` is excluded.
2. **`'X'`/`' '` and `StringLiteral`:** `StringLiteral` leaves out `'X'` and `' '`, because `''` is the same as
   `' '` for a character field (equivalent to `BooleanLiteral`).
3. **Regex literals and `StringLiteral`:** patterns in `pcre =`/`regex =`/`FIND PCRE` are mutated only by `Regex`,
   not additionally emptied: an empty pattern mostly repeats
   `IfConditionToTrue` and would be unreliable on Node.
4. **Emptying `ELSE`, `WHEN OTHERS`, `CATCH`, `CLEANUP`:** Stryker empties every block; implemented are
   `ElseBodyRemoval`, `WhenOthersBodyRemoval`, `CatchBodyRemoval`, `CleanupBodyRemoval`, on by default.
5. **Literals that name something:** not mutated are those in `MESSAGE` (class, type, number),
   `CALL TRANSACTION` and `SET`/`GET PARAMETER ID`, and dynamic names in parentheses (see "What gets mutated").
6. **Equality operators in Open SQL** belong to `AbapSqlWhere` and are named there as in
   `EqualityOperator` (`AbapSqlWhere.EqualityNegation`). Whoever excludes `EqualityOperator` keeps them in SQL.
