# ADR-001: ABAP mutants via a BooleanLiteral bridge in StrykerJS

- **Status:** Accepted

## Context

StrykerJS has no mutator plugins since version 4. Mutators are built into `@stryker-mutator/instrumenter`, which parses only JS/TS/HTML/Vue/Svelte. For Stryker to be the host for ABAP mutation testing nonetheless (sandbox, coverage, concurrency, incremental mode, reports), the ABAP mutants have to be created before Stryker and arrive in a form that Stryker can switch with its own means.

## Options

| Option | Assessment |
|---|---|
| A: mutate the transpiled JavaScript directly | Rejected. ABAP operators become runtime calls (`a < b` → `abap.compare.lt(a, b)`), so there are hardly any meaningful mutants; most hit generated boilerplate, and positions point to the JavaScript |
| B: an orchestrator of its own | Rejected. Everything Stryker already does would have to be built again |
| C: an extension point in StrykerJS | Not needed, because D works without a change to StrykerJS |
| **D: bridge via `BooleanLiteral`** | **Chosen** |

## Decision

Every mutated ABAP statement is built in as a switch point:

```abap
IF zcl_stryker_abap=>original( 'M1' ) = abap_true.
  " original statement
ELSE.
  " mutated statement
ENDIF.
```

The transpiler turns the condition into

```js
if (abap.compare.eq((await abap.Classes['ZCL_STRYKER_ABAP'].original({iv_id: abap.CharacterFactory.get(2, 'M1'), rv_orig: 1})), abap.builtin.abap_true)) {
```

and a postprocessor replaces it with `true /*stryker-abap:M1*/`. Stryker then mutates only these literals: `excludedMutations` blocks all other JS mutators, the ignore plugin `abap-markers` all unmarked literals.

- **Postprocessor:** it recognises the condition by its AST structure and reads the ID from the string literal, not from the order. Babel is used only to determine the ranges; the replacement is a text splice, so all other bytes stay identical.
- **Original first:** the original statement is in the `IF` branch, so inline declarations in it stay valid for the code after the switch point.
- **Test runner:** a runner of its own (`abap-unit`) runs the ABAP Unit test methods one by one and sets `currentTestId`, so that Stryker's `perTest` coverage works. Mutants are switched in the same process.
- **Reporters:** the `abap-*` reporters map the results back to the ABAP source.

## Defaults

- **Authorisation check off** (`abap.authorityCheck`): open-abap allows everything unless a test restricts it (KI-5 in [`known-issues.md`](../known-issues.md)).
- **Downport off** (`abap.downport`): needed only for syntax the transpiler does not know. `abaplint --fix` leaves the switch points unchanged.
- **Regular expressions** are mutated with the JVM flavour of weapon-regex, which is closer to PCRE than the JavaScript flavour (e.g. `\p{Lu}`).
- **`COMMIT WORK` and `ROLLBACK WORK` in the fixture** are in methods that a test double redefines, so removing them is `NoCoverage`. This is intended: a test that really commits would write to the database on an SAP system.

## Consequences

**Positive**

- Stryker remains the host, without a change to its core. Only the plugin kinds `Ignore`, `TestRunner` and `Reporter` are used.
- `perTest` coverage, switching in the process and timeouts come from Stryker.
- The output is deterministic, which the incremental mode needs.

**Negative**

- Stryker lists all excluded JS mutants as `Ignored`. The `abap-*` reporters filter them out.
- The initial test run must be green on Node.js. Tests that are not can be left out with `abap.skipTests`.
- stryker-abap depends on how the abaplint transpiler, its runtime and open-abap behave; differences from an SAP system are in [`known-issues.md`](../known-issues.md).
