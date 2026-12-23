// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { defineConfig, type DefaultTheme } from 'vitepress';

const repo = 'https://github.com/tobiashofmann/stryker-abap';

const referenceGroups: DefaultTheme.SidebarItem[] = [
  {
    text: 'Reference',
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
    text: 'Internals',
    items: [
      { text: 'Schemata and pipeline', link: '/reference/pipeline' },
      { text: 'Rules of the mutator engine', link: '/reference/mutation-rules' },
      { text: 'Mutator mapping of the fixture', link: '/reference/mutator_mapping' },
      { text: 'Compatibility matrix', link: '/compatibility-matrix' },
      { text: 'Known issues', link: '/known-issues' },
    ],
  },
  {
    text: 'Architecture decisions',
    items: [
      { text: 'ADR-001: BooleanLiteral bridge', link: '/adr/ADR-001-bridge' },
      { text: 'ADR-002: No MCP server', link: '/adr/ADR-002-no-mcp-server' },
    ],
  },
];

// Project page https://tobiashofmann.github.io/stryker-abap/: VitePress needs the base path for its asset URLs.
// /reports/* is not built by VitePress: the workflow pages.yml adds the quality reports at deploy time,
// so the dead-link check must not try to resolve those links.
export default defineConfig({
  title: 'stryker-abap',
  lang: 'en-US',
  description: 'Mutation testing for ABAP with StrykerJS',
  base: '/stryker-abap/',
  cleanUrls: true,
  srcExclude: ['**/README.md'],
  ignoreDeadLinks: [/^\/reports\//],

  themeConfig: {
    socialLinks: [{ icon: 'github', link: repo }],
    search: { provider: 'local' },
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
      ...referenceGroups,
      { text: 'Project quality', items: [{ text: 'Quality reports', link: '/quality-reports' }] },
    ],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
    footer: { message: 'Apache-2.0 · Community project, not affiliated with the Stryker Mutator team' },
  },
});
