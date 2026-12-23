# Reading the report

`npx stryker-abap run` writes the report to `reports/mutation/mutation.html`, one file that opens in any browser. It answers one question first: **where do I have to do something?**

![The top of the report: 2 places to check, one where tests check too little and one that no test runs](./images/report/places-to-check.png)

The example is the class `zcl_stmt_cond` from a small example project, with tests weakened on purpose.

## What needs work, and what is fine

| In the report | Meaning | What to do |
|---|---|---|
| **No test runs this code** | No test reaches the method | Write a test |
| **Tests check too little** | Tests run the statement, but none fails when it changes | Add a test case or an assertion |
| **Accepted** | A `Stryker disable` comment says why the change does not matter | Nothing |
| **In order** | The tests noticed every change in the class | Nothing |

There is one entry per statement, even if several changes went unnoticed there. Code that no test runs is one entry per method.

## Work through a place

Take the first entry in the picture:

```abap
rv = COND #( WHEN iv_age < 18 THEN `minor` ELSE `adult` ).
```

1. **No test fails when** `<` becomes `<=`, or `18` becomes `17` or `19`. So the tests do not check where the boundary is.
2. **Tests that run it** names the tests to look at first: `minor_until_17` and `adult_from_18`. They run the line, but with the ages 5 and 40, far away from the boundary.
3. **Next step** suggests a test case at the boundary. With 17 and 18 instead of 5 and 40, the tests notice all three changes. The number of tests stays the same.

The suggestion comes from the kind of change; the report does not know your code. Sometimes there is nothing to test, because the result is right either way (an equivalent mutant). Then simplify the code, or copy the offered comment, put it before the statement and replace `<reason>`:

```abap
" Stryker disable next-line EqualityOperator.GreaterThanBoundary: equal values give the same result
IF iv_a > iv_b.
```

After the next run the place is listed under "Accepted", with your reason. More about these comments: [`custom-rules.md`](reference/custom-rules.md).

## Look at one class or test

A click on a place opens its class. The whole page then shows only this class: its places, its mutators, its code. A second click on the place jumps to the code. "Show all places" leads back.

Select a test file in the tab "Tests" to see only the places that its tests run.

## Which kinds of change go unnoticed

![The mutator table for one class, with killed, survived and uncovered mutants per group](./images/report/mutators.png)

The table "Mutators" counts the changes by kind. Many survivors under `EqualityOperator`, for instance, mean that boundary values are missing in the tests. A click on a number filters the report below to these mutants, a click on a group shows its operators. All mutators: [`mutators.md`](reference/mutators.md).

## All mutants in the code

![The ABAP code of the class with marks at line 10 and line 21](./images/report/code.png)

At the bottom is the ABAP code. A dot stands for one mutant: red survived, orange was not run by any test. A click on it shows the change. Killed mutants are hidden until you tick "Killed".

## Good to know

- The coloured bar and its numbers always count the whole project, even when a class is selected.
- In the tab "Tests", a test that is only "covering" is not useless: Stryker stops at the first test that notices a change, so other tests may notice it too.
- The score does not have to be 100 %. The list of places tells you more than the number.

The same places on the console: `npx stryker-abap survivors`. Details on all output formats: [`reporters.md`](reference/reporters.md).
