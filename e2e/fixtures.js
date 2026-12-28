import { test as base, expect } from '@playwright/test';
import { translations } from '../src/i18n/translations.js';

export { expect };

/** The app's own translation lookup, so tests follow wording changes. */
export const translate = (language) => (path, vars = {}) =>
  path
    .split('.')
    .reduce((node, key) => node[key], translations[language])
    .replace(/\{(\w+)\}/g, (match, name) => vars[name] ?? match);

/**
 * Every test fails on a console error, an uncaught exception, or a request
 * leaving the app: the store listing promises there are none.
 */
export const test = base.extend({
  page: async ({ page, baseURL }, runTest) => {
    const problems = [];
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('pageerror', (error) => problems.push(String(error)));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith(baseURL) && !/^(data|blob):/.test(url)) problems.push(`external request: ${url}`);
    });
    await runTest(page);
    expect(problems).toEqual([]);
  },
});

/** Open the lab in a language, optionally straight on one solver. */
export async function openLab(page, { language = 'en', topic, path = '/' } = {}) {
  await page.addInitScript(
    ([lang, startupSolver]) => {
      // Only seed the first load, so tests can reload and see what persisted.
      if (localStorage.getItem('ent_language')) return;
      localStorage.setItem('ent_language', lang);
      if (startupSolver) localStorage.setItem('ent_settings', JSON.stringify({ startupSolver }));
    },
    [language, topic]
  );
  await page.goto(path);
  await expect(solver(page)).toBeVisible();
  return translate(language);
}

export const solver = (page) => page.locator('.solver-anchor');

/** The buttons that switch a solver between its modes; empty if it has one. */
export const modeButtons = (page, t) =>
  solver(page).getByRole('group', { name: t('solvers.modeLabel'), exact: true }).getByRole('button');

/** Visible words, without the formulas (whose LaTeX source is full of braces). */
export const proseOf = (locator) =>
  locator.evaluate((node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('.katex').forEach((formula) => formula.remove());
    const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    const parts = [];
    while (walker.nextNode()) parts.push(walker.currentNode.data);
    return parts.join(' ');
  });
