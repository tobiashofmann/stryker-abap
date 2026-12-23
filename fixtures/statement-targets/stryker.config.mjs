// Mutations of table 3 (docs/reference/mutator_mapping.md): `npx stryker-abap run` in this folder (npm run test:e2e).
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({
  reporters: ['abap-json', 'abap-clear-text', 'progress'],
  concurrency: 2,
  timeoutMS: 10000,
  abap: {
    sourceDirs: ['src'],
    dependencyDirs: ['../mutation-targets/ddic-stubs'],
    setup: { filename: 'stryker-setup.mjs', preFunction: 'setup' },
  },
});
