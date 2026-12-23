# Why mutants survive, per mutator group

The mutator is `Group.Operator` in the report (`npx stryker-abap list-mutators` shows all of them).
Per group: what the mutant changes, the usual reason it survives, and the usual fix.

## Comparisons and conditions

- **EqualityOperator** (`<` ↔ `<=`, `>` ↔ `>=`, negations), **AbapSqlWhere** comparisons: boundary
  mutants survive when no test uses the boundary value. Fix: a test with the two operands equal
  (`a = b`) and an assertion on the outcome. Equivalent when both branches give the same result at
  the boundary (`max`, `min`, clamping) → Stryker comment, or simplify.
- **ConditionalExpression** (`IF`/`ELSEIF`/`CHECK`/`WHEN`/`LOOP … WHERE` → true / false): a branch is
  never observably different. Fix: one test per branch, asserting a value only that branch produces.
  `…ToTrue` surviving: no test takes the other branch. `…ToFalse` surviving: no test asserts the
  effect of this branch.
- **LogicalOperator** (`AND` ↔ `OR`), **AbapEquiv**: tests use inputs where both operands are true or
  both false. Fix: one operand true and the other false.
- **AbapInitialCheck**, **AbapReferenceCheck**, **AbapSuppliedCheck**, **AbapInterval**,
  **AbapStringCompare**, **AbapPattern**, **AbapBoolFunction**: the check is only ever true (or only
  false) in tests. Fix: a test for the other case (initial value, unbound reference, parameter not
  passed, value outside the range, string that does / does not match).
- **AbapSubrc** (`sy-subrc = 0` ↔ `<> 0`, check removed): tests never reach the failure case of the
  statement before (READ TABLE without a match, SELECT without rows). Fix: a test with data that makes
  it fail, asserting the error handling.

## Removed code

- **BlockStatement** (body emptied): `MethodBodyRemoval` surviving means no test asserts anything the
  method does; often a test only calls it. Fix: assert the result or the state change. For IF/ELSE,
  LOOP, CATCH bodies: assert an effect of that body. A method whose only effect is a side effect that
  tests cannot see (COMMIT WORK, a message, a log) → test double, or Stryker comment.
- **AbapItabModify** (APPEND / INSERT / MODIFY / DELETE removed, APPEND ↔ INSERT … INDEX 1,
  COLLECT → APPEND): the test checks the line count but not the lines, or not their order. Fix: assert
  the table content (`cl_abap_unit_assert=>assert_equals` on the whole table), with at least two lines
  for order mutants and a duplicate key for COLLECT.
- **AbapFlowControl** (`EXIT` ↔ `CONTINUE`, CHECK / RETURN removed): tests do not have a line after the
  exit point or a value that the early return prevents. Fix: data with lines before and after the
  condition, asserting which lines were processed.
- **AbapException** (`RAISE EXCEPTION` removed, `CATCH cx_x` → `cx_root`): no test expects the
  exception. Fix: a test that triggers it and asserts it (`TRY … CATCH … ENDTRY` with
  `cl_abap_unit_assert=>fail( )` after the call). `CatchToCxRoot` is often equivalent when only that
  exception can occur → Stryker comment.
- **AbapCall** (a call that stands alone removed: method, function module, PERFORM, RAISE EVENT): the test does
  not check what the call does. Fix: assert its effect (changed attribute, table, exporting parameter). For a call
  to another object, inject a test double that records the call, and assert that it was called with the right
  values. For RAISE EVENT, register a handler in the test class and assert that it ran. Logging and the like →
  Stryker comment.
- **AbapClear** (CLEAR, REFRESH, FREE removed): the variable is still initial in the test, so clearing it changes
  nothing. Fix: a test in which it has an old value, e.g. two loop passes where only the first one fills it, or two
  calls on the same object. Equivalent when it is always initial there (first statement for a local variable) or
  always overwritten before it is read → remove the statement (code). FREE only to release memory → Stryker comment.
- **AbapAssignment** (`a = b`, MOVE, MOVE-CORRESPONDING removed): the target is never asserted, or it already has
  that value in the test (often both are initial). Fix: a source value that differs from the old value of the
  target, asserting the target; for MOVE-CORRESPONDING the whole structure. Never read afterwards → remove it (code).
- **AbapSqlWrite** (INSERT, UPDATE, MODIFY, DELETE on the database removed): the test does not read the table
  afterwards. Fix: `cl_osql_test_environment` with test data, call the method, SELECT the rows and assert them; for
  DELETE and UPDATE also a row that must stay as it is.
- **AbapCaseSwitch** (a WHEN of CASE or SWITCH, WHEN OTHERS or the ELSE value removed): no test uses the value of
  this branch, or the result is the same without it: without its WHEN, a value takes WHEN OTHERS / ELSE; without
  ELSE, the result is initial. Fix: one test per WHEN value and one with an unknown value, each asserting a result
  that no other branch gives. The same result as OTHERS / ELSE is intended → the branch is redundant (code).
- **AbapSideEffect** (COMMIT / ROLLBACK removed, MESSAGE type E → W / I): not observable in a unit
  test without a seam. Usually → Stryker comment with the reason, or move the side effect behind an
  interface that a test double records.
- **AbapAuthority** (AUTHORITY-CHECK removed): only killable with `abap.authorityCheck: true` and
  a test that runs without the authorization and asserts the refusal.
- **AbapForAllEntries** (empty check removed): a test with an empty driver table, asserting that no
  rows come back (without the check, SELECT … FOR ALL ENTRIES returns all rows).

## Values

- **AbapNumericLiteral** (`0 → 1`, `n → n ± 1`), **StringLiteral**, **BooleanLiteral**: the literal's
  value never reaches an assertion. Fix: assert the value that depends on it. Equivalent for values
  that only matter on a real system (buffer sizes, timeouts) → Stryker comment.
- **ArithmeticOperator**, **AssignmentOperator**, **AbapIntegerArithmetic**, **AbapRounding**,
  **UnaryOperator**: test data where both operations give the same result (`0 + 0`, `x * 1`, `2 + 2`
  vs `2 * 2`, values that are already whole numbers for rounding). Fix: inputs where they differ.
- **ArrayDeclaration**, **ObjectLiteral**, **AbapConstructor**, **AbapTableExpression**: the constructed
  value or the default is never compared. Fix: assert the whole structure or table; for
  `OPTIONAL` / `DEFAULT` a test where the line does not exist.

## Tables, strings, SQL

- `lines( itab )` → `0` (`AbapItabRead.LinesToZero`), `strlen( text )` → `0` (`AbapStringFunction.StrlenToZero`): the
  test only uses an empty table or text, or no assertion depends on the length. Fix: a filled table or text, asserting
  a result that depends on the number; in a comparison (`lines( itab ) > 5`) one test on each side of the limit.
- **AbapItabRead**, **AbapItabSort**, **MethodExpression** (`SortRemoval`, `ReverseRemoval`, …),
  **AbapLoopBoundary**: test tables with one line, or already in the right order. Fix: at least three
  lines in an order that the statement changes, asserting the first and last line.
- **AbapStringFunction**, **Regex**: test strings that the function leaves unchanged (no blanks for
  `condense`, lower case already for `to_lower`, a regex that matches either way). Fix: an input that
  the mutated version handles differently.
- **AbapSqlResult**, **AbapSqlAggregate**, **AbapSqlJoin**: the test double data is too uniform (one
  row, no unmatched join partner, equal values for MIN / MAX). Fix: test data with several rows, a row
  without partner, distinct values; assert the selected rows.
