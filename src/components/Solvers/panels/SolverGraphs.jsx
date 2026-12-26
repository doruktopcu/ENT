import React, { useMemo } from 'react';
import { gcd, mod, parseBigInt } from '../../../utils/numberTheoryEngine';
import {
  circleView,
  diophantineView,
  divisorLattice,
  euclidSquares,
  mordellView,
  pellView,
  powerPath,
  rhoPath,
} from '../../../utils/graphGeometry';
import { useApp } from '../../../context/AppContext';
import {
  DivisorLattice,
  EuclidRectangle,
  GraphFigure,
  GraphNote,
  PlanePlot,
  PrimeLegend,
  ResidueClock,
  RhoDiagram,
} from '../../ui/Graphs';

/** One graph per solver: engine result in, captioned figure (or a note) out. */

const signed = (n) => n.toString().replace('-', '−');

export function DiophantineGraph({ a, b, c, result }) {
  const { t } = useApp();
  const view = useMemo(() => diophantineView(a, b, c, result), [a, b, c, result]);
  if (!view.ok) return <GraphNote />;
  const solved = view.points.length > 0;
  const title = t(solved ? 'graphs.lineTitle' : 'graphs.lineMissTitle');
  // Read from left to right, whichever way the parameter t runs.
  const flip = result.xStep < 0n ? -1n : 1n;
  const caption = solved
    ? t('graphs.lineCaption', { dx: signed(result.xStep * flip), dy: signed(result.yStep * flip) })
    : t('graphs.lineMissCaption');
  return (
    <GraphFigure title={title} caption={caption}>
      <PlanePlot title={title} view={{ ...view, curves: [view.line] }} equal={!solved} />
    </GraphFigure>
  );
}

export function PellGraph({ pell }) {
  const { t } = useApp();
  const view = useMemo(() => pellView(pell.d, pell.fundamental), [pell]);
  if (!view.ok) return <GraphNote />;
  const title = t('graphs.pellTitle', { d: pell.d });
  return (
    <GraphFigure title={title} caption={t('graphs.pellCaption', pell.fundamental)}>
      <PlanePlot title={title} view={view} />
    </GraphFigure>
  );
}

export function MordellGraph({ mordell }) {
  const { t } = useApp();
  const view = useMemo(() => mordellView(mordell.k, mordell.points), [mordell]);
  if (!view.ok) return <GraphNote />;
  const title = t('graphs.mordellTitle', {
    equation: `y² = x³ ${mordell.k < 0n ? '−' : '+'} ${mordell.k < 0n ? -mordell.k : mordell.k}`,
  });
  const total = mordell.points.length;
  return (
    <GraphFigure
      title={title}
      caption={total > 0 ? t('graphs.mordellCaption', { shown: view.points.length, total }) : t('graphs.mordellEmpty')}
    >
      <PlanePlot title={title} view={view} />
    </GraphFigure>
  );
}

export function CircleGraph({ two }) {
  const { t } = useApp();
  const view = useMemo(() => circleView(two.n, two.representable ? two.representations : []), [two]);
  if (!view.ok || BigInt(view.points.length) !== two.r2) return <GraphNote />;
  const title = t('graphs.circleTitle', { n: two.n });
  return (
    <GraphFigure
      title={title}
      caption={two.representable ? t('graphs.circleCaption', { n: two.n, count: two.r2 }) : t('graphs.circleEmpty')}
    >
      <PlanePlot title={title} view={view} equal />
    </GraphFigure>
  );
}

/** Powers of a modulo m. `answer` rings one value; `asRoot` says whether a is a primitive root. */
export function PowersGraph({ a: aRaw, m: mRaw, answer = null, asRoot = false }) {
  const { t } = useApp();
  const a = parseBigInt(aRaw);
  const m = parseBigInt(mRaw);
  const path = useMemo(() => (a !== null && m !== null && m > 1n ? powerPath(a, m) : null), [a, m]);
  if (!path) return null;
  if (!path.ok) return <GraphNote />;

  const visited = new Set(path.values.map(Number));
  const phi = Array.from({ length: Number(m) }, (_, i) => BigInt(i)).filter((x) => gcd(x, m).gcd === 1n).length;
  const vars = { a, m, order: path.cycle, cycle: path.cycle, phi, value: answer };
  const isUnit = gcd(a, m).gcd === 1n;
  const title = t('graphs.powersTitle', vars);

  let extra = null;
  if (answer !== null) extra = t('graphs.powersResult', vars);
  else if (asRoot && !isUnit) extra = t('graphs.powersTailNoRoot', vars);
  else if (asRoot) extra = t(path.cycle === phi ? 'graphs.powersPrimitive' : 'graphs.powersNotPrimitive', vars);

  return (
    <GraphFigure title={title} caption={[t(isUnit ? 'graphs.powersCaption' : 'graphs.powersTail', vars), extra]}>
      <ResidueClock
        title={title}
        n={Number(m)}
        kind={(i) => (visited.has(i) ? 'on' : 'faint')}
        path={path.values.map(Number)}
        loopTo={path.tail}
        ring={answer === null ? null : Number(answer)}
      />
    </GraphFigure>
  );
}

export function ResidueGraph({ list, a }) {
  const { t } = useApp();
  const n = Number(list.p);
  if (n > 100) return <GraphNote />;
  const residues = new Set(list.residues.map(Number));
  const value = mod(parseBigInt(a), list.p);
  const title = t('graphs.residueTitle', { p: list.p });
  return (
    <GraphFigure
      title={title}
      caption={[
        t(n % 4 === 1 ? 'graphs.residueSame' : 'graphs.residueOpposite', { p: list.p }),
        t('graphs.residueRing', { a: value }),
      ]}
    >
      <ResidueClock
        title={title}
        n={n}
        kind={(i) => (i === 0 ? 'faint' : residues.has(i) ? 'on' : 'off')}
        ring={Number(value)}
      />
    </GraphFigure>
  );
}

export function RhoGraph({ seed: seedRaw, c: cRaw, factor }) {
  const { t } = useApp();
  const seed = parseBigInt(seedRaw);
  const c = parseBigInt(cRaw);
  const path = useMemo(() => rhoPath(seed, c, factor), [seed, c, factor]);
  if (!path.ok) return <GraphNote />;
  const title = t('graphs.rhoTitle', { p: factor });
  return (
    <GraphFigure title={title} caption={t('graphs.rhoCaption', { p: factor, tail: path.tail, cycle: path.cycle })}>
      <RhoDiagram title={title} path={path} />
    </GraphFigure>
  );
}

export function EuclidGraph({ a: aRaw, b: bRaw }) {
  const { t } = useApp();
  const a = parseBigInt(aRaw);
  const b = parseBigInt(bRaw);
  const view = useMemo(() => euclidSquares(a, b), [a, b]);
  if (a === 0n || b === 0n) return null;
  if (!view.ok) return <GraphNote />;
  const title = t('graphs.euclidTitle');
  return (
    <GraphFigure
      title={title}
      caption={[
        t('graphs.euclidCaption', { a: view.long, b: view.short, g: view.gcd }),
        view.hidden && t('graphs.euclidHidden'),
      ]}
    >
      <EuclidRectangle title={title} view={view} />
    </GraphFigure>
  );
}

export function DivisorGraph({ factors }) {
  const { t } = useApp();
  const view = useMemo(() => divisorLattice(factors), [factors]);
  if (factors.length === 0) return null;
  if (!view.ok) return <GraphNote messageKey={view.reason === 'primes' ? 'graphs.divisorPrimes' : undefined} />;
  const title = t('graphs.divisorTitle');
  return (
    <GraphFigure
      title={title}
      caption={
        <>
          {t('graphs.divisorCaption')} <PrimeLegend primes={view.primes} />
        </>
      }
    >
      <DivisorLattice title={title} view={view} />
    </GraphFigure>
  );
}
