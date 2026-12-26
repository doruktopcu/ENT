/**
 * Geometry for the solver graphs: plain numbers in, plain coordinates out, no
 * React. The engines work in BigInt; a picture only makes sense for modest
 * values, so every function returns `{ ok: false }` when the input is too
 * large to draw rather than plotting rounded numbers.
 */
import { gcd, integerSqrt, mod } from './numberTheoryEngine.js';

/** Coordinates beyond this make axis labels unreadable. */
export const COORDINATE_LIMIT = 1_000_000n;
export const CLOCK_LIMIT = 100n;
export const RHO_NODE_LIMIT = 32;
export const DIVISOR_NODE_LIMIT = 80;
export const EUCLID_RATIO_LIMIT = 25;

const TOO_LARGE = { ok: false };
const magnitude = (n) => (n < 0n ? -n : n);
const fits = (...values) => values.every((v) => magnitude(v) <= COORDINATE_LIMIT);

/** Nearest integer to p/q, q > 0. */
const roundDiv = (p, q) => {
  const twice = 2n * p + q;
  const floor = twice / (2n * q);
  return twice < 0n && twice % (2n * q) !== 0n ? floor - 1n : floor;
};

/** Pad a range so that points never sit on the frame. */
function padRange(values, minimumSpan = 4) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const extra = Math.max((high - low) * 0.1, (minimumSpan - (high - low)) / 2, 0.5);
  return [low - extra, high + extra];
}

/** Round tick positions (1, 2 or 5 times a power of ten), never fractional. */
export function integerTicks([low, high], target = 6) {
  const raw = Math.max((high - low) / target, 1);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((f) => f * power).find((s) => s >= raw);
  const ticks = [];
  for (let k = Math.ceil(low / step); k * step <= high; k += 1) ticks.push(k * step);
  return ticks;
}

/**
 * Pick a side for each point label so that it avoids the frame, the other
 * points and labels, and as far as possible the curve. All in drawing units.
 */
export function placeLabels(points, curves, { width, height, charWidth = 5.5, size = 9 }) {
  const samples = curves.flatMap((curve) =>
    curve.slice(1).flatMap((q, i) => {
      const p = curve[i];
      const pieces = Math.min(200, Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 4)));
      return Array.from({ length: pieces }, (_, k) => ({
        x: p.x + ((q.x - p.x) * k) / pieces,
        y: p.y + ((q.y - p.y) * k) / pieces,
      }));
    })
  );
  const placed = [];
  return points.map((point) => {
    const w = point.label.length * charWidth;
    const candidates = [
      [7, -5 - size],
      [7, 5],
      [-7 - w, -5 - size],
      [-7 - w, 5],
      [8, -size / 2],
      [-8 - w, -size / 2],
      [-w / 2, -8 - size],
      [-w / 2, 8],
    ].map(([dx, dy], order) => {
      const box = { x: point.x + dx, y: point.y + dy, w, h: size };
      const holds = (p, margin) =>
        p.x > box.x - margin && p.x < box.x + w + margin && p.y > box.y - margin && p.y < box.y + size + margin;
      const clash = placed.some((o) => box.x < o.x + o.w && o.x < box.x + w && box.y < o.y + o.h && o.y < box.y + size);
      const outside = box.x < 0 || box.y < 0 || box.x + w > width || box.y + size > height;
      const cost =
        order * 0.1 +
        (outside ? 1000 : 0) +
        (clash ? 500 : 0) +
        100 * points.filter((p) => p !== point && holds(p, 4)).length +
        samples.filter((p) => holds(p, 1)).length;
      return { box, cost };
    });
    const { box } = candidates.reduce((best, next) => (next.cost < best.cost ? next : best));
    placed.push(box);
    return { x: box.x, y: box.y + size - 1.5 };
  });
}

/** ax + by = c near the origin: five solutions, or the line that misses them all. */
export function diophantineView(aIn, bIn, cIn, result) {
  if (aIn === 0n && bIn === 0n) return TOO_LARGE;

  if (result.hasSolution) {
    const { x0, y0, xStep, yStep } = result;
    const nearest = roundDiv(-(x0 * xStep + y0 * yStep), xStep * xStep + yStep * yStep);
    const exact = [-2n, -1n, 0n, 1n, 2n].map((i) => ({
      x: x0 + xStep * (nearest + i),
      y: y0 + yStep * (nearest + i),
    }));
    if (!exact.every((p) => fits(p.x, p.y))) return TOO_LARGE;

    const points = exact.map((p) => ({ x: Number(p.x), y: Number(p.y) }));
    const [dx, dy] = [Number(xStep), Number(yStep)];
    const line = [
      { x: points[0].x - 0.6 * dx, y: points[0].y - 0.6 * dy },
      { x: points[4].x + 0.6 * dx, y: points[4].y + 0.6 * dy },
    ];
    return {
      ok: true,
      points,
      line,
      xRange: padRange(line.map((p) => p.x)),
      yRange: padRange(line.map((p) => p.y)),
    };
  }

  if (!fits(aIn, bIn, cIn)) return TOO_LARGE;
  const [a, b, c] = [Number(aIn), Number(bIn), Number(cIn)];
  const norm = a * a + b * b;
  const foot = { x: (a * c) / norm, y: (b * c) / norm };
  const reach = 12 / Math.sqrt(norm);
  return {
    ok: true,
    points: [],
    line: [
      { x: foot.x - b * reach, y: foot.y + a * reach },
      { x: foot.x + b * reach, y: foot.y - a * reach },
    ],
    xRange: [foot.x - 5, foot.x + 5],
    yRange: [foot.y - 5, foot.y + 5],
  };
}

/** x² − dy² = 1 out to just past the fundamental solution. */
export function pellView(d, { x, y }) {
  if (!fits(d, x, y)) return TOO_LARGE;
  const [root, x1, y1] = [Math.sqrt(Number(d)), Number(x), Number(y)];
  const end = Math.acosh(x1 * 1.4);
  const branch = (side) =>
    Array.from({ length: 121 }, (_, i) => {
      const s = -end + (i * 2 * end) / 120;
      return { x: side * Math.cosh(s), y: Math.sinh(s) / root };
    });
  const points = [{ x: 1, y: 0 }, { x: -1, y: 0 }];
  for (const sx of [1, -1]) for (const sy of [1, -1]) points.push({ x: sx * x1, y: sy * y1 });
  return {
    ok: true,
    curves: [branch(1), branch(-1)],
    points,
    xRange: [-x1 * 1.4, x1 * 1.4],
    yRange: [-y1 * 1.4, y1 * 1.4],
  };
}

/** y² = x³ + k from its leftmost point, with the found points that are in view. */
export function mordellView(k, found) {
  if (!fits(k)) return TOO_LARGE;
  const kn = Number(k);
  const left = Math.cbrt(-kn);
  const xs = found.map((p) => Number(p.x));
  let right = left + Math.max(6, 4 * Math.abs(left));
  if (xs.length > 0 && Math.min(...xs) > right) right = left + (Math.min(...xs) - left) * 1.15;

  const upper = Array.from({ length: 121 }, (_, i) => {
    // Quadratic spacing: the curve is vertical at its leftmost point.
    const x = left + (right - left) * (i / 120) ** 2;
    return { x, y: Math.sqrt(Math.max(0, x ** 3 + kn)) };
  });
  const top = upper[120].y;
  const points = found
    .map((p) => ({ x: Number(p.x), y: Number(p.y) }))
    .filter((p) => p.x <= right);
  return {
    ok: true,
    curves: [[...upper].reverse().map((p) => ({ x: p.x, y: -p.y })).concat(upper)],
    points,
    xRange: padRange([left, right]),
    yRange: [-top * 1.05, top * 1.05],
  };
}

/** Every signed, ordered grid point on x² + y² = n, from the pairs a ≤ b. */
export function circleView(n, representations) {
  if (!representations || !fits(integerSqrt(n))) return TOO_LARGE;
  const radius = Math.sqrt(Number(n));
  const seen = new Map();
  for (const { a, b } of representations) {
    for (const [p, q] of [[a, b], [b, a]]) {
      for (const sx of [1n, -1n]) {
        for (const sy of [1n, -1n]) seen.set(`${sx * p},${sy * q}`, { x: Number(sx * p), y: Number(sy * q) });
      }
    }
  }
  const range = [-radius * 1.2 - 0.5, radius * 1.2 + 0.5];
  return {
    ok: true,
    points: [...seen.values()],
    curves: [
      Array.from({ length: 145 }, (_, i) => ({
        x: radius * Math.cos((i * Math.PI) / 72),
        y: radius * Math.sin((i * Math.PI) / 72),
      })),
    ],
    xRange: range,
    yRange: range,
  };
}

/** Iterate `next` from `start` until a value repeats: a tail, then a cycle. */
export function trajectory(start, next, limit) {
  const seen = new Map();
  const values = [];
  let value = start;
  while (!seen.has(value)) {
    if (values.length >= limit) return TOO_LARGE;
    seen.set(value, values.length);
    values.push(value);
    value = next(value);
  }
  const tail = seen.get(value);
  return { ok: true, values, tail, cycle: values.length - tail };
}

/** 1, a, a², … modulo m. */
export function powerPath(a, m) {
  if (m < 2n || m > CLOCK_LIMIT) return TOO_LARGE;
  const step = mod(a, m);
  return trajectory(1n, (x) => (x * step) % m, Number(m) + 1);
}

/** Pollard's x ↦ x² + c read modulo the factor it found, where the ρ closes up. */
export function rhoPath(seed, c, factor) {
  return trajectory(mod(seed, factor), (x) => mod(x * x + c, factor), RHO_NODE_LIMIT);
}

/** Positions of 0 … n − 1 on a circle, 0 at the top, clockwise. */
export function clockPosition(index, n, radius) {
  const angle = (2 * Math.PI * index) / n - Math.PI / 2;
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

/**
 * An a × b rectangle cut into the squares of Euclid's algorithm, scaled to fit
 * width × height. Squares below `minimum` units are dropped (`hidden`).
 */
export function euclidSquares(aIn, bIn, { width = 340, height = 220, minimum = 2 } = {}) {
  const [a, b] = [magnitude(aIn), magnitude(bIn)];
  if (a === 0n || b === 0n) return TOO_LARGE;
  const [long, short] = a > b ? [a, b] : [b, a];
  if (long > short * BigInt(EUCLID_RATIO_LIMIT) || long > 10n ** 15n) return TOO_LARGE;

  const scale = Math.min(width / Number(long), height / Number(short));
  const squares = [];
  let [w, h] = [long, short];
  let [x, y] = [0n, 0n];
  let step = 0;
  let hidden = false;
  while (w > 0n && h > 0n) {
    const side = w < h ? w : h;
    if (Number(side) * scale < minimum) {
      hidden = true;
      break;
    }
    const across = w >= h;
    const count = across ? w / h : h / w;
    for (let i = 0n; i < count; i += 1n) {
      squares.push({
        x: Number(x) * scale,
        y: Number(y) * scale,
        size: Number(side) * scale,
        side,
        step,
      });
      if (across) x += side;
      else y += side;
    }
    if (across) w -= side * count;
    else h -= side * count;
    step += 1;
  }
  return {
    ok: true,
    squares,
    hidden,
    long,
    short,
    gcd: gcd(long, short).gcd,
    width: Number(long) * scale,
    height: Number(short) * scale,
  };
}

/**
 * Divisors of ∏pᵉ as a grid, one direction per prime (at most three). The
 * largest exponent runs across, the next upwards and the third on a slant.
 */
export function divisorLattice(factors) {
  if (factors.length === 0 || factors.length > 3) return { ok: false, reason: 'primes' };
  const axes = [...factors].sort((p, q) => Number(q.power - p.power));
  if (axes.reduce((total, { power }) => total * (power + 1n), 1n) > BigInt(DIVISOR_NODE_LIMIT)) return TOO_LARGE;

  const [e1, e2, e3] = [0, 1, 2].map((i) => (axes[i] ? Number(axes[i].power) : 0));
  const n = axes.reduce((product, { prime, power }) => product * prime ** power, 1n);
  const nodeWidth = Math.max(26, n.toString().length * 7 + 12);
  if (nodeWidth > 110) return TOO_LARGE;

  const slant = { x: 30, y: 26 };
  const gapX = Math.max(nodeWidth + 16, 60);
  const gapY = slant.y * (e3 + 1) + 20;
  const height = e2 * gapY + e3 * slant.y;

  const nodes = [];
  const edges = [];
  const at = (i, j, k) => ({ x: i * gapX + k * slant.x, y: height - j * gapY - k * slant.y });
  for (let k = 0; k <= e3; k += 1) {
    for (let j = 0; j <= e2; j += 1) {
      for (let i = 0; i <= e1; i += 1) {
        const from = at(i, j, k);
        const value = [i, j, k].reduce((p, e, axis) => (axes[axis] ? p * axes[axis].prime ** BigInt(e) : p), 1n);
        nodes.push({ ...from, value });
        if (i < e1) edges.push({ from, to: at(i + 1, j, k), axis: 0 });
        if (j < e2) edges.push({ from, to: at(i, j + 1, k), axis: 1 });
        if (k < e3) edges.push({ from, to: at(i, j, k + 1), axis: 2 });
      }
    }
  }
  return {
    ok: true,
    nodes,
    edges,
    primes: axes.map(({ prime }) => prime),
    nodeWidth,
    width: e1 * gapX + e3 * slant.x,
    height,
  };
}
