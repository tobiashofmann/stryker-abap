---
name: abap-transpile-debug
description: Recipes for inspecting and debugging the ABAP → JavaScript pipeline of stryker-abap - running abap_transpile with open-abap, reading the generated .mjs, locating switch points (zcl_stryker_abap=>original) in the output, checking the postprocessor, narrowing down downport problems with abaplint --fix, and telling transpiler/runtime bugs apart from fixture bugs. Use it whenever transpiling fails, a test behaves differently on Node than on an SAP system, the postprocessor finds fewer switch points than expected, or someone asks what a piece of ABAP becomes in JavaScript.
metadata:
  internal: true
---

# Debugging transpile, downport and switch points

Pinned toolchain (see `docs/compatibility-matrix.md`): `@abaplint/transpiler-cli` and
`@abaplint/runtime` 2.15.6, `@abaplint/cli`/`core` 2.120.153, open-abap at a fixed commit. Different
versions produce different JS; compare against these first.

## Transpile and run

The pipeline (`packages/pipeline`, `prepare()`) does the whole build: schemata, optional downport,
transpile, postprocess, `mapping.json`. The end-to-end check runs it on the fixture and keeps the
results in `packages/pipeline/.stryker-abap/e2e-{baseline,neutral,postprocessed}/` (git-ignored):

```sh
npm run test:e2e   # first run clones open-abap (pinned commit) into .stryker-abap/cache/
cd packages/pipeline/.stryker-abap/e2e-postprocessed/output
node --expose-gc index.mjs --keep-going --filter ZCL_MUTATION_TARGETS
```

Each output folder holds `abap/` (the ABAP with switch points), `abap_transpile.json` (the config
the CLI ran with), `output/` (JS) and `mapping.json` (mutant ID → ABAP place, JS place, compile
errors). For a quick manual run of plain ABAP, `npx abap_transpile <config.json>` with a config
like that one works as well.

`--keep-going` continues after a failing test; `--filter` matches `OBJECT: localclass->method`.
Without `--keep-going` the first runtime error ends the run.

Typical transpile errors:

- `unknown_types … not found` / `Database table or view … not found` → DDIC objects missing; add
  abapGit XML stubs (TABL/DTEL), see `fixtures/mutation-targets/ddic-stubs/`.
- `check_syntax` errors in your own objects are real syntax errors; the transpiler validates before
  writing output.

## Reading the output

Each ABAP object becomes `output/project/<name>.<type>.mjs`. Search the method: `grep -n "async <method>(" …`.
Operators become runtime calls (`abap.compare.lt`, `abap.operators.addInt`, `abap.compare.initial`),
which is why JS mutators are useless on this output.

A switch point `IF zcl_stryker_abap=>original( 'abcd43781943' ) = abap_true.` (IDs are 12 hex
digits, see `packages/engine/src/schemata/mutant-id.ts`) becomes:

```js
if (abap.compare.eq((await abap.Classes['ZCL_STRYKER_ABAP'].original({iv_id: abap.CharacterFactory.get(12, 'abcd43781943'), rv_original: 1})), abap.builtin.abap_true)) {
```

and after postprocessing `if (true /*stryker-abap:abcd43781943*/) {`. `prepare()` throws if the
switch points in the JS differ from the ones built into the ABAP ("switch points missing"). Then
diff the JS of a missing ID against the form above (`packages/pipeline/src/postprocess.ts`,
`switchId`): a transpiler upgrade may have changed it (risk listed in the plan, section 12).

## Neutrality check

Switch points must not change behaviour: the tests on the transpiled code with and without
postprocessing must give the same pass/fail list as the unmutated fixture. `npm run test:e2e` checks
exactly that, and that setting one literal to `false` changes exactly the expected test. To look at a
single mutant by hand, set its literal to `false` in the postprocessed output and run its test.

## Downport

The fixture needs no downport. If code does, `prepare({ downport: true })` (or `{ version: 'v750' }`)
runs `abaplint --fix` with the `downport` rule on the `abap/` folder before transpiling; the config
is written to `abaplint-downport.json` next to it. Diff `abap/` with and without downport. Expected: switch points stay unchanged,
inline declarations move into `DATA`/`FIELD-SYMBOLS` statements.

## Bug or fixture?

Reduce to a few lines in a fresh class, transpile, run. If valid ABAP fails or misbehaves, it is a
transpiler/runtime/open-abap issue: add it to `docs/known-issues.md` (next `KI-n` ID, symptom,
effect, workaround) and reference the ID in `docs/compatibility-matrix.md`, instead of changing the
fixture to dodge it.
Known case: KI-5.
