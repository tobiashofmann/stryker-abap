---
name: abap-survivor-analysis
description: Analyses the ABAP mutants that survived a stryker-abap run (Survived and NoCoverage in reports/mutation/mutation.json) and writes a high-level report - per mutant the test, the file, whether it can be killed, and a short hint how - by a new or sharper ABAP Unit test, by changing the code, or, when the mutant is equivalent, by a "Stryker disable" comment. Use it whenever someone asks why mutants survived, how to raise the mutation score of an ABAP project, what to do about the survivors of a stryker-abap run, or wants a to-do list for a developer or coding assistant to kill mutants, even if they only say "look at the mutation report".
---

# Analysing surviving ABAP mutants

A surviving mutant is a change to the ABAP code that no unit test noticed. For each one, decide what
would make a test fail on it, and write that down so a developer or a coding assistant can act on it
without redoing the analysis. This skill **analyses and reports**; it does not change code or tests
unless the user asks for that afterwards.

## 1. Get the survivors

In the ABAP project (the folder with `stryker.config.*`, or with `src/` if there is no config file):

```sh
npx stryker-abap survivors --json > reports/mutation/survivors.json
```

This reads the ABAP JSON report of the last run (`abapJsonReporter.fileName`, default
`reports/mutation/mutation.json`) and lists every `Survived` and `NoCoverage` mutant with:
`id`, `status`, `mutator` (`Group.Operator`), `codeUnit` (e.g. `ZCL_ORDER=>TOTAL`), `file`, `line`,
`original` and `mutated` source lines, and `coveredBy` (the tests that ran the mutated code, with
their file and line). `-r <file>` reads another report, e.g. one downloaded from CI.

- No report: tell the user to run `npx stryker-abap run` first (the reporter `abap-json` is on by
  default). Do not start a run yourself unless asked; it can take minutes.
- Report older than the sources: the line numbers may be off. Say so, and check each mutant against
  the current source before judging it (the `original` lines must still be there).
- Run with `--since <ref>`: the report contains only the changed methods and the objects whose tests changed. It does
  not say so itself; a much smaller `totals.mutants` than usual is a sign. Name the scope in your report and do not
  present its numbers as the state of the whole project.
- Many survivors: group those with the same root cause (same method, same missing assertion) and
  analyse the group once. Mutants in one statement often share a cause.

## 2. Judge each survivor

Read the mutated statement in its method (the whole method, from `file` around `line`) and every
test in `coveredBy` (test class and method at the given place). Then ask: **is there an input for
which the original and the mutant behave differently in a way a caller can observe?**

- **Yes, and a covering test could see it** → _killable by test_. Typical causes: the test does not
  assert the value the mutant changes, asserts only that no exception occurs, never uses the input
  at the boundary (`a = b` for `>` vs `>=`), checks only one branch, or checks a table's line count
  but not its content or order.
- **Yes, but no test runs the code** (`NoCoverage`) → _killable by a new test_. Name the test class
  to extend (the local test class of the object, usually in `*.clas.testclasses.abap`) and the
  scenario that reaches the statement. If nothing can reach it, it is dead code → _code_.
- **Only through a side effect that tests cannot observe on Node** (COMMIT WORK, MESSAGE, database
  writes without a test double, AUTHORITY-CHECK with `authorityCheck` off) → say what test double or
  seam would make it observable (`cl_osql_test_environment`, an interface injected into the class,
  `abap.authorityCheck: true`), or → _Stryker comment_ if that is out of proportion.
- **No, the mutant is equivalent**: every input gives the same observable result. Examples: `>` →
  `>=` in a `max` where equal values give the same result either way, a boundary that the data can
  never hit, `CLEAR` of a variable that is assigned right after, sorting data that is already sorted.
  Then either **simplify the code** so the redundancy disappears (_code_, preferred when the code is
  really redundant), or **disable the mutant** with a comment before the statement (_Stryker
  comment_, when the code is right as it is):

  ```abap
  " Stryker disable next-line EqualityOperator.GreaterThanBoundary: equal values give the same maximum
  IF iv_a > iv_b.
  ```

  `next-line` covers the next _statement_ (all its lines), not the next line. A chained statement
  (`CLEAR: a, b.`) counts as one: the comment covers all its parts. If only one part is equivalent, propose to take it
  out of the chain first, otherwise the comment hides real gaps in the others. Use the narrowest name
  (`Group.Operator`, as in the report) and always give the reason after the colon.

- **Cannot tell** without knowledge of the business rule or the data → _unclear_, and say what to
  find out ("can `iv_qty` be 0?").

`references/kill-patterns.md` lists the usual cause and fix per mutator group. Read the section of
the group at hand when the cause is not obvious.

Be concrete: a hint names the test method, the input and the expected value, or the exact code
change, or the exact comment line. "Add more tests" is not a hint. Do not propose to weaken or delete
a test, to test private details, or to disable a mutant that a reasonable test could kill.

## 3. Write the report

Write `reports/mutation/survivor-analysis.md` (next to the report it analyses) in the language the
user writes in. Keep it high level: the table is the result; the details are short.

```markdown
# Surviving mutants: analysis

Report: reports/mutation/mutation.json (<date of the file>) · <n> survived, <m> without coverage of <total>
Result: <a> killable by test, <b> by code change, <c> equivalent (Stryker comment), <d> unclear

| #   | Mutant       | Status     | Mutator                              | Place                                     | Tests                         | Killable       | Fix by          | Hint                                        |
| --- | ------------ | ---------- | ------------------------------------ | ----------------------------------------- | ----------------------------- | -------------- | --------------- | ------------------------------------------- |
| 1   | 3045e4c0385f | Survived   | EqualityOperator.GreaterThanBoundary | ZCL_STMT_IF=>MAX, zcl_stmt_if.clas.abap:8 | ltc_stmt_if->same_values (+2) | no, equivalent | Stryker comment | max( a, a ) is a either way                 |
| 2   | …            | NoCoverage | …                                    | …                                         | –                             | yes            | test            | new test in ltc_order: quantity 0 → total 0 |

## Details

### 1. 3045e4c0385f – EqualityOperator.GreaterThanBoundary in ZCL_STMT_IF=>MAX

- Change: `IF iv_a > iv_b.` → `IF iv_a >= iv_b.` (zcl_stmt_if.clas.abap:8)
- Why it survives: for iv_a = iv_b both branches return the same value.
- Action: before line 8 insert
  `" Stryker disable next-line EqualityOperator.GreaterThanBoundary: equal values give the same maximum`
```

- **Killable**: `yes`, `no, equivalent`, `unclear`.
- **Fix by**: `test` (new or sharper test), `code` (change the productive code; say why the code is
  wrong or redundant), `Stryker comment` (equivalent or not worth a test; give the comment line),
  `clarify` (unclear).
- **Tests**: the covering tests as `class->method`; with more than two, the first one and `(+n)`.
- **Details**: per mutant (or group) the change, why it survives in one sentence, and the action
  precise enough to apply: test class and method, input, expected value; or code diff; or comment
  line with its place. Order the rows by file and line, as the survivors list does.

End with a short summary in the chat: the counts per verdict and the path of the report. Offer to
apply the fixes, but do not apply them without being asked.

## 4. When fixes are applied (on request)

- Tests: add to the local test class of the object, one test method per scenario, deterministic, with
  `cl_abap_unit_assert` on the value the mutant changes. Keep the tests valid on a real SAP system.
- Afterwards: `npx stryker-abap run` (with `incremental: true` only the changed parts run again), and
  `npx stryker-abap explain <id>` to see the new status of a mutant.
