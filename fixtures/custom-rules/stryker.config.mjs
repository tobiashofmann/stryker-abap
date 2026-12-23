// Stryker config of the fixture: `npx stryker-abap run` in this folder (npm run test:e2e).
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({
  // zcl_logger is a helper of the tests, not code under test
  mutate: ['src/zcl_price_calculator.clas.abap'],
  reporters: ['abap-json', 'abap-clear-text', 'progress'],
  concurrency: 2,
  abap: {
    sourceDirs: ['src'],
    customRules: ['stryker-abap.rules.json'],
    mutatorPlugins: ['mutators/*.mjs'],
    mutators: {
      include: ['CustomLoggerRemoval', 'CustomCurrencySwap', 'CustomClearRemoval', 'EqualityOperator', 'ArithmeticOperator'],
    },
  },
});
