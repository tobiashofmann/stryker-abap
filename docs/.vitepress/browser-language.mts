// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/**
 * Script for the head of every page: shows visitors with a German browser the German version of a page. VitePress
 * leaves this to the server (`Accept-Language`), but GitHub Pages cannot redirect by language.
 *
 * English is the default: only the paths in `translated` (relative to the English root, '' = home) have a German
 * version, and links to /de/ are never redirected. A click on a page in one of the two languages, also in the language
 * menu, is remembered and wins over the browser from then on.
 */
export function browserLanguageScript(base: string, translated: readonly string[]): string {
  return `(${script.toString()})(${JSON.stringify(base)}, ${JSON.stringify(translated)})`;
}

/** Runs in the browser, so it must not use anything from outside. */
function script(base: string, translated: readonly string[]): void {
  const KEY = 'stryker-abap-language';
  const pageOf = (path: string): { language: string; page: string } | undefined => {
    if (!path.startsWith(base)) return undefined;
    const rest = path.slice(base.length).replace(/(^|\/)index(\.html)?$|\.html$/, '$1');
    const german = rest === 'de' || rest.startsWith('de/');
    const page = german ? rest.slice(3) : rest;
    return translated.includes(page) ? { language: german ? 'de' : 'en', page } : undefined;
  };
  // Without storage (blocked by the browser) the browser's language decides every time
  const read = (): string | null => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };

  document.addEventListener(
    'click',
    (event) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const target = link && link.origin === location.origin ? pageOf(link.pathname) : undefined;
      if (!target) return;
      try {
        localStorage.setItem(KEY, target.language);
      } catch {
        // The choice is not remembered
      }
    },
    true,
  );

  const preferred = navigator.languages.map((tag) => tag.slice(0, 2).toLowerCase()).find((l) => l === 'de' || l === 'en');
  const here = pageOf(location.pathname);
  if (here?.language === 'en' && (read() ?? preferred) === 'de') {
    location.replace(`${base}de/${here.page}${location.search}${location.hash}`);
  }
}
