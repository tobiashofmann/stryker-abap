# Known issues of the execution environment

The tests run as JavaScript on Node.js. These differences of the abaplint transpiler, its runtime and open-abap from an SAP system affect stryker-abap.

Versions: `@abaplint/transpiler-cli`/`@abaplint/runtime` 2.15.6, open-abap `73e0289`. Which methods of the fixture run: [`compatibility-matrix.md`](compatibility-matrix.md).

## Tests fail before any mutant is active

Stryker needs a green initial test run. Typical causes:

- **A class, interface or DDIC object is missing:** put it into a folder in abapGit format and name the folder in `abap.dependencyDirs`.
- **The code uses a standard class or a statement that open-abap or the transpiler does not support:** leave out the affected tests with `abap.skipTests`.
- **The project has another version of `@abaplint/runtime` installed:** `prepare` warns about it. Install the version named in the warning or remove the package from the project.

## Possessive quantifiers and atomic groups

- **Behaviour:** JavaScript has no possessive quantifiers (`ab++c`) and no atomic groups (`(?>…)`). The runtime emulates them in `matches( … pcre = … )` only.
- **Effect:** in `FIND … SUBMATCHES` and with `regex =` such a pattern fails with a `SyntaxError`.
- **Workaround:** a pattern without them, or leave out the affected tests with `abap.skipTests`.

## KI-5: `AUTHORITY-CHECK` succeeds by default

- **Behaviour:** open-abap's `kernel_authority_check` allows everything as long as no restriction has been set with `kernel_authority_check=>restrict( )`.
- **Effect:** tests that expect a missing authorisation are red.
- **Option:** `abap.authorityCheck: true` turns the check on: no authorisations except those the test grants (test runner `abap-unit`, see [`reference/stryker-plugins.md`](reference/stryker-plugins.md)).
- **Difference from SAP:** on an SAP system, `FOR USER` with an invalid user returns `sy-subrc = 40` (ABAP keyword documentation 7.52, `AUTHORITY-CHECK`).
