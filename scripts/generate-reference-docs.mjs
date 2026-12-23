// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Writes docs/reference/mutators.md and configuration.md from the built packages (npm run build first).
import { readFileSync, writeFileSync } from 'node:fs';
import { createDefaultRegistry } from '@abap/stryker-engine';
import { strykerValidationSchema } from '@abap/stryker-plugin';
import { configurationReference, mappingExamples, mutatorReference } from '../packages/cli/dist/reference-docs.js';

const docs = new URL('../docs/reference/', import.meta.url);
const mapping = readFileSync(new URL('mutator_mapping.md', docs), 'utf8');
writeFileSync(
  new URL('mutators.md', docs),
  mutatorReference(createDefaultRegistry().describe(), mappingExamples(mapping)),
);
writeFileSync(new URL('configuration.md', docs), configurationReference(strykerValidationSchema));
console.log('docs/reference/mutators.md and configuration.md written');
