// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/.stryker-tmp/**',
      'reports/**',
      'fixtures/**',
      '**/.stryker-abap/**',
      'docs/.vitepress/cache/**',
      'site-reports/**',
      '_site/**',
      'allure-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.mjs', '*.ts', 'docs/.vitepress/*.mts'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // Node scripts of the repository
    files: ['scripts/**/*.mjs', 'reference-projects/*.mjs', 'packages/stryker-abap/bin.mjs'],
    languageOptions: { globals: { URL: 'readonly', console: 'readonly', process: 'readonly' } },
  },
);
