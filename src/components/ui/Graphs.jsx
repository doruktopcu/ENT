import React, { useId } from 'react';
import { useApp } from '../../context/AppContext';
import { clockPosition, integerTicks, placeLabels } from '../../utils/graphGeometry';

/*
 * Inline-SVG graphs. Colours are palette classes, so they follow the light and
 * dark themes. Drawings are about 360 units wide to keep text readable on a
 * phone; wider ones scroll sideways instead of shrinking.
 */

const PLOT_WIDTH = 360;
const STEP_STYLES = [
  { fill: 'fill-amber-500/25', stroke: 'stroke-amber-400', text: 'fill-amber-300', label: 'text-amber-300' },
  { fill: 'fill-indigo-500/25', stroke: 'stroke-indigo-400', text: 'fill-indigo-300', label: 'text-indigo-300' },
  { fill: 'fill-emerald-500/25', stroke: 'stroke-emerald-400', text: 'fill-emerald-300', label: 'text-emerald-300' },
  { fill: 'fill-rose-500/25', stroke: 'stroke-rose-400', text: 'fill-rose-300', label: 'text-rose-300' },
];

/** useId contains colons, which url(#…) references do not accept everywhere. */
const useSvgId = () => `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

function Arrowhead({ id, className }) {
  return (
    <marker id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M0,0.5 L8,4 L0,7.5 Z" className={className} />
    </marker>
  );
}

/** Title, drawing and caption. `caption` may be a string or a list of them. */
export function GraphFigure({ title, caption, children }) {
  const lines = (Array.isArray(caption) ? caption : [caption]).filter(Boolean);
  return (
    <figure className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
      <div className="text-xs font-semibold text-slate-300">{title}</div>
      <div className="overflow-x-auto">{children}</div>
      <figcaption className="text-xs text-slate-400 leading-relaxed space-y-1">
        {lines.map((line, index) => (
          <p key={index}>{line}</p>
        ))}
      </figcaption>
    </figure>
  );
}

/** One line in place of a drawing that would not be readable. */
export function GraphNote({ messageKey = 'graphs.tooLarge' }) {
  const { t } = useApp();
  return <p className="text-xs text-slate-500">{t(messageKey)}</p>;
}

const toPath = (points, sx, sy) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');

/** Curves and integer points on axes. `equal` gives both axes the same scale. */
export function PlanePlot({ title, view, equal = false, labelLimit = 12 }) {
  const clip = useSvgId();
  const { xRange, yRange, points, curves } = view;
  const pad = { left: 44, right: 14, top: 12, bottom: 24 };
  const innerWidth = PLOT_WIDTH - pad.left - pad.right;
  const innerHeight = equal ? innerWidth * ((yRange[1] - yRange[0]) / (xRange[1] - xRange[0])) : 240;
  const height = innerHeight + pad.top + pad.bottom;

  const sx = (x) => pad.left + ((x - xRange[0]) / (xRange[1] - xRange[0])) * innerWidth;
  const sy = (y) => pad.top + (1 - (y - yRange[0]) / (yRange[1] - yRange[0])) * innerHeight;
  const contains = ([low, high], v) => v > low && v < high;

  // Grid points only help while they look like a grid, not like stripes.
  const unitX = innerWidth / (xRange[1] - xRange[0]);
  const unitY = innerHeight / (yRange[1] - yRange[0]);
  const lattice = [];
  if (Math.min(unitX, unitY) >= 8 && Math.max(unitX, unitY) <= 2.5 * Math.min(unitX, unitY)) {
    for (let x = Math.ceil(xRange[0]); x <= xRange[1]; x += 1) {
      for (let y = Math.ceil(yRange[0]); y <= yRange[1]; y += 1) lattice.push({ x, y });
    }
  }

  const minus = (v) => String(v).replace('-', '−');
  const marks = points.map((p) => ({ x: sx(p.x), y: sy(p.y), label: `(${minus(p.x)}, ${minus(p.y)})` }));
  const labels =
    marks.length <= labelLimit
      ? placeLabels(marks, curves.map((curve) => curve.map((p) => ({ x: sx(p.x), y: sy(p.y) }))), { width: PLOT_WIDTH, height: pad.top + innerHeight })
      : [];

  return (
    <svg viewBox={`0 0 ${PLOT_WIDTH} ${height}`} className="block w-full max-w-md mx-auto h-auto font-mono" role="img" aria-label={title}>
      <clipPath id={clip}>
        <rect x={pad.left} y={pad.top} width={innerWidth} height={innerHeight} />
      </clipPath>
      {integerTicks(xRange).map((x) => (
        <g key={x}>
          <line x1={sx(x)} x2={sx(x)} y1={pad.top} y2={pad.top + innerHeight} className="stroke-slate-800" />
          <text x={sx(x)} y={height - 8} textAnchor="middle" fontSize="10" className="fill-slate-400">
            {minus(x)}
          </text>
        </g>
      ))}
      {integerTicks(yRange).map((y) => (
        <g key={y}>
          <line x1={pad.left} x2={pad.left + innerWidth} y1={sy(y)} y2={sy(y)} className="stroke-slate-800" />
          <text x={pad.left - 5} y={sy(y) + 3} textAnchor="end" fontSize="10" className="fill-slate-400">
            {minus(y)}
          </text>
        </g>
      ))}
      <g clipPath={`url(#${clip})`}>
        {contains(xRange, 0) && <line x1={sx(0)} x2={sx(0)} y1={pad.top} y2={pad.top + innerHeight} className="stroke-slate-500" />}
        {contains(yRange, 0) && <line x1={pad.left} x2={pad.left + innerWidth} y1={sy(0)} y2={sy(0)} className="stroke-slate-500" />}
        {lattice.map((p) => (
          <circle key={`${p.x},${p.y}`} cx={sx(p.x)} cy={sy(p.y)} r="1.3" className="fill-slate-500" />
        ))}
        {curves.map((curve, index) => (
          <path key={index} d={toPath(curve, sx, sy)} fill="none" strokeWidth="2" className="stroke-indigo-400" />
        ))}
      </g>
      {marks.map((mark) => (
        <circle key={mark.label} cx={mark.x} cy={mark.y} r="4" className="fill-amber-400 stroke-slate-950">
          <title>{mark.label}</title>
        </circle>
      ))}
      {labels.map((position, index) => (
        <text
          key={marks[index].label}
          x={position.x}
          y={position.y}
          fontSize="9"
          strokeWidth="3"
          paintOrder="stroke"
          className="fill-amber-300 stroke-slate-950"
        >
          {marks[index].label}
        </text>
      ))}
    </svg>
  );
}

/**
 * Residues 0 … n − 1 on a circle, 0 at the top. `kind(i)` is 'on', 'off' or
 * 'faint'; `path` draws arrows through a sequence, returning to path[loopTo].
 */
export function ResidueClock({ title, n, kind, path = null, loopTo = 0, ring = null }) {
  const arrow = useSvgId();
  const radius = 128;
  const half = 160;
  const nodeRadius = Math.max(2.5, Math.min(10, (Math.PI * radius) / n - 1.5));
  const inside = nodeRadius >= 9;
  const step = n <= 40 ? 1 : 5;

  const hops = path
    ? path.map((value, i) => [value, i + 1 < path.length ? path[i + 1] : path[loopTo]]).filter(([from, to]) => from !== to)
    : [];

  return (
    <svg viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`} className="block w-full max-w-sm mx-auto h-auto font-mono" role="img" aria-label={title}>
      <defs>
        <Arrowhead id={arrow} className="fill-indigo-400" />
      </defs>
      <circle r={radius} fill="none" className="stroke-slate-800" />
      {hops.map(([from, to]) => {
        const p = clockPosition(from, n, radius);
        const q = clockPosition(to, n, radius);
        const length = Math.hypot(q.x - p.x, q.y - p.y);
        const trim = Math.min(nodeRadius + 2, length / 3) / length;
        return (
          <line
            key={from}
            x1={p.x + (q.x - p.x) * trim}
            y1={p.y + (q.y - p.y) * trim}
            x2={q.x - (q.x - p.x) * trim}
            y2={q.y - (q.y - p.y) * trim}
            strokeWidth={hops.length > 30 ? 0.8 : 1.3}
            strokeOpacity={hops.length > 30 ? 0.6 : 0.9}
            markerEnd={`url(#${arrow})`}
            className="stroke-indigo-400"
          />
        );
      })}
      {Array.from({ length: n }, (_, i) => {
        const p = clockPosition(i, n, radius);
        const outer = clockPosition(i, n, radius + nodeRadius + 11);
        const type = kind(i);
        const isRing = ring === i;
        const shape = {
          on: 'fill-emerald-500 stroke-emerald-400',
          off: 'fill-slate-950 stroke-rose-400',
          faint: 'fill-slate-800 stroke-slate-600',
        }[type];
        const text = inside
          ? { on: 'fill-slate-950', off: 'fill-rose-300', faint: 'fill-slate-400' }[type]
          : 'fill-slate-300';
        return (
          <g key={i}>
            {isRing && <circle cx={p.x} cy={p.y} r={nodeRadius + 3.5} fill="none" strokeWidth="2.5" className="stroke-amber-400" />}
            <circle cx={p.x} cy={p.y} r={nodeRadius} strokeWidth="1.3" className={shape}>
              <title>{i}</title>
            </circle>
            {(inside || i % step === 0 || isRing) && (
              <text
                x={inside ? p.x : outer.x}
                y={(inside ? p.y : outer.y) + 3.3}
                textAnchor="middle"
                fontSize={inside ? 10 : 9}
                fontWeight={isRing ? 700 : 500}
                className={text}
              >
                {i}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Pollard's sequence as a ρ: the tail climbs into the loop. */
export function RhoDiagram({ title, path }) {
  const arrow = useSvgId();
  const { values, tail, cycle } = path;
  const nodeRadius = Math.max(12, Math.max(...values.map((v) => v.toString().length)) * 3.4 + 5);
  const spacing = 2 * nodeRadius + 18;
  const radius = Math.max(52, (cycle * spacing) / (2 * Math.PI));
  const margin = nodeRadius + 8;

  const at = (index) => {
    if (index < tail) return { x: -radius, y: (tail - index) * spacing };
    // Enter the loop on its left-hand side and run clockwise.
    const angle = Math.PI + ((index - tail) * 2 * Math.PI) / cycle;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  };
  const angleOf = (p) => Math.atan2(p.y, p.x);
  const trim = (nodeRadius + 3) / radius;

  const width = 2 * (radius + margin);
  const bottom = Math.max(radius, tail * spacing) + margin;
  const height = radius + margin + bottom;

  return (
    <svg
      viewBox={`${-radius - margin} ${-radius - margin} ${width} ${height}`}
      style={{ width, maxWidth: width > 700 ? 'none' : '100%' }}
      className="block mx-auto h-auto font-mono"
      role="img"
      aria-label={title}
    >
      <defs>
        <Arrowhead id={arrow} className="fill-indigo-400" />
      </defs>
      {values.map((value, i) => {
        const p = at(i);
        if (i < tail) {
          return (
            <line
              key={value.toString()}
              x1={p.x}
              x2={p.x}
              y1={p.y - nodeRadius - 1}
              y2={p.y - spacing + nodeRadius + 3}
              strokeWidth="1.5"
              markerEnd={`url(#${arrow})`}
              className="stroke-indigo-400"
            />
          );
        }
        const start = angleOf(p) + trim;
        const end = angleOf(p) + (2 * Math.PI) / cycle - trim;
        const large = end - start > Math.PI ? 1 : 0;
        return (
          <path
            key={value.toString()}
            d={`M${radius * Math.cos(start)},${radius * Math.sin(start)} A${radius},${radius} 0 ${large} 1 ${radius * Math.cos(end)},${radius * Math.sin(end)}`}
            fill="none"
            strokeWidth="1.5"
            markerEnd={`url(#${arrow})`}
            className="stroke-indigo-400"
          />
        );
      })}
      {values.map((value, i) => {
        const p = at(i);
        const style = i < tail ? STEP_STYLES[0] : STEP_STYLES[2];
        return (
          <g key={value.toString()}>
            <circle cx={p.x} cy={p.y} r={nodeRadius} strokeWidth="1.5" className={`${style.fill} ${style.stroke}`} />
            <text x={p.x} y={p.y + 3.8} textAnchor="middle" fontSize="11" className={style.text}>
              {value.toString()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function EuclidRectangle({ title, view }) {
  return (
    <svg
      viewBox={`-1 -1 ${view.width + 2} ${view.height + 2}`}
      style={{ width: view.width * 1.3 }}
      className="block max-w-full mx-auto h-auto font-mono"
      role="img"
      aria-label={title}
    >
      <rect width={view.width} height={view.height} className="fill-slate-800 stroke-slate-500" />
      {view.squares.map((square, index) => {
        const style = STEP_STYLES[square.step % STEP_STYLES.length];
        const label = square.side.toString();
        return (
          <g key={index}>
            <rect x={square.x} y={square.y} width={square.size} height={square.size} strokeWidth="1" className="fill-slate-950" />
            <rect x={square.x} y={square.y} width={square.size} height={square.size} strokeWidth="1" className={`${style.fill} ${style.stroke}`} />
            {square.size >= Math.max(14, label.length * 6.5 + 4) && (
              <text x={square.x + square.size / 2} y={square.y + square.size / 2 + 3.5} textAnchor="middle" fontSize="10" className={style.text}>
                {label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function DivisorLattice({ title, view }) {
  const nodeHeight = 18;
  const margin = { x: view.nodeWidth / 2 + 4, y: nodeHeight / 2 + 4 };
  const width = view.width + 2 * margin.x;
  return (
    <svg
      viewBox={`${-margin.x} ${-margin.y} ${width} ${view.height + 2 * margin.y}`}
      style={{ width, minWidth: Math.min(width, 640) }}
      className="block mx-auto h-auto font-mono"
      role="img"
      aria-label={title}
    >
      {view.edges.map((edge, index) => (
        <line
          key={index}
          x1={edge.from.x}
          y1={edge.from.y}
          x2={edge.to.x}
          y2={edge.to.y}
          strokeWidth="1.5"
          className={STEP_STYLES[edge.axis].stroke}
        />
      ))}
      {view.nodes.map((node) => (
        <g key={node.value.toString()}>
          <rect
            x={node.x - view.nodeWidth / 2}
            y={node.y - nodeHeight / 2}
            width={view.nodeWidth}
            height={nodeHeight}
            rx="5"
            className="fill-slate-900 stroke-slate-600"
          />
          <text x={node.x} y={node.y + 3.8} textAnchor="middle" fontSize="11" className="fill-slate-200">
            {node.value.toString()}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** "× 2 × 3 × 5" in the colours of the lattice edges. */
export function PrimeLegend({ primes }) {
  return (
    <span className="font-mono">
      {primes.map((prime, axis) => (
        <span key={prime.toString()} className={`mr-3 inline-block whitespace-nowrap font-bold ${STEP_STYLES[axis].label}`}>
          {`× ${prime}`}
        </span>
      ))}
    </span>
  );
}
