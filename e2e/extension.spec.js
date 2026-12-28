import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { chromium, expect, test } from '@playwright/test';
import { TOPICS } from '../src/config/topics.js';
import { translate } from './fixtures.js';

const EXTENSION = realpathSync('dist-e2e');

/** Chrome derives an unpacked extension's id from its path. */
const extensionId = [...createHash('sha256').update(EXTENSION).digest('hex').slice(0, 32)]
  .map((digit) => String.fromCharCode(97 + parseInt(digit, 16)))
  .join('');

test('loads as a real Chrome extension', async () => {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  try {
    const t = translate('en');
    const problems = [];
    context.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    context.on('weberror', (error) => problems.push(String(error.error())));

    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(popup.getByText(t('solverListHeading', { count: TOPICS.length }))).toBeVisible();

    const manifest = await popup.evaluate(() => chrome.runtime.getManifest());
    expect(manifest.permissions ?? []).toEqual([]);
    expect(manifest.host_permissions ?? []).toEqual([]);
    await expect(popup.getByRole('contentinfo')).toContainText(`v${manifest.version}`);

    await popup.getByRole('button', { name: t('topics.coin_problem.title') }).click();
    await popup.getByLabel(t('fields.coinList')).fill('5, 7');
    await expect(popup.getByText(t('solvers.coins.largest', { f: 23 }))).toBeVisible();

    const [full] = await Promise.all([
      context.waitForEvent('page'),
      popup.getByTitle(t('labFullViewTitle')).click(),
    ]);
    await expect(full).toHaveURL(`chrome-extension://${extensionId}/index.html`);
    await expect(full.getByRole('heading', { level: 1 })).toHaveText(t('appTitle'));
    expect(problems).toEqual([]);
  } finally {
    await context.close();
  }
});
