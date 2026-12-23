# Custom rules, mutator plugins and disable comments

Three ways to extend or restrict the built-in mutators: declarative rules in a JSON file, mutators as
JavaScript modules and `Stryker disable` comments in the ABAP code. An example with all three: [`fixtures/custom-rules`](https://github.com/tobiashofmann/stryker-abap/tree/main/fixtures/custom-rules), checked by
`packages/cli/e2e/custom-rules.e2e.test.ts`.

## Declarative rules (`abap.customRules`)

```js
// stryker.config.mjs
export default defineAbapConfig({ abap: { customRules: ['stryker-abap.rules.json'] } });
```

```json
{
  "$schema": "./node_modules/@abap/stryker-engine/schemas/stryker-abap-rules.schema.json",
  "rules": [
    {
      "name": "CustomLoggerRemoval",
      "description": "Remove calls of the logger",
      "match": { "statement": "Call", "pattern": "zcl_logger=>*" },
      "action": { "type": "remove" }
    },
    {
      "name": "CustomCurrencySwap",
      "match": { "expression": "Constant", "pattern": "'EUR'" },
      "action": { "type": "replace", "with": "'USD'" }
    }
  ]
}
```

Each rule is a mutator group of origin `custom` with one operator, named after the action. Name and operator appear
in the report (`CustomLoggerRemoval.Removal`) and work in `abap.mutators.include`/`exclude`,
`mutator.excludedMutations` and disable comments like built-in names.

| Field | Meaning |
|---|---|
| `name` | Group name in PascalCase, unique across all mutators (otherwise an error with the file name) |
| `description` | Text for `list-mutators`; default: file and rule number |
| `match.statement` | Class from `Statements.*` of `@abaplint/core`, e.g. `Call`, `Move`, `Commit`, `If` |
| `match.expression` | Class from `Expressions.*`, e.g. `Constant`, `Compare`, `Cond`, `Source`; searched in all statements |
| `match.pattern` | Glob on the normalised text: `*` any text (including `/`), `?` one character; must match the whole text |
| `match.regex` | JavaScript regex, searched (not anchored) in the normalised text; groups as `$1`, `$2`, … in `with` |
| `action.type` | `remove`, `replace`, `swap` or `negate` (below) |

Exactly one of `statement` and `expression`, at most one of `pattern` and `regex`. Without both, the rule matches
every statement or expression of the class.

**Normalised text:** the tokens as they appear in the source, whitespace (including line breaks) between them
collapsed to one space, upper case outside literals, without the period at the end of a statement.
`zcl_logger=>log(\n  'Hi' ).` becomes `ZCL_LOGGER=>LOG( 'Hi' )`. The pattern is normalised the same way, so
`zcl_logger=>*` also matches `ZCL_LOGGER=>LOG`. Literals keep their spelling: `'EUR'` does not match `'eur'`.

| Action | Result | Operator |
|---|---|---|
| `remove` | Remove the statement or empty the expression. Not for statements that open or close a block (`IF`, `ENDIF`, `LOOP`, …) | `Removal` |
| `replace` | Replace the match with `with` (without the period). Placeholders: `$1`, `$2`, … (groups of `regex`, only with `regex`), `${token:n}` (n-th token of the match, from 1) | `Replacement` |
| `swap` | Swap two tokens of the match: `"tokens": [1, 3]` turns `a < b` into `b < a` | `Swap` |
| `negate` | Negate a condition: statements `If`, `ElseIf`, `While`, `Check`, `Assert` or expressions `Compare`, `Cond`. A single comparison as with `EqualityOperator` (`<` → `>=`), otherwise `NOT ( … )` | `Negation` |

Rules see the same statements as the built-in mutators: no declarations, no test classes, no
Open SQL (a rule on `Select` etc. is rejected). A replacement that does not give valid ABAP becomes a
`CompileError` with its reason in the report, like any mutation.

**Errors** name the file, the rule and, where possible, a suggestion; schema errors come all at once:

```
stryker-abap.rules.json: invalid rules:
  rules[0].match has the unknown property "patern"
  rules[0].action.type must be one of "remove", "replace", "swap", "negate"
stryker-abap.rules.json: rules[1] (CustomX): match.statement "Cal" is no abaplint statement (Statements.*); did you mean "Call"?
```

The JSON schema is in `@abap/stryker-engine/schemas/stryker-abap-rules.schema.json`; with `$schema` pointing to it,
the editor validates and completes the file.

## Mutator plugins (`abap.mutatorPlugins`)

Globs relative to the project. Each module exports as `default` a mutator or an array of mutators with
`origin: 'custom'`; the interface is that of the built-in ones (`AbapMutator`).

```js
// mutators/clear-removal.mjs
import { Statements, defineAbapMutator, mutableStatement, rangeOf, scopeOf } from '@abap/stryker-engine';

export default defineAbapMutator({
  name: 'CustomClearRemoval',
  origin: 'custom',
  description: 'Removes CLEAR statements',
  operators: ['Removal'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement !== undefined && statement.get() instanceof Statements.Clear) {
      yield { operator: 'Removal', range: rangeOf(statement), replacement: '', scope: scopeOf(statement, ctx) };
    }
  },
});
```

- Import `Statements`, `Expressions`, `Nodes`, `Structures` from `@abap/stryker-engine`, not from `@abaplint/core`:
  `instanceof` needs the same classes as the engine.
- Helpers of the engine: `mutableStatement` (a statement that mutators may see), `scopeOf` (`block` for block
  headers), `rangeOf`, `tokenRange`, `normalizedText`.
- A glob without matches, an export without `name`/`mutate` or an origin other than `custom` are errors.

With a configuration, `npx stryker-abap list-mutators` also shows the custom mutators.

## Disable comments

The same syntax as in Stryker, in an ABAP comment with `"` or `*`:

```abap
" Stryker disable next-line EqualityOperator: boundary irrelevant for the business logic
IF lv_count > 0.

* Stryker disable all: legacy code, to be replaced
…
" Stryker restore all
```

- `disable next-line <names>[: reason]` applies to the next statement, `disable <names>[: reason]` to everything after
  it up to the matching `restore`. `restore next-line <names>` lifts a `disable` for one statement.
- Names: groups, `Group.Operator` (as in the report) or `all`, separated by commas, case-insensitive. Custom rules
  and plugins count as well.
- The last matching comment before the statement decides. Without a reason, the report says
  `Ignored using a comment` (Stryker's text).
- **Difference from Stryker:** "next-line" is the next statement with all its lines and all mutations it carries, not
  the line after the comment. A comment before `IF` therefore covers the condition and `IfBodyRemoval`, one before a
  multi-line `SELECT … WHERE` all lines, one before `CLEAR: a, b.` all parts of the chain. Only comments before the statement count: a comment at the end of a line
  applies to the statement after it, not to the one on its line.
- As with Stryker, a name that does not exist gives a warning
  (`stryker-abap: warning: Unused 'Stryker disable/restore' comment: no mutator named 'equalityoperatr' (src/zcl_x.clas.abap:12)`).

Disabled mutants are not built in, not checked and not tested. They are listed in `mapping.json` under `ignored` and
in the report with status `Ignored` and the reason as `statusReason`; as with Stryker, the score does not count
them. Their IDs and those of all other mutants stay the same as without the comment.

A disabled Stryker group does not let the same mutation of an ABAP group through: for `IF sy-subrc = 0.`,
`EqualityOperator` and `AbapSubrc` produce the same change `=` → `<>`; if `EqualityOperator` is disabled by comment,
the change appears as `Ignored` in the report, not as an `AbapSubrc` mutant.

## Design decisions

1. `swap` names both tokens explicitly (`tokens: [i, j]`, from 1); no short forms.
2. The operator of a rule follows from the action (`Removal`, `Replacement`, `Swap`, `Negation`).
3. `next-line` applies to the next statement, not the next line (difference from Stryker).
4. Unknown names in `include`/`exclude` are an error; Stryker's pure JS groups stay allowed.
   Unknown names in comments give a warning.
5. `pattern` matches the whole text, `regex` is searched; `${token:n}` counts from 1.
6. Plugins must state `origin: 'custom'`.
7. `abap-json` is a default reporter so that `explain` shows status and tests.
8. `remove` is not allowed for block statements.
9. Custom rules do not mutate Open SQL.
