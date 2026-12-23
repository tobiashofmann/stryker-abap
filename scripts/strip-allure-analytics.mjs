// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// The Allure 3 "awesome" report always embeds Google Analytics (no switch, unlike ALLURE_NO_ANALYTICS for the
// classic report). The published quality reports must not track visitors, so this removes the two gtag scripts
// from every HTML file of the report and fails if a reference to googletagmanager is left, e.g. after an Allure update.
//
// Usage: node scripts/strip-allure-analytics.mjs [reportDir], default site-reports/allure

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const reportDir = path.resolve(process.argv[2] ?? 'site-reports/allure');
const GTAG =
  /<script async src="https:\/\/www\.googletagmanager\.com\/[^"]*"><\/script>\s*<script>[\s\S]*?gtag\('config'[\s\S]*?<\/script>/g;

let stripped = 0;
const left = [];
for (const file of fs.readdirSync(reportDir, { recursive: true })) {
  if (!String(file).endsWith('.html')) continue;
  const full = path.join(reportDir, String(file));
  const html = fs.readFileSync(full, 'utf8');
  const cleaned = html.replace(GTAG, () => {
    stripped++;
    return '';
  });
  if (cleaned !== html) fs.writeFileSync(full, cleaned, 'utf8');
  if (cleaned.includes('googletagmanager')) left.push(full);
}

if (left.length > 0) {
  console.error(`Google Analytics still referenced in: ${left.join(', ')}`);
  process.exit(1);
}
console.log(`Allure report ${reportDir}: ${stripped} analytics block(s) removed`);
