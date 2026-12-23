// Stryker config of the fixture: `npx stryker-abap run` in this folder (npm run test:e2e).
// `json` keeps Stryker's report of the transpiled code, to compare the ABAP report with it.
import { defineAbapConfig } from '@abap/stryker-config';

export default defineAbapConfig({
  reporters: ['json', 'abap-json', 'abap-html', 'abap-clear-text', 'progress'],
  jsonReporter: { fileName: 'reports/mutation.json' },
  concurrency: 4,
  timeoutMS: 10000,
  abap: {
    sourceDirs: ['src'],
    dependencyDirs: ['ddic-stubs'],
    // Open SQL on SQLite with the DDIC stub data
    setup: { filename: 'stryker-setup.mjs', preFunction: 'setup' },
    // auth_check expects "no authorization" (KI-5); Stryker needs a green dry run
    authorityCheck: true,
  },
});
