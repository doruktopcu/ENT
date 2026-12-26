import React, { useMemo } from 'react';
import { mod } from '../../../utils/numberTheoryEngine';
import { pascalMod } from '../../../utils/extraEngine';
import { CLOCK_LIMIT, euclidSquares, trajectory } from '../../../utils/graphGeometry';
import { useApp } from '../../../context/AppContext';
import { EuclidRectangle, GraphFigure, GraphNote, ResidueClock } from '../../ui/Graphs';

/** The terms of a continued fraction, read off Euclid's rectangle. */
export function ContinuedFractionGraph({ p, q }) {
  const { t } = useApp();
  const view = useMemo(() => euclidSquares(p, q), [p, q]);
  if (p <= 0n) return null;
  if (!view.ok) return <GraphNote />;
  const title = t('graphs.cfTitle');
  return (
    <GraphFigure
      title={title}
      caption={[t('graphs.cfCaption', { a: view.long, b: view.short }), view.hidden && t('graphs.euclidHidden')]}
    >
      <EuclidRectangle title={title} view={view} />
    </GraphFigure>
  );
}

const SIDE = 340;

/** The points of a curve over 𝔽ₚ in the p × p grid, with some picked out. */
export function CurveModGraph({ curve, points, marks = [] }) {
  const { t } = useApp();
  const p = Number(curve.p);
  if (p > Number(CLOCK_LIMIT)) return <GraphNote />;

  const pad = 26;
  const cell = (SIDE - 2 * pad) / p;
  const at = ({ x, y }) => ({ cx: pad + (Number(x) + 0.5) * cell, cy: SIDE - pad - (Number(y) + 0.5) * cell });
  const radius = Math.max(1.6, Math.min(5, cell * 0.36));
  const every = p <= 12 ? 1 : p <= 30 ? 5 : 10;
  const ticks = Array.from({ length: p }, (_, i) => i).filter((i) => i % every === 0);
  const title = t('graphs.curveModTitle', { p: curve.p });
  const mirror = at({ x: 0, y: p / 2 }).cy;

  return (
    <GraphFigure title={title} caption={t('graphs.curveModCaption', { p: curve.p })}>
      <svg viewBox={`0 0 ${SIDE} ${SIDE}`} className="block w-full max-w-sm mx-auto h-auto font-mono" role="img" aria-label={title}>
        <rect x={pad} y={pad} width={SIDE - 2 * pad} height={SIDE - 2 * pad} className="fill-slate-900 stroke-slate-700" />
        {ticks.map((i) => {
          const { cx, cy } = at({ x: i, y: i });
          return (
            <g key={i}>
              <line x1={cx} x2={cx} y1={pad} y2={SIDE - pad} className="stroke-slate-800" />
              <line x1={pad} x2={SIDE - pad} y1={cy} y2={cy} className="stroke-slate-800" />
              <text x={cx} y={SIDE - pad + 13} textAnchor="middle" fontSize="9" className="fill-slate-400">
                {i}
              </text>
              <text x={pad - 5} y={cy + 3} textAnchor="end" fontSize="9" className="fill-slate-400">
                {i}
              </text>
            </g>
          );
        })}
        <line x1={pad} x2={SIDE - pad} y1={mirror} y2={mirror} strokeDasharray="4 3" className="stroke-indigo-400" />
        {points.map((point) => (
          <circle key={`${point.x},${point.y}`} {...at(point)} r={radius} className="fill-amber-400">
            <title>{`(${point.x}, ${point.y})`}</title>
          </circle>
        ))}
        {marks
          .filter(({ point }) => point)
          .map(({ point, label }) => {
            const { cx, cy } = at(point);
            const right = cx > SIDE - 70;
            return (
              <g key={label}>
                <circle cx={cx} cy={cy} r={radius + 3} fill="none" strokeWidth="2" className="stroke-emerald-400" />
                <text
                  x={right ? cx - radius - 6 : cx + radius + 6}
                  y={cy < pad + 14 ? cy + 12 : cy - 4}
                  textAnchor={right ? 'end' : 'start'}
                  fontSize="11"
                  fontWeight="700"
                  strokeWidth="3"
                  paintOrder="stroke"
                  className="fill-emerald-300 stroke-slate-950"
                >
                  {label}
                </text>
              </g>
            );
          })}
      </svg>
    </GraphFigure>
  );
}

/** Rows that show the self-similar pattern: a power of p, or two blocks. */
function pascalSize(p) {
  if (p > 31) return null;
  let size = p * p <= 64 ? p * p : 2 * p;
  while (p * p <= 64 && size * p <= 64) size *= p;
  return size;
}

export function PascalGraph({ p: pBig, n, k }) {
  const { t } = useApp();
  const p = Number(pBig);
  const size = pascalSize(p);
  const rows = useMemo(() => (size ? pascalMod(p, size) : null), [p, size]);
  if (!rows) return <GraphNote messageKey="graphs.pascalPrimes" />;
  const cell = SIDE / size;
  const title = t('graphs.pascalTitle', { p: pBig });
  const left = (row, column) => SIDE / 2 + (column - (row + 1) / 2) * cell;
  const inside = n < BigInt(size);
  return (
    <GraphFigure
      title={title}
      caption={[t('graphs.pascalCaption', { p: pBig, rows: size }), inside && t('graphs.pascalRing', { n, k })]}
    >
      <svg viewBox={`-6 -6 ${SIDE + 12} ${SIDE + 12}`} className="block w-full max-w-sm mx-auto h-auto" role="img" aria-label={title}>
        {rows.map((row, i) =>
          row.map((value, j) => (
            <rect
              key={`${i},${j}`}
              x={left(i, j) + cell * 0.05}
              y={(i + 0.05) * cell}
              width={cell * 0.9}
              height={cell * 0.9}
              className={value === 0 ? 'fill-slate-800' : 'fill-amber-400'}
            />
          ))
        )}
        {inside && (
          <circle
            cx={left(Number(n), Number(k)) + cell / 2}
            cy={(Number(n) + 0.5) * cell}
            r={Math.max(cell * 0.8, 6)}
            fill="none"
            strokeWidth="2.5"
            className="stroke-emerald-400"
          />
        )}
      </svg>
    </GraphFigure>
  );
}

/** Long division as a walk on the remainders 0 … b − 1. */
export function RemainderGraph({ result }) {
  const { t } = useApp();
  const { a, b, base, terminates, period } = result;
  const path = useMemo(() => {
    if (b < 2n || b > CLOCK_LIMIT) return null;
    const start = mod(a < 0n ? -a : a, b);
    return trajectory(start, (r) => (r * base) % b, Number(b) + 1);
  }, [a, b, base]);
  if (b === 1n) return null;
  if (!path) return <GraphNote />;
  const visited = path.values.map(Number);
  const seen = new Set(visited);
  const title = t('graphs.remainderTitle', { b });
  return (
    <GraphFigure
      title={title}
      caption={[t('graphs.remainderCaption', { base, b }), t(terminates ? 'graphs.remainderEnds' : 'graphs.remainderLoops', { period })]}
    >
      <ResidueClock
        title={title}
        n={Number(b)}
        kind={(i) => (seen.has(i) ? 'on' : 'faint')}
        path={visited}
        loopTo={path.tail}
        ring={visited[0]}
      />
    </GraphFigure>
  );
}

/** Amounts in rows as long as the smallest coin, so each column is a class. */
export function CoinGraph({ result }) {
  const { t } = useApp();
  const { coins, frobenius, canPay } = result;
  if (frobenius < 1) return null;
  const columns = coins[0];
  const count = (Math.floor(frobenius / columns) + 2) * columns;
  if (columns > 25 || count > 400) return <GraphNote />;
  const width = 26;
  const height = 20;
  const title = t('graphs.coinTitle');
  return (
    <GraphFigure title={title} caption={t('graphs.coinCaption', { m: columns, f: frobenius })}>
      <svg
        viewBox={`-2 -2 ${columns * width + 4} ${(count / columns) * height + 4}`}
        style={{ width: columns * width + 4 }}
        className="block mx-auto h-auto font-mono max-w-none"
        role="img"
        aria-label={title}
      >
        {Array.from({ length: count }, (_, amount) => {
          const x = (amount % columns) * width;
          const y = Math.floor(amount / columns) * height;
          const paid = canPay(amount);
          const last = amount === frobenius;
          return (
            <g key={amount}>
              <rect
                x={x + 1}
                y={y + 1}
                width={width - 2}
                height={height - 2}
                rx="3"
                strokeWidth={last ? 2 : 1}
                className={
                  paid
                    ? 'fill-emerald-500/25 stroke-emerald-500/40'
                    : last
                      ? 'fill-rose-500/25 stroke-rose-400'
                      : 'fill-slate-900 stroke-slate-700'
                }
              />
              <text
                x={x + width / 2}
                y={y + height / 2 + 3.4}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight={last ? 700 : 400}
                className={paid ? 'fill-emerald-300' : last ? 'fill-rose-300' : 'fill-slate-500'}
              >
                {amount}
              </text>
            </g>
          );
        })}
      </svg>
    </GraphFigure>
  );
}
