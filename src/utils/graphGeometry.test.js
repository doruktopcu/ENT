import test from 'node:test';
import assert from 'node:assert/strict';
import { divisorsOf, findOrder, gcd, primeFactorization, solveDiophantine } from './numberTheoryEngine.js';
import { mordellPoints, pellEquation, pollardRho, sumOfTwoSquares } from './bookEngineTier2.js';
import {
  circleView,
  diophantineView,
  divisorLattice,
  euclidSquares,
  integerTicks,
  mordellView,
  pellView,
  placeLabels,
  powerPath,
  rhoPath,
} from './graphGeometry.js';

const inside = (p, view) =>
  p.x >= view.xRange[0] && p.x <= view.xRange[1] && p.y >= view.yRange[0] && p.y <= view.yRange[1];

test('diophantineView plots true solutions, inside the frame and nearest the origin', () => {
  for (let a = -7n; a <= 7n; a += 1n) {
    for (let b = -7n; b <= 7n; b += 1n) {
      for (const c of [-9n, 0n, 1n, 14n]) {
        if (a === 0n && b === 0n) continue;
        const result = solveDiophantine(a, b, c);
        const view = diophantineView(a, b, c, result);
        assert.ok(view.ok);
        assert.equal(view.points.length, result.hasSolution ? 5 : 0);
        for (const p of view.points) {
          assert.ok(Number(a) * p.x + Number(b) * p.y === Number(c));
          assert.ok(inside(p, view));
        }
        for (const p of view.line) assert.ok(Math.abs(Number(a) * p.x + Number(b) * p.y - Number(c)) < 1e-6);
        if (view.points.length) {
          const norms = view.points.map((p) => p.x ** 2 + p.y ** 2);
          assert.equal(Math.min(...norms), norms[2]);
        }
      }
    }
  }
  const huge = solveDiophantine(1n, 1n, 10n ** 30n);
  assert.equal(diophantineView(1n, 1n, 10n ** 30n, huge).ok, false);
});

test('pellView and mordellView keep their points on the curve', () => {
  for (const d of [2n, 3n, 7n, 13n]) {
    const view = pellView(d, pellEquation(d).fundamental);
    for (const p of view.points) {
      assert.equal(p.x ** 2 - Number(d) * p.y ** 2, 1);
      assert.ok(inside(p, view));
    }
  }
  assert.equal(pellView(61n, pellEquation(61n).fundamental).ok, false);

  for (const k of [-2n, 17n, 1n, -7n, 7n, 225n]) {
    const { points } = mordellPoints(k, 6000n);
    const view = mordellView(k, points);
    assert.ok(points.length === 0 || view.points.length > 0);
    for (const p of view.points) {
      assert.equal(p.y ** 2, p.x ** 3 + Number(k));
      assert.ok(inside(p, view));
    }
    assert.ok(view.curves[0].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  }
});

test('circleView has exactly r₂(n) points', () => {
  for (let n = 1n; n <= 400n; n += 1n) {
    const two = sumOfTwoSquares(n);
    const view = circleView(n, two.representations ?? []);
    assert.equal(BigInt(view.points.length), two.r2);
  }
});

test('powerPath closes after ord(a) steps for units and has a tail otherwise', () => {
  for (let m = 2n; m <= 60n; m += 1n) {
    for (let a = 1n; a < m; a += 1n) {
      const path = powerPath(a, m);
      const order = findOrder(a, m);
      if (gcd(a, m).gcd === 1n) {
        assert.equal(path.tail, 0);
        assert.equal(BigInt(path.cycle), order.order);
      } else assert.ok(path.tail > 0);
    }
  }
  assert.equal(powerPath(3n, 101n).ok, false);
});

test('rhoPath repeats modulo the factor Pollard finds', () => {
  const path = rhoPath(2n, 1n, pollardRho(9991n).factor);
  assert.ok(path.ok);
  const last = path.values[path.values.length - 1];
  assert.equal((last * last + 1n) % 97n, path.values[path.tail]);
  assert.equal(new Set(path.values).size, path.tail + path.cycle);
});

test('euclidSquares tiles the rectangle and ends with squares of side gcd', () => {
  for (const [a, b] of [[140n, 301n], [12n, 12n], [-21n, 13n], [48n, 18n]]) {
    const view = euclidSquares(a, b);
    assert.equal(view.hidden, false);
    const area = view.squares.reduce((sum, s) => sum + s.side * s.side, 0n);
    assert.equal(area, view.long * view.short);
    assert.equal(view.squares[view.squares.length - 1].side, view.gcd);
  }
  assert.equal(euclidSquares(0n, 5n).ok, false);
  assert.equal(euclidSquares(1000n, 3n).ok, false);
});

test('divisorLattice holds every divisor once, joined by prime steps', () => {
  for (const n of [2n, 64n, 72n, 360n, 24000n]) {
    const view = divisorLattice(primeFactorization(n).factors);
    const values = view.nodes.map((node) => node.value).sort((x, y) => Number(x - y));
    assert.deepEqual(values, divisorsOf(n).divisors);
    const spots = new Set(view.nodes.map((node) => `${node.x},${node.y}`));
    assert.equal(spots.size, view.nodes.length);
    const valueAt = new Map(view.nodes.map((node) => [`${node.x},${node.y}`, node.value]));
    for (const { from, to, axis } of view.edges) {
      assert.equal(valueAt.get(`${from.x},${from.y}`) * view.primes[axis], valueAt.get(`${to.x},${to.y}`));
    }
  }
  assert.equal(divisorLattice(primeFactorization(210n).factors).reason, 'primes');
});

test('integerTicks are integers inside the range', () => {
  for (const range of [[-3.2, 4.1], [-140, 90], [99_990, 100_020]]) {
    const ticks = integerTicks(range);
    assert.ok(ticks.length >= 2 && ticks.length <= 9);
    assert.ok(ticks.every((v) => Number.isInteger(v) && v >= range[0] && v <= range[1]));
  }
});

test('placeLabels keeps labels inside the frame and apart from each other', () => {
  const points = [
    { x: 100, y: 100, label: '(−2, 3)' },
    { x: 112, y: 98, label: '(−1, 4)' },
    { x: 195, y: 5, label: '(10, 10)' },
  ];
  const frame = { width: 200, height: 200 };
  const boxes = placeLabels(points, [[{ x: 0, y: 200 }, { x: 200, y: 0 }]], frame).map((p, i) => ({
    x: p.x,
    y: p.y - 7.5,
    w: points[i].label.length * 5.5,
    h: 9,
  }));
  boxes.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 200 && a.y + a.h <= 200);
    boxes.slice(i + 1).forEach((b) => {
      assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h);
    });
  });
});
