import { expect, modeButtons, openLab, solver, test } from './fixtures.js';

/**
 * Type into a solver and read the answer off the screen. The engines have
 * their own unit tests; these check that fields and results are wired up.
 * `mode` is a label key, `fill` maps label keys to values.
 */
const CASES = [
  { topic: 'gcd_lcm', fill: { integerA: '1071', integerB: '462' }, shows: '21' },
  { topic: 'diophantine', fill: { coefficientA: '6', coefficientB: '9', constantC: '5' }, says: ['engine.gcdDoesNotDivideC', { a: 6, b: 9, d: 3, c: 5 }] },
  { topic: 'factoring', mode: 'factoring.modeRho', fill: { integerN: '8051' }, latex: '8051 = 97 \\cdot 83' },
  { topic: 'factoring', mode: 'factoring.modePMinusOne', fill: { integerN: '540143' }, latex: '540143 = 421 \\cdot 1283' },
  { topic: 'cryptography', mode: 'crypto.modeElgamal', fill: { messageNumber: '100' }, latex: '\\equiv 100 \\pmod{467}' },
  { topic: 'continued_fractions', mode: 'cf.modeSqrt', fill: { nonSquareD: '7' }, latex: '\\sqrt{7} = [2;\\, \\overline{1, 1, 1, 4}]' },
  { topic: 'continued_fractions', mode: 'cf.modeDecimal', fill: { decimalNumber: '3.14159265' }, shows: '355/113' },
  { topic: 'decimal_expansions', fill: { denominator: '13' }, says: ['solvers.expansion.repeats', { period: 6 }] },
  { topic: 'decimal_expansions', mode: 'expansion.modeFraction', fill: { repeatingNumber: '0.(81)' }, latex: 'x = \\frac{9}{11}' },
  { topic: 'factorials_binomials', fill: { integerN: '1000' }, says: ['solvers.fact.exponentHeading', { p: 5, n: 1000, e: 249 }] },
  { topic: 'factorials_binomials', mode: 'fact.modeBinomial', fill: { integerN: '3', integerK: '5' }, says: ['engine.binomialRange'] },
  { topic: 'coin_problem', fill: { coinList: '5, 7' }, says: ['solvers.coins.largest', { f: 23 }] },
  { topic: 'coin_problem', fill: { coinList: '6, 9' }, says: ['engine.coinsShareFactor', { d: 3 }] },
  { topic: 'elliptic_curves', fill: { primeP: '97', coefficientB: '3' }, says: ['solvers.ec.countHeading', { count: 100 }] },
  { topic: 'elliptic_curves', fill: { coefficientA: '0', coefficientB: '0' }, says: ['engine.curveSingular', { p: 17 }] },
];

for (const { topic, mode, fill, shows, says, latex } of CASES) {
  test(`${topic}: ${Object.values(fill).join(' / ')}`, async ({ page }) => {
    const t = await openLab(page, { topic });
    if (mode) await modeButtons(page, t).getByText(t(`solvers.${mode}`), { exact: true }).click();
    for (const [key, value] of Object.entries(fill)) {
      await solver(page).getByLabel(t(`fields.${key}`), { exact: true }).fill(value);
    }

    if (shows) await expect(solver(page).getByText(shows, { exact: true }).first()).toBeVisible();
    if (says) await expect(solver(page).getByText(t(...says), { exact: true })).toBeVisible();
    if (latex) await expect(solver(page).locator('annotation').filter({ hasText: latex }).first()).toBeAttached();
    await expect(page.locator('.katex-error')).toHaveCount(0);
  });
}
