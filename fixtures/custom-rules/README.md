# Fixture custom-rules

Example of custom rules, a mutator plugin and `Stryker disable` comments, run by
`packages/cli/e2e/custom-rules.e2e.test.ts` (`npm run test:e2e`).

| File | Content |
|---|---|
| `stryker-abap.rules.json` | Two declarative rules |
| `mutators/clear-removal.mjs` | Plugin `CustomClearRemoval`: removes `CLEAR` |
| `src/zcl_price_calculator.clas.abap` | One method per case: rules (`price_in_euro`), plugin (`reset_total`), `disable next-line` with a reason (`discount`, `currency_label`), `disable all` … `restore all` (`legacy_fee`) |
| `src/zcl_logger.clas.abap` | Logger that keeps its messages, so tests see a removed call; not mutated |
