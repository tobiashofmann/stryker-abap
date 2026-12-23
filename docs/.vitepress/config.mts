// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readdirSync } from 'node:fs';
import { defineConfig, type DefaultTheme } from 'vitepress';
import { browserLanguageScript } from './browser-language.mjs';

const repo = 'https://github.com/tobiashofmann/stryker-abap';
const base = '/stryker-abap/';

/** The pages in docs/de, as paths: '' for the home page, 'quickstart', … */
const translated = readdirSync(new URL('../de', import.meta.url))
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.replace(/\.md$/, '').replace(/^index$/, ''));

/** Reference, internals and ADRs exist in English only; the German sidebar links to them as well. */
function referenceGroups(labels: { reference: string; internals: string; adrs: string }): DefaultTheme.SidebarItem[] {
  return [
    {
      text: labels.reference,
      items: [
        { text: 'Configuration', link: '/reference/configuration' },
        { text: 'Mutators', link: '/reference/mutators' },
        { text: 'Custom rules and disable comments', link: '/reference/custom-rules' },
        { text: 'Stryker plugins and CLI', link: '/reference/stryker-plugins' },
        { text: 'Reporters', link: '/reference/reporters' },
        { text: 'Run time, cache and coverage', link: '/reference/performance' },
        { text: 'Skills for coding assistants', link: '/reference/ai-skills' },
        { text: 'Release', link: '/reference/release' },
      ],
    },
    {
      text: labels.internals,
      items: [
        { text: 'Schemata and pipeline', link: '/reference/pipeline' },
        { text: 'Rules of the mutator engine', link: '/reference/mutation-rules' },
        { text: 'Mutator mapping of the fixture', link: '/reference/mutator_mapping' },
        { text: 'Compatibility matrix', link: '/compatibility-matrix' },
        { text: 'Known issues', link: '/known-issues' },
      ],
    },
    {
      text: labels.adrs,
      items: [
        { text: 'ADR-001: BooleanLiteral bridge', link: '/adr/ADR-001-bridge' },
        { text: 'ADR-002: No MCP server', link: '/adr/ADR-002-no-mcp-server' },
      ],
    },
  ];
}

// Project page https://tobiashofmann.github.io/stryker-abap/: VitePress needs the base path for its asset URLs.
// /reports/* is not built by VitePress: the workflow pages.yml adds the quality reports at deploy time,
// so the dead-link check must not try to resolve those links.
// English is the project language (root locale); German (/de/) covers the pages for users: home, quickstart,
// reading the report and quality reports. A German browser gets these pages in German (browser-language.mts).
export default defineConfig({
  title: 'stryker-abap',
  base,
  head: [['script', {}, browserLanguageScript(base, translated)]],
  cleanUrls: true,
  srcExclude: ['**/README.md'],
  ignoreDeadLinks: [/^\/reports\//],

  themeConfig: {
    socialLinks: [{ icon: 'github', link: repo }],
    search: {
      provider: 'local',
      options: {
        locales: {
          de: {
            translations: {
              button: { buttonText: 'Suchen', buttonAriaLabel: 'Suchen' },
              modal: {
                displayDetails: 'Details anzeigen',
                resetButtonTitle: 'Suche zurücksetzen',
                backButtonTitle: 'Suche schließen',
                noResultsText: 'Keine Treffer für',
                footer: { selectText: 'auswählen', navigateText: 'navigieren', closeText: 'schließen' },
              },
            },
          },
        },
      },
    },
  },

  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      description: 'Mutation testing for ABAP with StrykerJS',
      themeConfig: {
        nav: [
          { text: 'Quickstart', link: '/quickstart' },
          { text: 'Reference', link: '/reference/configuration' },
          { text: 'ADRs', link: '/adr/ADR-001-bridge' },
          { text: 'Quality reports', link: '/quality-reports' },
        ],
        sidebar: [
          {
            text: 'Getting started',
            items: [
              { text: 'Overview', link: '/' },
              { text: 'Quickstart', link: '/quickstart' },
              { text: 'Reading the report', link: '/report' },
            ],
          },
          ...referenceGroups({ reference: 'Reference', internals: 'Internals', adrs: 'Architecture decisions' }),
          { text: 'Project quality', items: [{ text: 'Quality reports', link: '/quality-reports' }] },
        ],
        editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
        footer: { message: 'Apache-2.0 · Community project, not affiliated with the Stryker Mutator team' },
      },
    },
    de: {
      label: 'Deutsch',
      lang: 'de-DE',
      link: '/de/',
      description: 'Mutationstests für ABAP mit StrykerJS',
      themeConfig: {
        nav: [
          { text: 'Quickstart', link: '/de/quickstart' },
          { text: 'Referenz (englisch)', link: '/reference/configuration' },
          { text: 'Qualitätsberichte', link: '/de/quality-reports' },
        ],
        sidebar: [
          {
            text: 'Einstieg',
            items: [
              { text: 'Überblick', link: '/de/' },
              { text: 'Quickstart', link: '/de/quickstart' },
              { text: 'Den Bericht lesen', link: '/de/report' },
              { text: 'Qualitätsberichte', link: '/de/quality-reports' },
            ],
          },
          ...referenceGroups({
            reference: 'Referenz (englisch)',
            internals: 'Interna (englisch)',
            adrs: 'Architekturentscheidungen (englisch)',
          }),
        ],
        editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Seite auf GitHub bearbeiten' },
        outline: { label: 'Auf dieser Seite' },
        docFooter: { prev: 'Zurück', next: 'Weiter' },
        lastUpdated: { text: 'Zuletzt geändert' },
        darkModeSwitchLabel: 'Darstellung',
        sidebarMenuLabel: 'Menü',
        returnToTopLabel: 'Nach oben',
        langMenuLabel: 'Sprache wechseln',
        notFound: {
          title: 'Seite nicht gefunden',
          quote: 'Diese Seite gibt es nicht, oder nicht auf Deutsch.',
          linkText: 'Zur Startseite',
        },
        footer: { message: 'Apache-2.0 · Community-Projekt, nicht verbunden mit dem Stryker-Mutator-Team' },
      },
    },
  },
});
