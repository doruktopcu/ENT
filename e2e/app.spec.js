import { readFile } from 'node:fs/promises';
import { expect, openLab, proseOf, solver, test, translate } from './fixtures.js';

const openTab = (page, t, tab) =>
  page.getByRole('navigation', { name: t('nav.sections') }).getByRole('button', { name: t(`tabs.${tab}`) }).click();

test('search finds Turkish topics whatever the case of İ', async ({ page }) => {
  const t = await openLab(page, { language: 'tr' });
  const title = t('topics.primitive_roots.title');
  for (const query of ['ilkel kök', 'İLKEL KÖK']) {
    await page.getByRole('searchbox').fill(query);
    await expect(page.getByRole('button', { name: title }).first()).toBeVisible();
  }
  await page.getByRole('button', { name: new RegExp(`${title}.+`) }).first().click();
  await expect(solver(page).getByRole('heading', { level: 3 })).toContainText(title);

  await page.getByRole('searchbox').fill('zzzz');
  await expect(page.getByText(t('noSearchResults', { query: 'zzzz' }))).toBeVisible();
});

test('a calculation can be saved, reloaded and deleted', async ({ page }) => {
  const t = await openLab(page, { topic: 'coin_problem' });
  const coins = () => solver(page).getByLabel(t('fields.coinList'));
  await coins().fill('5, 7');
  await solver(page).getByRole('button', { name: t('solvers.saveToHistory') }).click();
  await expect(solver(page).getByRole('button', { name: t('solvers.saved') })).toBeVisible();

  await coins().fill('3, 8');
  await page.reload();
  await expect(coins()).toHaveValue('6, 9, 20');

  await openTab(page, t, 'history');
  await page.getByRole('button', { name: t('history.loadProblem'), exact: true }).click();
  await expect(coins()).toHaveValue('5, 7');

  await openTab(page, t, 'history');
  await page.getByRole('button', { name: t('history.delete') }).click();
  await expect(page.getByText(t('history.empty'))).toBeVisible();
});

test('history survives export, clearing and import', async ({ page }) => {
  const t = await openLab(page, { topic: 'gcd_lcm' });
  await solver(page).getByRole('button', { name: t('solvers.saveToHistory') }).click();
  await openTab(page, t, 'settings');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: t('settings.exportHistory') }).click(),
  ]);
  const file = { name: 'history.json', mimeType: 'application/json', buffer: await readFile(await download.path()) };

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: t('history.clearAll') }).click();
  await expect(page.getByText(t('settings.historyCleared'))).toBeVisible();

  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText(t('settings.importDone', { added: 1, total: 1 }))).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText(t('settings.importDone', { added: 0, total: 1 }))).toBeVisible();

  // Hand-made files may lack ids; every entry still counts.
  const anonymous = JSON.parse(file.buffer).history.map(({ id: _id, ...entry }) => entry);
  const twoEntries = Buffer.from(JSON.stringify([...anonymous, ...anonymous]));
  await page.locator('input[type=file]').setInputFiles({ ...file, buffer: twoEntries });
  await expect(page.getByText(t('settings.importDone', { added: 2, total: 2 }))).toBeVisible();

  await page.locator('input[type=file]').setInputFiles({ ...file, buffer: Buffer.from('not json') });
  await expect(page.getByText(t('settings.importInvalidJson'))).toBeVisible();
});

test('language and theme change at once and are remembered', async ({ page }) => {
  const en = await openLab(page);
  const tr = translate('tr');
  await openTab(page, en, 'settings');
  await page.getByRole('radio', { name: 'Türkçe' }).click();
  await expect(page.getByRole('heading', { name: tr('settings.title'), level: 2 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');

  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.getByRole('radio', { name: tr('settings.dark') }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  const dark = await background();
  await page.getByRole('radio', { name: tr('settings.light') }).click();
  await expect(page.locator('html')).toHaveClass(/light/);
  await expect.poll(background).not.toBe(dark);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/light/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(tr('appTitle'));
});

for (const language of ['en', 'tr']) {
  test(`the other tabs render cleanly (${language})`, async ({ page }) => {
    const t = await openLab(page, { language });
    for (const [tab, heading] of [
      ['workbench', 'workbench.title'],
      ['history', 'history.title'],
      ['wiki', 'wiki.title'],
      ['settings', 'settings.title'],
    ]) {
      await openTab(page, t, tab);
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name: t(heading) })).toBeVisible();
      await expect(page.locator('.katex-error')).toHaveCount(0);
      const prose = await proseOf(main);
      expect(prose).not.toMatch(/\b(workbench|history|wiki|settings|legal)\.[a-z]\w+/);
      expect(prose).not.toMatch(/\{\w+\}/);
    }
  });
}
