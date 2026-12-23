// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** npm name in the org `@abap` → workspace folder. */
const PACKAGES: Record<string, string> = {
  'stryker-engine': 'engine',
  'stryker-abap-lib': 'abap-lib',
  'stryker-pipeline': 'pipeline',
  'stryker-plugin': 'stryker-plugin',
  'stryker-config': 'config',
  'stryker-cli': 'cli',
};

export default defineConfig({
  resolve: {
    // Tests run against the TypeScript sources of the workspace packages, not their build output,
    // so Stryker's mutants in src/ reach the tests. Exception: a plugin in custom-rules.test.ts imports the built engine.
    alias: Object.entries(PACKAGES).map(([name, folder]) => ({
      find: new RegExp(`^@abap/${name}$`),
      replacement: fileURLToPath(new URL(`./packages/${folder}/src/index.ts`, import.meta.url)),
    })),
  },
  test: {
    include: ['packages/*/test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts'],
    },
  },
});
