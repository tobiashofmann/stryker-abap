// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Prints the notes of the GitHub release (workflow release.yml): the changelog entries of one version from all packages.
// An entry that several packages share appears once; entries that only list updated dependencies are left out.
//
// Usage: node scripts/release-notes.mjs <version> [packagesDir], default packages

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const [version, packagesDir = fileURLToPath(new URL('../packages', import.meta.url))] = process.argv.slice(2);
if (!version) {
  console.error('Usage: node scripts/release-notes.mjs <version> [packagesDir]');
  process.exit(1);
}

const HEADINGS = ['Major Changes', 'Minor Changes', 'Patch Changes'];
// "- Updated dependencies [13701ea]" or "- @abap/stryker-engine@0.2.0", with the indented list below it
const DEPENDENCIES = /^- (Updated dependencies\b|(@[\w-]+\/)?[\w-]+@\d)/;

// The command first: its changes concern every user
const packages = fs
  .readdirSync(packagesDir)
  .sort((a, b) => Number(b === 'cli') - Number(a === 'cli') || (a < b ? -1 : 1));

const entries = new Map(HEADINGS.map((heading) => [heading, new Set()]));
for (const name of packages) {
  const file = path.join(packagesDir, name, 'CHANGELOG.md');
  const section = fs
    .readFileSync(file, 'utf8')
    .split(/^## /m)
    .find((text) => text.split('\n', 1)[0].trim() === version);
  if (section === undefined) {
    console.error(`${file} has no section for ${version}`);
    process.exit(1);
  }
  for (const part of section.split(/^### /m).slice(1)) {
    const heading = part.split('\n', 1)[0].trim();
    const found = entries.get(heading);
    if (!found) {
      console.error(`${file}: unknown heading "${heading}" in ${version}`);
      process.exit(1);
    }
    for (const entry of part.split(/^(?=- )/m).slice(1)) {
      if (!DEPENDENCIES.test(entry)) found.add(entry.trimEnd());
    }
  }
}

const notes = [...entries]
  .filter(([, found]) => found.size > 0)
  .map(([heading, found]) => `### ${heading}\n\n${[...found].join('\n')}\n`);
console.log(notes.length > 0 ? notes.join('\n').trimEnd() : 'No changes for users.');
