/**
 * Continued fractions, elliptic curves mod p, factorials and binomials,
 * repeating expansions, the coin problem, ElGamal and Pollard's p − 1.
 *
 * Standard algorithms, not taken from Crisman's book. Same contract as
 * numberTheoryEngine.js: `{ ok, code, vars }` records and language-neutral
 * LaTeX, never prose.
 */
import {
  abs,
  extGCD,
  gcd,
  integerSqrt,
  isPerfectSquare,
  isPrime,
  mod,
  modPow,
  parseBigInt,
  primeFactorization,
} from './numberTheoryEngine.js';

/** Longest input the digit-by-digit routines accept. */
export const INPUT_DIGIT_LIMIT = 200;
export const CONVERGENT_LIMIT = 40;
export const CURVE_LIST_LIMIT = 2_000n;
export const LUCAS_PRIME_LIMIT = 100_000n;
export const EXPANSION_DIGIT_LIMIT = 100_000;
export const SMALLEST_COIN_LIMIT = 100_000;
export const COIN_LIMIT = 1_000_000;
export const COIN_COUNT_LIMIT = 10;
export const SMOOTH_BOUND_LIMIT = 20_000n;

const fail = (code, vars) => ({ ok: false, code, vars });
const tooLong = (...values) => values.some((v) => abs(v).toString().length > INPUT_DIGIT_LIMIT);
const TOO_LONG = () => fail('inputTooLong', { max: INPUT_DIGIT_LIMIT });

/** a⁻¹ mod m, or null when there is none. */
function inverseOf(a, m) {
  const { gcd: d, u } = extGCD(mod(a, m), m);
  return d === 1n ? mod(u, m) : null;
}

/* ==========================================================================
 * Continued fractions
 * ========================================================================== */

/** num / den > 0 as "1.23 × 10⁻⁵" in LaTeX; plain "0" when num = 0. */
export function scientific(num, den) {
  if (num === 0n) return '0';
  let exponent = num.toString().length - den.toString().length;
  const scaled = (e) => (e >= 0 ? [num, den * 10n ** BigInt(e)] : [num * 10n ** BigInt(-e), den]);
  let [a, b] = scaled(exponent);
  if (a < b) {
    exponent -= 1;
    [a, b] = scaled(exponent);
  }
  let digits = (a * 100n + b / 2n) / b;
  if (digits >= 1000n) {
    digits /= 10n;
    exponent += 1;
  }
  const text = `${digits / 100n}.${(digits % 100n).toString().padStart(2, '0')}`;
  return exponent === 0 ? text : `${text} \\times 10^{${exponent}}`;
}

function convergentsOf(terms) {
  let [h0, h1] = [0n, 1n];
  let [k0, k1] = [1n, 0n];
  return terms.map((a, index) => {
    [h0, h1] = [h1, a * h1 + h0];
    [k0, k1] = [k1, a * k1 + k0];
    return { index, a, h: h1, k: k1 };
  });
}

/** "3.1416" → 31416/10000; null when it is not a plain decimal. */
export function parseDecimal(raw) {
  const match = /^([+-]?)(\d+)(?:[.,](\d+))?$/.exec(String(raw ?? '').trim());
  if (!match) return null;
  const [, minus, whole, fraction = ''] = match;
  const value = BigInt(whole + fraction);
  return { p: minus === '-' ? -value : value, q: 10n ** BigInt(fraction.length) };
}

/** p/q = [a₀; a₁, …, aₙ] — the quotients of Euclid's algorithm. */
export function fractionToContinued(pRaw, qRaw) {
  let p = parseBigInt(pRaw);
  let q = parseBigInt(qRaw);
  if (p === null || q === null) return fail('invalidInput');
  if (q === 0n) return fail('denominatorZero');
  if (tooLong(p, q)) return TOO_LONG();
  if (q < 0n) [p, q] = [-p, -q];
  const d = gcd(p, q).gcd;
  [p, q] = [p / d, q / d];

  const terms = [];
  let [r, s] = [p, q];
  while (s !== 0n) {
    const next = mod(r, s);
    terms.push((r - next) / s);
    [r, s] = [s, next];
  }

  const convergents = convergentsOf(terms.slice(0, CONVERGENT_LIMIT)).map((c) => ({
    ...c,
    error: scientific(abs(p * c.k - q * c.h), q * c.k),
  }));
  const shown = terms.slice(0, CONVERGENT_LIMIT);
  const tail = terms.length > shown.length ? ', \\dots' : '';
  return {
    ok: true,
    kind: 'fraction',
    p,
    q,
    terms,
    convergents,
    truncated: terms.length > shown.length,
    latex: `\\frac{${p}}{${q}} = [${shown[0]}${shown.length > 1 ? `;\\, ${shown.slice(1).join(', ')}` : ''}${tail}]`,
  };
}

export function decimalToContinued(raw) {
  const parsed = parseDecimal(raw);
  return parsed ? fractionToContinued(parsed.p, parsed.q) : fail('invalidDecimal');
}

/** √d = [a₀; a₁, …, a_L repeating], with d not a square. */
export function sqrtToContinued(dRaw, { count = 12, periodLimit = 20_000 } = {}) {
  const d = parseBigInt(dRaw);
  if (d === null) return fail('invalidInput');
  if (d < 2n) return fail('pellNeedsD');
  if (tooLong(d)) return TOO_LONG();
  if (isPerfectSquare(d).isSquare) return fail('sqrtIsWhole', { d });

  const a0 = integerSqrt(d);
  const period = [];
  let [m, q, a] = [0n, 1n, a0];
  do {
    m = q * a - m;
    q = (d - m * m) / q;
    a = (a0 + m) / q;
    period.push(a);
    if (period.length > periodLimit) return fail('pellPeriodTooLong', { max: periodLimit });
  } while (a !== 2n * a0);

  const terms = Array.from({ length: count }, (_, i) => (i === 0 ? a0 : period[(i - 1) % period.length]));
  // |√d − h/k| = |dk² − h²| / (k(h + k√d)), with √ taken to 20 extra digits.
  const scale = 10n ** 20n;
  const convergents = convergentsOf(terms).map((c) => ({
    ...c,
    error: scientific(
      abs(d * c.k * c.k - c.h * c.h) * scale,
      c.k * (c.h * scale + integerSqrt(d * c.k * c.k * scale * scale))
    ),
  }));
  const shown = period.slice(0, CONVERGENT_LIMIT);
  const tail = period.length > shown.length ? ', \\dots' : '';
  return {
    ok: true,
    kind: 'sqrt',
    d,
    period,
    convergents,
    truncated: period.length > shown.length,
    latex: `\\sqrt{${d}} = [${a0};\\, \\overline{${shown.join(', ')}${tail}}]`,
  };
}

/* ==========================================================================
 * Elliptic curves y² = x³ + ax + b over the integers mod p
 * ========================================================================== */

/** The point at infinity is `null` throughout. */
export const pointLatex = (P) => (P === null ? '\\mathcal{O}' : `(${P.x}, ${P.y})`);

export function parseCurve(aRaw, bRaw, pRaw) {
  const a = parseBigInt(aRaw);
  const b = parseBigInt(bRaw);
  const p = parseBigInt(pRaw);
  if (a === null || b === null || p === null) return fail('invalidInput');
  if (tooLong(a, b, p)) return TOO_LONG();
  if (p < 5n || !isPrime(p)) return fail('curveNeedsPrime', { p });
  const discriminant = mod(4n * a ** 3n + 27n * b * b, p);
  if (discriminant === 0n) return fail('curveSingular', { p });
  return { ok: true, a: mod(a, p), b: mod(b, p), p, discriminant };
}

const onCurve = ({ a, b, p }, { x, y }) => mod(y * y - (x * x * x + a * x + b), p) === 0n;

function parsePoint(curve, xRaw, yRaw) {
  const x = parseBigInt(xRaw);
  const y = parseBigInt(yRaw);
  if (x === null || y === null) return fail('invalidInput');
  const point = { x: mod(x, curve.p), y: mod(y, curve.p) };
  return onCurve(curve, point) ? { ok: true, point } : fail('pointNotOnCurve', { x, y });
}

/** P + Q by the chord-and-tangent rule; also returns the slope used. */
export function addPoints({ a, p }, P, Q) {
  if (P === null) return { sum: Q, kind: 'identity' };
  if (Q === null) return { sum: P, kind: 'identity' };
  if (P.x === Q.x && mod(P.y + Q.y, p) === 0n) return { sum: null, kind: 'vertical' };
  const double = P.x === Q.x;
  const top = mod(double ? 3n * P.x * P.x + a : Q.y - P.y, p);
  const bottom = mod(double ? 2n * P.y : Q.x - P.x, p);
  const slope = mod(top * inverseOf(bottom, p), p);
  const x = mod(slope * slope - P.x - Q.x, p);
  return { sum: { x, y: mod(slope * (P.x - x) - P.y, p) }, kind: double ? 'tangent' : 'chord', top, bottom, slope };
}

export function multiplyPoint(curve, k, P) {
  let result = null;
  let base = P;
  for (let e = k; e > 0n; e >>= 1n) {
    if (e & 1n) result = addPoints(curve, result, base).sum;
    base = addPoints(curve, base, base).sum;
  }
  return result;
}

/** Every point, found by matching x³ + ax + b with a table of squares. */
export function curvePoints(aRaw, bRaw, pRaw) {
  const curve = parseCurve(aRaw, bRaw, pRaw);
  if (!curve.ok) return curve;
  const { a, b, p } = curve;
  if (p > CURVE_LIST_LIMIT) return fail('curveTooLarge', { max: CURVE_LIST_LIMIT });

  const rootsOf = new Map();
  for (let y = 0n; y < p; y += 1n) {
    const square = (y * y) % p;
    rootsOf.set(square, [...(rootsOf.get(square) ?? []), y]);
  }
  const points = [];
  for (let x = 0n; x < p; x += 1n) {
    for (const y of rootsOf.get(mod(x * x * x + a * x + b, p)) ?? []) points.push({ x, y });
  }
  const order = BigInt(points.length) + 1n;
  const width = integerSqrt(4n * p);
  return { ...curve, points, order, hasse: { low: p + 1n - width, high: p + 1n + width } };
}

export function addOnCurve(aRaw, bRaw, pRaw, x1, y1, x2, y2) {
  const curve = parseCurve(aRaw, bRaw, pRaw);
  if (!curve.ok) return curve;
  const first = parsePoint(curve, x1, y1);
  if (!first.ok) return first;
  const second = parsePoint(curve, x2, y2);
  if (!second.ok) return second;
  const [P, Q] = [first.point, second.point];
  const { p } = curve;
  const { sum, kind, top, bottom, slope } = addPoints(curve, P, Q);

  const steps =
    kind === 'vertical'
      ? [{ key: 'curve.vertical', latex: `${P.y} + ${Q.y} \\equiv 0 \\pmod{${p}} \\implies P + Q = \\mathcal{O}` }]
      : [
          {
            key: `curve.${kind}`,
            latex: `\\lambda \\equiv ${kind === 'tangent' ? '\\frac{3x_1^2 + a}{2y_1}' : '\\frac{y_2 - y_1}{x_2 - x_1}'} \\equiv ${top} \\cdot ${bottom}^{-1} \\equiv ${slope} \\pmod{${p}}`,
          },
          { key: 'curve.third', latex: `x_3 \\equiv \\lambda^2 - x_1 - x_2 \\equiv ${sum.x} \\pmod{${p}}` },
          { key: 'curve.reflect', latex: `y_3 \\equiv \\lambda(x_1 - x_3) - y_1 \\equiv ${sum.y} \\pmod{${p}}` },
        ];
  return { ...curve, P, Q, sum, kind, steps, latex: `${pointLatex(P)} + ${pointLatex(Q)} = ${pointLatex(sum)}` };
}

/** kP by double-and-add, plus P, 2P, 3P, … up to 𝒪 when that is short. */
export function multiplyOnCurve(aRaw, bRaw, pRaw, xRaw, yRaw, kRaw, { listLimit = 60 } = {}) {
  const curve = parseCurve(aRaw, bRaw, pRaw);
  if (!curve.ok) return curve;
  const parsed = parsePoint(curve, xRaw, yRaw);
  if (!parsed.ok) return parsed;
  const k = parseBigInt(kRaw);
  if (k === null) return fail('invalidInput');
  if (k < 1n) return fail('multiplierMustBePositive');
  if (tooLong(k)) return TOO_LONG();

  const P = parsed.point;
  const result = multiplyPoint(curve, k, P);
  const multiples = [];
  let order = null;
  // The order is at most p + 1 + 2√p, so for listed curves this always ends.
  const reach = curve.p <= CURVE_LIST_LIMIT ? 3 * Number(CURVE_LIST_LIMIT) : listLimit;
  let current = P;
  for (let i = 1; i <= reach; i += 1) {
    if (multiples.length < listLimit) multiples.push({ k: i, point: current });
    if (current === null) {
      order = i;
      break;
    }
    current = addPoints(curve, current, P).sum;
  }
  return { ...curve, P, k, result, order, multiples, latex: `${k} \\cdot ${pointLatex(P)} = ${pointLatex(result)}` };
}

/* ==========================================================================
 * Factorials and binomial coefficients
 * ========================================================================== */

/** Digits of n ≥ 0 in the given base, least significant first. */
export function digitsOf(n, base) {
  const digits = [];
  let rest = n;
  do {
    digits.push(rest % base);
    rest /= base;
  } while (rest > 0n);
  return digits;
}

/** Legendre: v_p(n!) = Σ ⌊n/pⁱ⌋ = (n − s_p(n)) / (p − 1). */
export function factorialValuation(nRaw, pRaw) {
  const n = parseBigInt(nRaw);
  const p = parseBigInt(pRaw);
  if (n === null || p === null) return fail('invalidInput');
  if (n < 0n) return fail('requiresNonNegative');
  if (tooLong(n, p)) return TOO_LONG();
  if (!isPrime(p)) return fail('requiresPrimeModulus', { p });

  const legendre = (prime) => {
    const rows = [];
    for (let power = prime, i = 1; power <= n; power *= prime, i += 1) rows.push({ i, power, count: n / power });
    return { rows, total: rows.reduce((sum, row) => sum + row.count, 0n) };
  };
  const { rows, total } = legendre(p);
  const digits = digitsOf(n, p);
  const digitSum = digits.reduce((sum, digit) => sum + digit, 0n);
  return {
    ok: true,
    n,
    p,
    rows,
    exponent: total,
    digits,
    digitSum,
    trailingZeros: legendre(5n).total,
    latex: `v_{${p}}(${n}!) = \\sum_{i \\ge 1} \\left\\lfloor \\frac{${n}}{${p}^i} \\right\\rfloor = ${total}`,
    digitLatex: `\\frac{n - s_p(n)}{p - 1} = \\frac{${n} - ${digitSum}}{${p - 1n}} = ${total}`,
  };
}

/** C(n, k) mod p for 0 ≤ k ≤ n < p. */
function smallBinomial(n, k, p) {
  if (k > n) return 0n;
  const m = k < n - k ? k : n - k;
  let [top, bottom] = [1n, 1n];
  for (let i = 1n; i <= m; i += 1n) {
    top = (top * (n - m + i)) % p;
    bottom = (bottom * i) % p;
  }
  return (top * inverseOf(bottom, p)) % p;
}

/** C(n, k) mod p by Lucas; v_p(C(n, k)) by Kummer's count of carries. */
export function lucasBinomial(nRaw, kRaw, pRaw) {
  const n = parseBigInt(nRaw);
  const k = parseBigInt(kRaw);
  const p = parseBigInt(pRaw);
  if (n === null || k === null || p === null) return fail('invalidInput');
  if (k < 0n || k > n) return fail('binomialRange');
  if (tooLong(n)) return TOO_LONG();
  if (!isPrime(p)) return fail('requiresPrimeModulus', { p });
  if (p > LUCAS_PRIME_LIMIT) return fail('primeTooLarge', { max: LUCAS_PRIME_LIMIT });

  const nDigits = digitsOf(n, p);
  const kDigits = digitsOf(k, p);
  const restDigits = digitsOf(n - k, p);
  let carry = 0n;
  let carries = 0;
  const rows = nDigits.map((nDigit, i) => {
    const kDigit = kDigits[i] ?? 0n;
    carry = kDigit + (restDigits[i] ?? 0n) + carry >= p ? 1n : 0n;
    if (carry) carries += 1;
    return { i, nDigit, kDigit, value: smallBinomial(nDigit, kDigit, p), carry: carry === 1n };
  });
  const value = rows.reduce((product, row) => (product * row.value) % p, 1n);
  const product = [...rows].reverse().map((row) => `\\binom{${row.nDigit}}{${row.kDigit}}`);
  const shown = product.length > 12 ? [...product.slice(0, 12), '\\cdots'] : product;
  return {
    ok: true,
    n,
    k,
    p,
    rows,
    value,
    carries,
    latex: `\\binom{${n}}{${k}} \\equiv ${shown.join('')} \\equiv ${value} \\pmod{${p}}`,
  };
}

/** The first `size` rows of Pascal's triangle mod p. */
export function pascalMod(p, size) {
  const rows = [[1]];
  while (rows.length < size) {
    const last = rows[rows.length - 1];
    rows.push([1, ...last.slice(1).map((v, i) => (v + last[i]) % p), 1]);
  }
  return rows.map((row) => row.map((v) => v % p));
}

/* ==========================================================================
 * Repeating expansions
 * ========================================================================== */

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

/** a/b in a base from 2 to 36: long division until a remainder repeats. */
export function expandFraction(aRaw, bRaw, baseRaw = 10, { rowLimit = 60 } = {}) {
  let a = parseBigInt(aRaw);
  let b = parseBigInt(bRaw);
  const base = parseBigInt(baseRaw);
  if (a === null || b === null || base === null) return fail('invalidInput');
  if (b === 0n) return fail('denominatorZero');
  if (base < 2n || base > 36n) return fail('baseRange');
  if (tooLong(a, b)) return TOO_LONG();
  const negative = a < 0n !== b < 0n && a !== 0n;
  [a, b] = [abs(a), abs(b)];
  const d = gcd(a, b).gcd;
  [a, b] = [a / d, b / d];

  // Primes shared with the base only delay the period; the rest cause it.
  let core = b;
  let preperiod = 0;
  for (let g = gcd(core, base).gcd; g !== 1n; g = gcd(core, base).gcd) {
    core /= g;
    preperiod += 1;
  }

  let r = a % b;
  const digits = [];
  const remainders = [];
  const step = () => {
    if (remainders.length < rowLimit) remainders.push(r);
    digits.push(DIGITS[Number((r * base) / b)]);
    r = (r * base) % b;
  };
  for (let i = 0; i < preperiod; i += 1) step();
  const terminates = core === 1n;
  let period = 0;
  if (!terminates) {
    const start = r;
    do {
      step();
      period += 1;
    } while (r !== start && period < EXPANSION_DIGIT_LIMIT);
    if (r !== start) return fail('periodTooLong', { max: EXPANSION_DIGIT_LIMIT });
  }

  const text = digits.join('');
  const shown = 120;
  const fixed = text.slice(0, preperiod);
  const repeating = text.slice(preperiod);
  const wholeText = `${negative ? '-' : ''}${(a / b).toString(Number(base))}`;
  const fits = text.length <= shown;
  const point = text.length > 0 ? '.' : '';
  const plain = fits
    ? `${wholeText}${point}${fixed}${repeating && `(${repeating})`}`
    : `${wholeText}.${text.slice(0, shown)}…`;
  const letters = (s) => (s ? `\\mathtt{${s}}` : '');
  const subscript = base === 10n ? '' : `_{${base}}`;
  return {
    ok: true,
    a: negative ? -a : a,
    b,
    base,
    terminates,
    preperiod,
    period,
    core,
    remainders,
    digits: text,
    plain,
    truncated: !fits,
    // A prime b whose period is b − 1 has the base as a primitive root.
    fullPeriod: !terminates && isPrime(b) && BigInt(period) === b - 1n,
    isPrimeDenominator: isPrime(b),
    latex:
      text.length <= 40
        ? `\\frac{${negative ? -a : a}}{${b}} = ${letters(`${wholeText}${point}${fixed}`)}${repeating && `\\overline{${letters(repeating)}}`}${subscript}`
        : null,
  };
}

/** "0.1(6)" → 1/6. */
export function repeatingToFraction(raw) {
  const match = /^([+-]?)(\d+)(?:[.,](\d*)(?:\((\d+)\))?)?$/.exec(String(raw ?? '').trim());
  if (!match) return fail('invalidRepeating');
  const [, minus, whole, fixed = '', repeat = ''] = match;
  if (whole.length + fixed.length + repeat.length > INPUT_DIGIT_LIMIT) return TOO_LONG();

  const shift = 10n ** BigInt(fixed.length);
  const nines = repeat ? 10n ** BigInt(repeat.length) - 1n : 1n;
  const start = BigInt(whole + fixed);
  const top = repeat ? BigInt(whole + fixed + repeat) - start : start;
  const bottom = shift * nines;
  const d = gcd(top, bottom).gcd;
  const signed = minus === '-' ? '-' : '';
  const numerator = top / d;
  const denominator = bottom / d;
  const steps = repeat
    ? [
        { key: 'decimals.shift', latex: `10^{${fixed.length + repeat.length}}x - 10^{${fixed.length}}x = ${BigInt(whole + fixed + repeat)} - ${start} = ${top}` },
        { key: 'decimals.divide', latex: `x = \\frac{${top}}{${bottom}}` },
      ]
    : [{ key: 'decimals.terminating', latex: `x = \\frac{${top}}{${bottom}}` }];
  if (d > 1n) steps.push({ key: 'decimals.reduce', vars: { d }, latex: `x = \\frac{${numerator}}{${denominator}}` });
  return {
    ok: true,
    numerator: signed ? -numerator : numerator,
    denominator,
    // For a negative input the derivation is about |x|.
    negative: signed === '-' && numerator !== 0n,
    steps,
    latex: denominator === 1n ? `${signed}${numerator}` : `${signed}\\frac{${numerator}}{${denominator}}`,
  };
}

/* ==========================================================================
 * The coin problem (Frobenius numbers)
 * ========================================================================== */

/**
 * For each residue class mod the smallest coin, find the least amount that can
 * be paid (round-robin algorithm, Böcker & Lipták 2007). The largest of these
 * minus the smallest coin is the Frobenius number.
 */
export function coinProblem(listRaw, targetRaw, { gapLimit = 200 } = {}) {
  const tokens = String(listRaw ?? '').split(/[\s,;]+/).filter(Boolean);
  const parsed = tokens.map(parseBigInt);
  const targetBig = parseBigInt(targetRaw);
  if (parsed.length === 0 || parsed.some((c) => c === null || c < 1n)) return fail('invalidCoins');
  if (targetBig === null) return fail('invalidInput');
  if (targetBig < 0n) return fail('requiresNonNegative');
  if (parsed.some((c) => c > BigInt(COIN_LIMIT))) return fail('coinTooLarge', { max: COIN_LIMIT });
  const coins = [...new Set(parsed.map(Number))].sort((x, y) => x - y);
  if (coins.length > COIN_COUNT_LIMIT) return fail('tooManyCoins', { max: COIN_COUNT_LIMIT });
  if (coins[0] > SMALLEST_COIN_LIMIT) return fail('smallestCoinTooLarge', { max: SMALLEST_COIN_LIMIT });
  const divisor = coins.reduce((g, c) => gcd(BigInt(g), BigInt(c)).gcd, 0n);
  if (divisor !== 1n) return fail('coinsShareFactor', { d: divisor });

  const m = coins[0];
  const least = new Array(m).fill(Infinity);
  const lastCoin = new Array(m).fill(0);
  least[0] = 0;
  for (const coin of coins.slice(1)) {
    const cycles = Number(gcd(BigInt(m), BigInt(coin)).gcd);
    for (let r = 0; r < cycles; r += 1) {
      let amount = Infinity;
      for (let q = r; q < m; q += cycles) amount = Math.min(amount, least[q]);
      if (amount === Infinity) continue;
      for (let i = 1; i < m / cycles; i += 1) {
        amount += coin;
        const residue = amount % m;
        if (least[residue] <= amount) amount = least[residue];
        else {
          least[residue] = amount;
          lastCoin[residue] = coin;
        }
      }
    }
  }

  let largest = 0;
  let gaps = 0;
  for (let r = 0; r < m; r += 1) {
    largest = Math.max(largest, least[r]);
    gaps += (least[r] - r) / m;
  }
  const frobenius = largest - m;
  const canPay = (amount) => amount >= least[amount % m];

  const gapList = [];
  for (let n = 1; n <= frobenius && gapList.length < gapLimit; n += 1) if (!canPay(n)) gapList.push(n);

  const residue = Number(targetBig % BigInt(m));
  const payable = targetBig >= BigInt(least[residue]);
  let payment = null;
  if (payable) {
    const used = new Map([[m, (targetBig - BigInt(least[residue])) / BigInt(m)]]);
    let amount = least[residue];
    while (amount > 0) {
      const coin = lastCoin[amount % m];
      used.set(coin, (used.get(coin) ?? 0n) + 1n);
      const rest = amount - coin;
      amount = least[rest % m];
      used.set(m, used.get(m) + BigInt((rest - amount) / m));
    }
    payment = coins.map((coin) => ({ coin, count: used.get(coin) ?? 0n })).filter(({ count }) => count > 0n);
  }

  return {
    ok: true,
    coins,
    frobenius,
    gaps,
    gapList,
    canPay,
    least,
    target: targetBig,
    payable,
    payment,
    paymentLatex: payable
      ? `${targetBig} = ${payment.length ? payment.map(({ coin, count }) => `${count} \\cdot ${coin}`).join(' + ') : '0'}`
      : null,
    formulaLatex:
      coins.length === 2
        ? `g(${coins.join(', ')}) = ${coins[0]} \\cdot ${coins[1]} - ${coins[0]} - ${coins[1]} = ${frobenius}`
        : `g(${coins.join(', ')}) = ${frobenius}`,
  };
}

/* ==========================================================================
 * ElGamal and Pollard's p − 1
 * ========================================================================== */

/** Public (p, g, h = gˣ); send (gᵏ, m·hᵏ); recover m = c₂·(c₁ˣ)⁻¹. */
export function elGamal({ p: pRaw, g: gRaw, x: xRaw, k: kRaw, m: mRaw }) {
  const [p, g, x, k, m] = [pRaw, gRaw, xRaw, kRaw, mRaw].map(parseBigInt);
  if ([p, g, x, k, m].some((v) => v === null)) return fail('invalidInput');
  if (tooLong(p)) return TOO_LONG();
  if (!isPrime(p)) return fail('requiresPrimeModulus', { p });
  if (g <= 1n || g >= p) return fail('dhBaseOutOfRange', { p });
  if (x < 1n || x > p - 2n || k < 1n || k > p - 2n) return fail('elgamalSecretRange', { max: p - 2n });
  if (m < 1n || m >= p) return fail('elgamalMessageRange', { p });

  const h = modPow(g, x, p);
  const c1 = modPow(g, k, p);
  const mask = modPow(h, k, p);
  const c2 = (m * mask) % p;
  const shared = modPow(c1, x, p);
  const inverse = inverseOf(shared, p);
  const recovered = (c2 * inverse) % p;
  return {
    ok: true,
    p,
    g,
    h,
    c1,
    c2,
    mask,
    recovered,
    steps: [
      { key: 'elgamal.publicKey', latex: `h = ${g}^{${x}} \\equiv ${h} \\pmod{${p}}` },
      { key: 'elgamal.first', latex: `c_1 = ${g}^{${k}} \\equiv ${c1} \\pmod{${p}}` },
      { key: 'elgamal.second', latex: `c_2 = m h^k = ${m} \\cdot ${h}^{${k}} \\equiv ${m} \\cdot ${mask} \\equiv ${c2} \\pmod{${p}}` },
      { key: 'elgamal.shared', latex: `c_1^{x} = ${c1}^{${x}} \\equiv ${shared} \\pmod{${p}}` },
      { key: 'elgamal.recover', latex: `m \\equiv c_2 \\cdot ${shared}^{-1} \\equiv ${c2} \\cdot ${inverse} \\equiv ${recovered} \\pmod{${p}}` },
    ],
  };
}

/**
 * Pollard's p − 1: raise a to 2, 3, 4, … in turn, so the exponent is j!. Once
 * p − 1 divides j!, Fermat gives a^(j!) ≡ 1 (mod p) and gcd(a^(j!) − 1, n)
 * reveals p.
 */
export function pollardPMinusOne(nRaw, boundRaw, baseRaw = 2, { rowLimit = 30 } = {}) {
  const n = parseBigInt(nRaw);
  const bound = parseBigInt(boundRaw);
  const base = parseBigInt(baseRaw);
  if (n === null || bound === null || base === null) return fail('invalidInput');
  if (n < 4n) return fail('requiresIntegerAboveOne');
  if (tooLong(n)) return TOO_LONG();
  if (isPrime(n)) return fail('rhoNeedsComposite', { n });
  if (bound < 2n || bound > SMOOTH_BOUND_LIMIT) return fail('countingRange', { min: 2, max: SMOOTH_BOUND_LIMIT });
  if (base < 2n || base >= n - 1n) return fail('baseBelowN', { max: n - 2n });

  const finish = (factor, extra) => {
    const split = isPrime(factor) ? primeFactorization(factor - 1n, { budget: 100_000n }) : null;
    return {
      ok: true,
      found: true,
      factor,
      cofactor: n / factor,
      smooth: split?.ok ? { p: factor, factorString: factorsLatex(split.factors) } : null,
      latex: `${n} = ${factor} \\cdot ${n / factor}`,
      ...extra,
    };
  };

  const shared = gcd(base, n).gcd;
  if (shared !== 1n) return finish(shared, { rows: [], j: 1n, lucky: true });

  const rows = [];
  let value = base;
  for (let j = 2n; j <= bound; j += 1n) {
    value = modPow(value, j, n);
    const d = gcd(value === 0n ? n : value - 1n, n).gcd;
    if (rows.length < rowLimit || d !== 1n) rows.push({ j, value, d });
    if (d === n) return { ok: true, found: false, collapsed: true, rows, j };
    if (d !== 1n) return finish(d, { rows, j, lucky: false });
  }
  return { ok: true, found: false, collapsed: false, rows, j: bound };
}

const factorsLatex = (factors) =>
  factors.map(({ prime, power }) => (power === 1n ? `${prime}` : `${prime}^{${power}}`)).join(' \\cdot ') || '1';
