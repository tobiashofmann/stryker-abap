# Schemata and pipeline

How ABAP sources become a transpiled project with all mutants as switch points. Background: [ADR-001](../adr/ADR-001-bridge.md). What gets mutated at all is described in [`mutation-rules.md`](mutation-rules.md).

## Process: `prepare()` in `@abap/stryker-pipeline`

**Protection of the output folder:** before anything is written, `prepare()` refuses an output folder (`workDir`) that is or contains the project, is a source or dependency folder, or whose folders `abap/` and `output/`, which every build deletes, contain input or files stryker-abap did not write. The file `.stryker-abap-owned` marks a folder as its own; folders of earlier versions are recognised by `prepare-cache.json` or by lying in a folder `.stryker-abap`. `stryker-abap coverage` checks its folder `coverage/` and the folder of the HTML report in the same way.

0. **Check the cache**: if the key from sources, options and versions matches that of the last build and its files are still there, `prepare()` returns that build (`reused: true`) without the following steps. Details: [`performance.md`](performance.md).
1. **Load sources:** `sourceDirs` in abapGit format, paths relative to the project. If the switch class `ZCL_STRYKER_ABAP` is missing, it is added from `@abap/stryker-abap-lib` (folder `stryker-abap-lib/`), without its own unit tests: those would need open-abap and would otherwise run as tests of the user's project.
   **Dependencies:** `dependencyDirs` (e.g. Z objects of other packages, DDIC stubs; may lie outside the project) are loaded for the syntax check of the mutants and transpiled along, but not mutated, not checked themselves and not written to `abap/`. Only `sourceDirs` is mutated.
   **open-abap** (standard classes such as `CL_ABAP_UNIT_ASSERT` for the transpiler) exists only on GitHub, not on npm. Like abaplint projects, `prepare()` clones it on the first run at the tested commit (`OPEN_ABAP_COMMIT`) into `.stryker-abap/cache/open-abap-<commit>/` (option `cacheDir`) and takes it from the cache afterwards. Alternatives: `openAbap: { dir }` for an own checkout, `openAbap: { url }` for a mirror, `openAbap: false` without open-abap (code without unit tests). It is also loaded for the syntax check: without `cx_static_check`, for example, every class that uses an exception class of the project would have errors and would not be mutated.
   **Filters of the project:** with `transpileConfig`, files left out by `input_filter`/`exclude_filter` of the project's `abap_transpile.json` are neither mutated nor transpiled, only loaded for the syntax check, so that code that uses them can be mutated.
2. **Find mutations:** `findMutations` with the filter from `mutators` (`abap.mutators`); only in files that match the globs from `mutate` (`!` excludes; without globs, all files). The mutators are the built-in ones plus the custom ones from `customRules` and `mutatorPlugins` ([`custom-rules.md`](custom-rules.md)); an unknown name in `include`/`exclude` stops here. Mutations covered by a `Stryker disable` comment get its reason and are not built in; comments with unknown names give warnings (`PrepareResult.warnings`, the CLI prints them as `stryker-abap: warning: …`).
3. **Generate schemata:** `generateSchemata` (engine), rules below.
4. **Downport** (optional, off by default): `abaplint --fix` with the rule `downport` on the schemata folder.
5. **Transpile:** `@abaplint/transpiler-cli` with `sourceDirs` (as schemata), `dependencyDirs` and open-abap. An object that several of them have is taken from the first in this order only, with all its files; the transpiler would merge them. Optionally a `setup` module that the test runner calls first (e.g. SQLite for Open SQL). The transpiled code uses the `@abaplint/runtime` of the project, if Node.js finds one from the output folder, and otherwise the one that comes with stryker-abap, e.g. with `npx stryker-abap` in a project without `node_modules`; if the project has another version of it installed than stryker-abap, `prepare()` warns.
   **Objects that cannot be transpiled** (e.g. a class they use is not in `sourceDirs`, `dependencyDirs` or open-abap) are left out with their mutants and tests, with a warning each; then the rest is transpiled again, until it succeeds. Objects that use a left-out one are left out too. Errors in `dependencyDirs` or open-abap still stop the build, and so does a build in which every object with mutants has errors.
   **Mutants that become invalid JavaScript** (the transpiler accepts them, but writes code that cannot be parsed) become compile errors, found by the switch point around the syntax error; then the code is transpiled again. If the error is in the original code, the object is left out as above.
6. **Postprocessing:** every transpiled switch-point condition is replaced by `true /*stryker-abap:<id>*/`. Babel only determines the ranges; the replacement is textual, all other bytes stay the same. In function groups and programs, the global data is also registered in `abap.strykerGlobals`, so the test runner can reset it.
7. **Reconciliation and mapping:** the set of switch points in the JS must equal the set of built-in mutants exactly, otherwise `prepare()` stops. Then `mapping.json` is written.

### Output folder (default `.stryker-abap/`)

| Path | Content |
|---|---|
| `abap/` | All sources, mutated files with switch points |
| `abap_transpile.json` | Configuration the transpiler ran with |
| `abaplint-downport.json` | Only with downport |
| `output/` | Transpiled JS; `output/index.mjs` runs the ABAP Unit tests (`--keep-going`, `--filter`) |
| `mapping.json` | Mutant mapping, see below |
| `tests.json` | ABAP Unit tests of the mutated objects with ABAP file and method position (version 2), for the test runner `abap-unit` and the reporters, see [`stryker-plugins.md`](stryker-plugins.md) |
| `cache/` | Downloads, e.g. open-abap |
| `.stryker-abap-owned` | Marks the folder as output of stryker-abap, see above |
| `prepare-cache.json` | Key of the build, warnings and run times per stage; written last ([`performance.md`](performance.md)) |

## Rules of the schemata generator

```abap
IF zcl_stryker_abap=>original( 'abcd43781943' ) = abap_true.
  <original, with the switch points of inner mutants>
ELSE.
  <original with exactly this one mutation>
ENDIF.
```

- **Unit:** the statement with the mutation. For a mutation in a block header (`IF`, `ELSEIF`, `ELSE`, `WHILE`, `LOOP`, `DO`, `CASE`, `WHEN`, `TRY`, `CATCH`, `CLEANUP`, `AT`, …) the whole construct up to `ENDIF`/`ENDCASE`/`ENDTRY`/…. `ELSEIF`, `WHEN` and `CATCH` cannot be wrapped on their own, so the enclosing `IF`/`CASE`/`TRY` counts. For mutations that remove whole statements (`*BodyRemoval`, `SortRemoval`), exactly those statements.
- **Chaining:** several mutants of the same unit are nested (the first one outside). Each variant contains exactly one mutation.
- **Nesting:** switch points of inner statements are only in the original branch of the outer one. The mutant branch is unchanged original text with the one mutation.
- **Original first:** inline declarations are thus declared before the mutant branch. In the mutant branch, `DATA(x)` becomes `x`, `@DATA(x)` becomes `@x` and `FIELD-SYMBOL(<fs>)` becomes `<fs>`. Variables of `FOR` and `LET` stay; they are valid only inside the expression.
- **Declarations** (`DATA`, `TYPES`, `CONSTANTS`, `FIELD-SYMBOLS`, `STATICS`, also as chained statements) are dropped in the mutant branch because the original branch already declares them. They are valid in the whole method; the behaviour does not change.
- **`FINAL(x)`** becomes ` DATA(x)` in files with mutants (same length, positions stay valid): otherwise `x = …` in the mutant branch would be a write access to an immutable variable.
- **Text:** copied text is not re-indented (`*` comments must stay in column 1). Inserted lines take the indentation of the unit; the line ending of the file is kept (`\n` or `\r\n`).
- **Validation:** the files with all switch points are syntax-checked at once (abaplint `parser_error` and `check_syntax`), together with the switch class. A mutant that an error points to is checked once more on its own (the file with only its switch point); if that is invalid too, the mutant is taken out, appears as a compile error in the mapping, and the check is repeated. An object is checked variant by variant instead when an error points to no invalid mutant, when it still has errors after five rounds, or when a custom mutator inserts declarations or several statements, because one variant could then make another one valid. That takes about 30 ms per variant; from 80 variants on it is spread over worker threads (`generateSchemataAsync`: one per CPU core, at most four, at least 40 variants each). `checkVariants: true` checks every variant that way; the result is the same (`packages/engine/test/schemata/assembled-check.test.ts`), run times in [`performance.md`](performance.md). Objects with syntax errors before mutation are not mutated, because their errors could not be told apart from those of the variants; they keep their original code and give a warning (`invalidObjects`).
- **Errors only the transpiler finds:** it checks for an older ABAP release and has rules of its own. If all errors of an object are inside mutant branches, only these mutants become compile errors and the transpiler runs again (after a downport, which moves the lines, the switch points in the downported code tell the mutant). Otherwise the object is left out with a warning.
- **IDs:** 12 hex digits, SHA-256 of object type, object name, code unit (`ZCL_X=>METHOD`, `LCL_Y=>RUN`, `FORM NAME`, `FUNCTION NAME`), `<Group>.<Operator>`, statement text (tokens separated by one space each), original, replacement and an index. Whitespace in original and replacement is collapsed. Line, column and file name are not part of it: mutants keep their ID when lines are inserted above or the code is re-indented (comments in a removed range still change it). The index counts equal keys in the order of `findMutations` (the same statement twice in one method). Because the operator is part of the key, excluding an operator does not shift the IDs of the others. Collisions stop the run.

## `mapping.json`

```json
{
  "version": 3,
  "mutants": [
    {
      "id": "abcd43781943",
      "file": "src/zcl_x.clas.abap",
      "objectType": "CLAS",
      "objectName": "ZCL_X",
      "codeUnit": "ZCL_X=>RUN",
      "mutatorName": "ArithmeticOperator",
      "operator": "AdditionNegation",
      "scope": "statement",
      "range": { "start": { "line": 10, "column": 20 }, "end": { "line": 10, "column": 21 } },
      "statementRange": { "start": { "line": 10, "column": 5 }, "end": { "line": 10, "column": 29 } },
      "original": "+",
      "replacement": "-",
      "js": { "file": "output/project/zcl_x.clas.mjs", "line": 387, "column": 8 }
    }
  ],
  "compileErrors": [{ "id": "…", "…": "…", "reason": "check_syntax …" }],
  "ignored": [{ "id": "…", "…": "…", "reason": "boundary irrelevant for the business logic" }]
}
```

`range` refers to the original source (line and column 1-based, end exclusive), `statementRange` (since version 3) to the statement with the mutation, for a block body its header, `js` to the `true` literal in the postprocessing result (line 1-based, column 0-based as in Babel and Stryker). With it, the reporters translate Stryker's results back to ABAP; `compileErrors` appear there as `CompileError`, `ignored` (mutants under a `Stryker disable` comment, since version 2) as `Ignored`. Disabled mutants have an ID like the built-in ones and keep it when the comment is removed. Readers reject other versions: after an update that changes the version, `prepare` must run once again.

## Checks

`npm run test:e2e` (clones open-abap from GitHub on the first run, `OPEN_ABAP_URL` sets a mirror; also runs in the CI workflow) builds the fixture three times: without mutants, with all mutants (including those off by default) without postprocessing, and with all mutants postprocessed. It checks:

- All 914 mutants are built in, without compile errors; exactly one switch point per mutant in the ABAP and in the JS.
- Without postprocessing (the switch class is called) and with all literals `true`, the result of each of the 171 tests equals that of the unmutated fixture: all green except `auth_check` (KI-5, default without authorisation check).
- A single literal set to `false` changes exactly the expected test, e.g. `AdditionNegation` in `arith_addition` or `'B'` → `''` in the `WHEN` header of `case_when`.
- A second build yields `mapping.json` and the JavaScript byte-identical (determinism).
- Downport: a small class with 7.40 syntax (`packages/pipeline/e2e/downport-project`) is rewritten to 7.02; all switch points are kept.
