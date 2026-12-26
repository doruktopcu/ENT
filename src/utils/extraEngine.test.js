import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addOnCurve,
  addPoints,
  coinProblem,
  curvePoints,
  decimalToContinued,
  digitsOf,
  elGamal,
  expandFraction,
  factorialValuation,
  fractionToContinued,
  lucasBinomial,
  multiplyOnCurve,
  multiplyPoint,
  pascalMod,
  pollardPMinusOne,
  repeatingToFraction,
  scientific,
  sqrtToContinued,
} from './extraEngine.js';
import { findOrder, gcd } from './numberTheoryEngine.js';

const show = (list) => list.map(String).join(',');

test('continued fractions rebuild the fraction exactly', () => {
  assert.equal(show(fractionToContinued('415', '93').terms), '4,2,6,7');
  assert.equal(show(fractionToContinued('-7', '3').terms), '-3,1,2');
  for (let p = -30; p <= 60; p += 1) {
    for (let q = 1; q <= 25; q += 1) {
      const r = fractionToContinued(p, q);
      const last = r.convergents.at(-1);
      assert.equal(last.h * BigInt(q), last.k * BigInt(p));
      assert.equal(last.error, '0');
      assert.ok(r.terms.slice(1).every((a) => a > 0n));
    }
  }
  assert.equal(fractionToContinued('1', '0').code, 'denominatorZero');
});

test('decimals give the familiar approximations of pi', () => {
  const list = decimalToContinued('3.14159265').convergents.map((c) => `${c.h}/${c.k}`);
  for (const f of ['22/7', '333/106', '355/113']) assert.ok(list.includes(f), f);
  assert.equal(decimalToContinued('3,5').q, 2n);
  assert.equal(decimalToContinued('3.').code, 'invalidDecimal');
});

test('square roots: period and errors', () => {
  assert.equal(show(sqrtToContinued('23').period), '1,3,1,8');
  for (const d of [2, 7, 61, 991]) {
    for (const c of sqrtToContinued(d).convergents.slice(0, 5)) {
      const real = Math.abs(Math.sqrt(d) - Number(c.h) / Number(c.k));
      const [m, e = '0'] = c.error.split(' \\times 10^');
      const parsed = Number(m) * 10 ** Number(e.replace(/[{}]/g, ''));
      assert.ok(Math.abs(parsed - real) < 0.01 * real + 1e-13, `${d}: ${parsed} vs ${real}`);
    }
  }
  assert.equal(sqrtToContinued('49').code, 'sqrtIsWhole');
});

test('scientific notation', () => {
  assert.equal(scientific(1n, 3n), '3.33 \\times 10^{-1}');
  assert.equal(scientific(9999n, 10000n), '1.00');
  assert.equal(scientific(1n, 1000n), '1.00 \\times 10^{-3}');
  assert.equal(scientific(1234n, 1n), '1.23 \\times 10^{3}');
});

test('elliptic curve points match brute force and the Hasse bound', () => {
  for (const p of [5, 7, 11, 23, 37]) {
    for (let a = 0; a < 5; a += 1) {
      for (let b = 0; b < 5; b += 1) {
        const r = curvePoints(a, b, p);
        if ((4 * a ** 3 + 27 * b * b) % p === 0) {
          assert.equal(r.code, 'curveSingular');
          continue;
        }
        let count = 1;
        for (let x = 0; x < p; x += 1) for (let y = 0; y < p; y += 1) if ((y * y - x ** 3 - a * x - b) % p === 0) count += 1;
        assert.equal(Number(r.order), count);
        assert.ok(r.order >= r.hasse.low && r.order <= r.hasse.high);
      }
    }
  }
  assert.equal(curvePoints(1, 1, 15).code, 'curveNeedsPrime');
});

test('elliptic curve addition is an associative group law', () => {
  const curve = curvePoints(1, 6, 11);
  const all = [null, ...curve.points];
  const add = (P, Q) => addPoints(curve, P, Q).sum;
  const key = (P) => (P ? `${P.x},${P.y}` : 'O');
  const known = new Set(all.map(key));
  for (const P of all) {
    assert.equal(multiplyPoint(curve, curve.order, P), null);
    for (const Q of all) {
      assert.ok(known.has(key(add(P, Q))));
      assert.equal(key(add(P, Q)), key(add(Q, P)));
      for (const R of all) assert.equal(key(add(add(P, Q), R)), key(add(P, add(Q, R))));
    }
  }
});

test('the textbook curve y² = x³ + 2x + 2 mod 17', () => {
  const double = addOnCurve(2, 2, 17, 5, 1, 5, 1);
  assert.deepEqual(double.sum, { x: 6n, y: 3n });
  assert.equal(double.kind, 'tangent');
  assert.equal(addOnCurve(2, 2, 17, 5, 1, 5, 16).sum, null);
  assert.equal(addOnCurve(2, 2, 17, 5, 2, 5, 1).code, 'pointNotOnCurve');
  const multiple = multiplyOnCurve(2, 2, 17, 5, 1, 19);
  assert.equal(multiple.result, null);
  assert.equal(multiple.order, 19);
  assert.equal(multiple.multiples.length, 19);
});

test('Legendre and Kummer agree with the actual numbers', () => {
  const factorial = (n) => (n < 2n ? 1n : n * factorial(n - 1n));
  const valuation = (v, p) => {
    let e = 0;
    for (let x = v; x % p === 0n; x /= p) e += 1;
    return e;
  };
  for (const p of [2n, 3n, 5n, 7n]) {
    for (let n = 0n; n <= 40n; n += 1n) {
      const r = factorialValuation(n, p);
      assert.equal(Number(r.exponent), valuation(factorial(n), p));
      assert.equal(r.exponent * (p - 1n), n - r.digitSum);
      assert.equal(Number(r.trailingZeros), /0*$/.exec(factorial(n).toString())[0].length);
      for (let k = 0n; k <= n; k += 1n) {
        const c = factorial(n) / (factorial(k) * factorial(n - k));
        const l = lucasBinomial(n, k, p);
        assert.equal(l.value, c % p);
        assert.equal(l.carries, valuation(c, p));
        if (n < 20n) assert.equal(BigInt(pascalMod(Number(p), 20)[Number(n)][Number(k)]), c % p);
      }
    }
  }
  assert.equal(lucasBinomial(3, 5, 7).code, 'binomialRange');
  assert.equal(show(digitsOf(0n, 2n)), '0');
});

test('expansions: value, preperiod and period', () => {
  assert.equal(expandFraction(1, 6).plain, '0.1(6)');
  assert.equal(expandFraction(-1, 8).plain, '-0.125');
  assert.equal(expandFraction(6, 3).plain, '2');
  assert.equal(expandFraction(1, 3, 2).plain, '0.(01)');
  assert.equal(expandFraction(1, 7).fullPeriod, true);
  for (const base of [2, 10, 12]) {
    for (let b = 1; b <= 120; b += 1) {
      const r = expandFraction(1, b, base);
      if (r.terminates) assert.equal(BigInt(base) ** BigInt(r.preperiod) % BigInt(b), 0n);
      else assert.equal(BigInt(r.period), findOrder(BigInt(base), r.core).order);
      if (base === 10) {
        const back = repeatingToFraction(r.plain);
        if (!r.truncated) assert.equal(`${back.numerator}/${back.denominator}`, `1/${b}`);
      }
    }
  }
  assert.equal(expandFraction(1, 1000003, 10).ok, false);
  assert.equal(repeatingToFraction('0.(9)').latex, '1');
  assert.equal(repeatingToFraction('-0.1(6)').latex, '-\\frac{1}{6}');
  assert.equal(repeatingToFraction('0.(').code, 'invalidRepeating');
});

test('coin problem matches brute force', () => {
  const lists = [];
  for (let a = 1; a <= 12; a += 1) for (let b = a; b <= 14; b += 1) for (const c of [b, b + 1, b + 5]) lists.push([a, b, c]);
  lists.push([6, 9, 20], [6, 10, 15], [12, 18, 27, 40]);
  for (const coins of lists) {
    const r = coinProblem(coins.join(', '), 43);
    if (coins.reduce((g, c) => gcd(BigInt(g), BigInt(c)).gcd, 0n) !== 1n) {
      assert.equal(r.code, 'coinsShareFactor');
      continue;
    }
    const reach = [true];
    for (let n = 1; n <= 500; n += 1) reach[n] = coins.some((c) => c <= n && reach[n - c]);
    assert.equal(r.frobenius, reach.lastIndexOf(false), coins.join());
    assert.equal(r.gaps, reach.filter((x) => !x).length);
    for (let n = 0; n <= 200; n += 1) {
      const t = coinProblem(coins.join(' '), n);
      assert.equal(t.payable, reach[n]);
      if (t.payable) {
        assert.equal(t.payment.reduce((s, x) => s + x.count * BigInt(x.coin), 0n), BigInt(n));
        assert.ok(t.payment.every((x) => x.count > 0n));
      }
    }
  }
  assert.equal(coinProblem('6, 9, 20', 43).frobenius, 43);
});

test('ElGamal round trip', () => {
  for (let m = 1n; m < 47n; m += 5n) for (let k = 1n; k < 46n; k += 7n) assert.equal(elGamal({ p: 47, g: 5, x: 13, k, m }).recovered, m);
  assert.equal(elGamal({ p: 47, g: 5, x: 46, k: 1, m: 3 }).code, 'elgamalSecretRange');
  assert.equal(elGamal({ p: 47, g: 5, x: 3, k: 1, m: 47 }).code, 'elgamalMessageRange');
});

test('Pollard p − 1 finds primes with smooth p − 1', () => {
  const r = pollardPMinusOne('540143', '10');
  assert.equal(r.factor, 421n);
  assert.equal(r.j, 7n);
  assert.equal(r.factor * r.cofactor, 540143n);
  assert.equal(r.smooth.factorString, '2^{2} \\cdot 3 \\cdot 5 \\cdot 7');
  assert.equal(pollardPMinusOne('540143', '5').found, false);
  assert.equal(pollardPMinusOne('101', '5').code, 'rhoNeedsComposite');
  for (let n = 9n; n < 1500n; n += 2n) {
    const s = pollardPMinusOne(n, 40);
    if (s.ok && s.found) assert.ok(s.factor > 1n && s.factor < n && n % s.factor === 0n);
  }
});
