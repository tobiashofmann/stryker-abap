// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Renders a self-contained HTML report from a CycloneDX SBOM (npm run reports:sbom): license summary with OSI status
// and permissive/copyleft category, a banner for flagged licenses with the packages that declare them, and a
// filterable component list.
//
// Usage: node scripts/sbom-report.mjs <sbom.json> <report.html> [label]

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import spdxLicenses from 'spdx-license-list';

const [inputArg, outputArg, reportLabel = ''] = process.argv.slice(2);
if (!inputArg || !outputArg) {
  console.error('Usage: node scripts/sbom-report.mjs <sbom.json> <report.html> [label]');
  process.exit(1);
}
const inputPath = path.resolve(inputArg);
const outputPath = path.resolve(outputArg);
if (!fs.existsSync(inputPath)) {
  console.error(`No SBOM at ${inputPath}: run "npm run sbom" first.`);
  process.exit(1);
}

const sbom = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
/** Third-party components only: the workspace packages @abap/stryker-* and stryker-abap are the project itself. */
const components = (sbom.components ?? []).filter((c) => !isOwnPackage(c));

function isOwnPackage(component) {
  return component.group
    ? component.group === '@abap' && component.name.startsWith('stryker-')
    : component.name === 'stryker-abap';
}

/** Name as npm shows it: @scope/name for scoped packages. */
function fullName(component) {
  return component.group ? `${component.group}/${component.name}` : component.name;
}

/** One CycloneDX licenses[] entry as a label: SPDX id, free-text name or SPDX expression. */
function licenseLabel(entry) {
  if (entry.expression) return entry.expression;
  if (entry.license) return entry.license.id || entry.license.name || 'Unknown';
  return 'Unknown';
}

/** The distinct license labels of a component (cyclonedx-npm sometimes lists one license twice). */
function componentLicenses(component) {
  const licenses = component.licenses ?? [];
  return licenses.length === 0 ? ['Unknown'] : [...new Set(licenses.map(licenseLabel))];
}

// Strong copyleft (GPL, AGPL) is flagged; weak copyleft (LGPL, MPL, EPL, CDDL) only binds the covered files
// and is allowed. Hand-curated by SPDX id, as no machine-readable source exists; extend when a new license appears.
const COPYLEFT = new Set([
  'GPL-1.0',
  'GPL-1.0-only',
  'GPL-1.0-or-later',
  'GPL-2.0',
  'GPL-2.0-only',
  'GPL-2.0-or-later',
  'GPL-3.0',
  'GPL-3.0-only',
  'GPL-3.0-or-later',
  'AGPL-1.0',
  'AGPL-1.0-only',
  'AGPL-1.0-or-later',
  'AGPL-3.0',
  'AGPL-3.0-only',
  'AGPL-3.0-or-later',
]);
const WEAK_COPYLEFT = new Set([
  'LGPL-2.0',
  'LGPL-2.0-only',
  'LGPL-2.0-or-later',
  'LGPL-2.1',
  'LGPL-2.1-only',
  'LGPL-2.1-or-later',
  'LGPL-3.0',
  'LGPL-3.0-only',
  'LGPL-3.0-or-later',
  'MPL-1.0',
  'MPL-1.1',
  'MPL-2.0',
  'EPL-1.0',
  'EPL-2.0',
  'CDDL-1.0',
  'CDDL-1.1',
]);
const PERMISSIVE = new Set([
  'MIT',
  'ISC',
  '0BSD',
  'BSD',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BSD-4-Clause',
  'Apache-1.1',
  'Apache-2.0',
  'Zlib',
  'X11',
  'Unlicense',
  'BlueOak-1.0.0',
  'Python-2.0',
  'WTFPL',
  'Boost-1.0',
  'Artistic-2.0',
]);

/** Project policy: Creative Commons licenses (CC0, CC-BY, ...) are allowed and count as permissive. */
function isCreativeCommons(id) {
  return /^CC(0|-BY)/.test(id);
}

function classifySingle(id) {
  const osiApproved = Object.hasOwn(spdxLicenses, id) ? spdxLicenses[id].osiApproved : null;
  const policyApproved = isCreativeCommons(id);
  const category = policyApproved
    ? 'Permissive'
    : COPYLEFT.has(id)
      ? 'Copyleft'
      : WEAK_COPYLEFT.has(id)
        ? 'Weak Copyleft'
        : PERMISSIVE.has(id)
          ? 'Permissive'
          : 'Unknown';
  return { osiApproved, category, policyApproved };
}

const CATEGORY_RANK = { Permissive: 0, 'Weak Copyleft': 1, Copyleft: 2, Unknown: 3 };

/**
 * Classifies a label, also an SPDX "OR" expression such as "(MIT OR WTFPL)": the recipient may comply via either
 * branch, so the best alternative wins for every field.
 */
function classifyLabel(label) {
  const alternatives = label.includes(' OR ')
    ? label
        .replace(/[()]/g, '')
        .split(' OR ')
        .map((part) => part.trim())
    : [label];
  const all = alternatives.map(classifySingle);
  return {
    osiApproved: all.some((c) => c.osiApproved === true)
      ? true
      : all.every((c) => c.osiApproved === false)
        ? false
        : null,
    category: all.reduce((best, c) => (CATEGORY_RANK[c.category] < CATEGORY_RANK[best] ? c.category : best), 'Unknown'),
    policyApproved: all.some((c) => c.policyApproved),
  };
}

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const counts = new Map();
for (const component of components) {
  for (const label of componentLicenses(component)) counts.set(label, (counts.get(label) ?? 0) + 1);
}
const licenseSummary = [...counts.entries()]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([label, count]) => {
    const { osiApproved, category, policyApproved } = classifyLabel(label);
    // Conservative: an unknown OSI status counts as not approved; Creative Commons overrides both checks.
    const forbidden = !policyApproved && (osiApproved !== true || category === 'Copyleft');
    return { label, count, osiApproved, category, forbidden };
  });
const forbiddenLicenses = licenseSummary.filter((entry) => entry.forbidden);

function osiBadge(osiApproved) {
  if (osiApproved === true) return '<span class="badge badge-ok">Yes</span>';
  if (osiApproved === false) return '<span class="badge badge-bad">No</span>';
  return '<span class="badge badge-unknown">Unknown</span>';
}

function categoryBadge(category) {
  const css = { Permissive: 'ok', 'Weak Copyleft': 'warn', Copyleft: 'bad', Unknown: 'unknown' }[category];
  return `<span class="badge badge-${css}">${category}</span>`;
}

/** Name linked to the repository or homepage, if the SBOM has one. */
function nameCell(component) {
  const url = (component.externalReferences ?? []).find((ref) => ref.type === 'vcs' || ref.type === 'website')?.url;
  const name = escapeHtml(fullName(component));
  return url && /^https?:/.test(url) ? `<a href="${escapeHtml(url)}">${name}</a>` : name;
}

const licenseRows = licenseSummary
  .map(({ label, count, osiApproved, category, forbidden }) => {
    const percent = components.length > 0 ? (count / components.length) * 100 : 0;
    return `
      <tr class="${forbidden ? 'row-forbidden' : ''}">
        <td>${escapeHtml(label)}</td>
        <td class="num">${count}</td>
        <td class="bar-cell"><div class="bar-track"><div class="bar-fill" style="width: ${percent.toFixed(2)}%"></div></div>
          <span class="bar-percent">${percent.toFixed(1)}%</span></td>
        <td>${osiBadge(osiApproved)}</td>
        <td>${categoryBadge(category)}</td>
      </tr>`;
  })
  .join('');

const byName = (a, b) => fullName(a).localeCompare(fullName(b));

const forbiddenDetails = forbiddenLicenses
  .map((entry) => {
    const affected = components.filter((c) => componentLicenses(c).includes(entry.label)).sort(byName);
    const rows = affected
      .map((c) => `<tr><td>${nameCell(c)}</td><td>${escapeHtml(c.version ?? '')}</td></tr>`)
      .join('');
    return `
    <table class="forbidden-detail">
      <thead><tr><th colspan="2">${escapeHtml(entry.label)} &mdash; ${affected.length} package${affected.length === 1 ? '' : 's'}</th></tr>
      <tr><th>Package</th><th>Version</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  })
  .join('');

const banner =
  forbiddenLicenses.length > 0
    ? `<div class="banner banner-bad"><strong>${forbiddenLicenses.length} license${forbiddenLicenses.length === 1 ? '' : 's'} flagged</strong>
       (not OSI-approved and/or strong copyleft): ${forbiddenLicenses.map((e) => escapeHtml(e.label)).join(', ')}</div>${forbiddenDetails}`
    : `<div class="banner banner-ok"><strong>All ${licenseSummary.length} licenses are OSI-approved and not strong copyleft.</strong></div>`;

const componentRows = components
  .slice()
  .sort(byName)
  .map((c) => {
    const licenses = componentLicenses(c).join(', ');
    return `
      <tr data-name="${escapeHtml(fullName(c).toLowerCase())}" data-license="${escapeHtml(licenses.toLowerCase())}">
        <td>${nameCell(c)}</td><td>${escapeHtml(c.version ?? '')}</td><td>${escapeHtml(licenses)}</td>
      </tr>`;
  })
  .join('');

const projectName = sbom.metadata?.component?.name ?? 'project';
const projectVersion = sbom.metadata?.component?.version ?? '';
const titleSuffix = reportLabel ? ` (${reportLabel})` : '';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SBOM report - ${escapeHtml(projectName)}${escapeHtml(titleSuffix)}</title>
<style>
  body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; margin: 2rem; color: #1a1a1a; }
  h1 { margin-bottom: 0.25rem; }
  .meta { color: #666; margin-bottom: 2rem; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 2.5rem; }
  th, td { text-align: left; padding: 0.4rem 0.75rem; border-bottom: 1px solid #e0e0e0; }
  th { background: #f5f5f5; position: sticky; top: 0; }
  .num { text-align: right; }
  #license-summary, .banner, .forbidden-detail { max-width: 56rem; }
  .bar-cell { display: flex; align-items: center; gap: 0.5rem; }
  .bar-track { flex: 1; background: #eee; border-radius: 3px; height: 0.9rem; overflow: hidden; }
  .bar-fill { height: 100%; background: #0a6ed1; min-width: 2px; }
  .bar-percent { color: #666; font-size: 0.85rem; width: 3.5rem; text-align: right; }
  #filter { padding: 0.4rem 0.6rem; width: 20rem; margin-bottom: 0.75rem; }
  #component-count { color: #666; margin-bottom: 0.75rem; }
  .banner { padding: 0.75rem 1rem; border-radius: 4px; margin-bottom: 1.25rem; }
  .banner-bad { background: #fdecea; border: 1px solid #f3b4ad; color: #8e1e13; }
  .banner-ok { background: #e9f6ec; border: 1px solid #a9ddb3; color: #205c2c; }
  .badge { display: inline-block; padding: 0.1rem 0.5rem; border-radius: 3px; font-size: 0.8rem; font-weight: 600; }
  .badge-ok { background: #e9f6ec; color: #205c2c; }
  .badge-warn { background: #fff4e0; color: #8a5a00; }
  .badge-bad { background: #fdecea; color: #8e1e13; }
  .badge-unknown { background: #f0f0f0; color: #555; }
  .row-forbidden { background: #fff8f7; }
  .forbidden-detail { margin-top: -0.5rem; }
  .forbidden-detail th[colspan] { background: #fdecea; color: #8e1e13; }
</style>
</head>
<body>
<h1>Software Bill of Materials${reportLabel ? ` &mdash; ${escapeHtml(reportLabel)}` : ''}</h1>
<p class="meta">${escapeHtml(projectName)}${projectVersion ? ` @ ${escapeHtml(projectVersion)}` : ''} &middot;
  ${components.length} third-party components &middot; generated ${new Date().toISOString()}</p>

<h2>Licenses in use</h2>
${banner}
<table id="license-summary">
  <thead><tr><th>License</th><th class="num">Components</th><th>Share</th><th>OSI approved</th><th>Permissive / Copyleft</th></tr></thead>
  <tbody>${licenseRows}</tbody>
</table>

<h2>Components</h2>
<input id="filter" type="text" placeholder="Filter by name or license...">
<p id="component-count"></p>
<table id="components">
  <thead><tr><th>Name</th><th>Version</th><th>License(s)</th></tr></thead>
  <tbody>${componentRows}</tbody>
</table>

<script>
  const filterInput = document.getElementById('filter');
  const rows = [...document.querySelectorAll('#components tbody tr')];
  const countLabel = document.getElementById('component-count');
  function applyFilter() {
    const term = filterInput.value.trim().toLowerCase();
    let visible = 0;
    for (const row of rows) {
      const matches = !term || row.dataset.name.includes(term) || row.dataset.license.includes(term);
      row.style.display = matches ? '' : 'none';
      if (matches) visible++;
    }
    countLabel.textContent = visible + ' of ' + rows.length + ' components shown';
  }
  filterInput.addEventListener('input', applyFilter);
  applyFilter();
</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, html, 'utf8');
console.log(
  `SBOM report written to ${outputPath} (${components.length} components, ${licenseSummary.length} licenses)`,
);
