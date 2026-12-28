import { TOPICS } from '../src/config/topics.js';
import { expect, modeButtons, openLab, proseOf, solver, test } from './fixtures.js';

/** Solvers that must draw at least one graph with their default inputs. */
const WITH_GRAPH = new Set([
  'gcd_lcm',
  'diophantine',
  'prime_factor',
  'mod_exp',
  'quadratic_residue',
  'primitive_roots',
  'factoring',
  'sums_of_squares',
  'pell_curves',
  'prime_distribution',
  'continued_fractions',
  'decimal_expansions',
  'factorials_binomials',
  'coin_problem',
  'elliptic_curves',
]);

const UNTRANSLATED_KEY = /\b(solvers|fields|graphs|engine|steps|topics|insights)\.\w+/;

for (const language of ['en', 'tr']) {
  for (const { id } of TOPICS) {
    test(`${id} works in every mode (${language})`, async ({ page }) => {
      const t = await openLab(page, { language, topic: id });
      await expect(solver(page).getByRole('heading', { level: 3 })).toContainText(t(`topics.${id}.title`));

      const modes = modeButtons(page, t);
      const count = await modes.count();
      let graphs = 0;

      for (let i = 0; i < Math.max(count, 1); i += 1) {
        const name = count ? await modes.nth(i).innerText() : 'only mode';
        await test.step(name, async () => {
          if (count) {
            await modes.nth(i).click();
            await expect(modes.nth(i)).toHaveAttribute('aria-pressed', 'true');
          }

          // Defaults are worked examples, so each must produce a result.
          await expect(solver(page).getByText(t('solvers.invalidInputTitle'))).toHaveCount(0);
          await expect(solver(page).locator('.glass-panel').nth(1)).toBeVisible();
          await expect(page.locator('.katex-error')).toHaveCount(0);

          const prose = await proseOf(solver(page));
          expect(prose).not.toMatch(UNTRANSLATED_KEY);
          expect(prose, 'unfilled placeholder').not.toMatch(/\{\w+\}/);
          expect(prose).not.toMatch(/\b(undefined|NaN|null)\b|\[object/);
          if (language === 'tr') expect(prose, 'English left in Turkish').not.toMatch(/\b(the|and|with|is|are|of)\b/);

          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          );
          expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(0);
          graphs += await solver(page).locator('figure').count();
        });
      }

      expect(graphs > 0, 'draws a graph').toBe(WITH_GRAPH.has(id));
    });
  }
}
