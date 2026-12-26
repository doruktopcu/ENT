import React, { useMemo } from 'react';
import { Plus, Repeat, Spline } from 'lucide-react';
import { parseBigInt } from '../../utils/numberTheoryEngine';
import { CURVE_LIST_LIMIT, addOnCurve, curvePoints, multiplyOnCurve } from '../../utils/extraEngine';
import { useApp } from '../../context/AppContext';
import { useAutoSaveHistory, useSolverState } from '../../hooks/useSolverState';
import { CurveModGraph } from './panels/ExtraGraphs';
import {
  EngineMessage,
  FactList,
  IntegerField,
  MathBox,
  ModeTabs,
  Panel,
  PanelHeading,
  SaveToHistoryButton,
  SolverHeader,
  StepList,
} from '../ui/SolverPrimitives';

const MODES = [
  { id: 'points', labelKey: 'solvers.ec.modePoints' },
  { id: 'add', labelKey: 'solvers.ec.modeAdd' },
  { id: 'multiply', labelKey: 'solvers.ec.modeMultiply' },
];

/** How many points or multiples are written out as chips. */
const CHIP_LIMIT = 120;

const pointText = (P) => (P === null ? '𝒪' : `(${P.x}, ${P.y})`);

function PointChips({ items }) {
  return (
    <ul className="flex flex-wrap gap-1.5 list-none">
      {items.map(({ key, text }) => (
        <li key={key} className="px-2 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs font-mono break-all">
          {text}
        </li>
      ))}
    </ul>
  );
}

export default function EllipticCurvesSolver() {
  const { t } = useApp();
  const { values, setValue, save, justSaved } = useSolverState('elliptic_curves', {
    mode: 'points',
    a: '2',
    b: '2',
    p: '17',
    x1: '5',
    y1: '1',
    x2: '9',
    y2: '16',
    k: '7',
  });
  const { mode, a, b, p, x1, y1, x2, y2, k } = values;

  const result = useMemo(() => {
    if (mode === 'add') return addOnCurve(a, b, p, x1, y1, x2, y2);
    if (mode === 'multiply') return multiplyOnCurve(a, b, p, x1, y1, k);
    return curvePoints(a, b, p);
  }, [mode, a, b, p, x1, y1, x2, y2, k]);
  const all = useMemo(() => {
    const listed = parseBigInt(p) !== null && parseBigInt(p) <= CURVE_LIST_LIMIT ? curvePoints(a, b, p) : null;
    return listed?.ok ? listed : null;
  }, [a, b, p]);

  let summary = null;
  if (result.ok) {
    const { a: ra, b: rb, p: rp } = result;
    const curve = `y^2 \\equiv x^3 + ${ra}x + ${rb} \\pmod{${rp}}: \\;`;
    summary = mode === 'points' ? `${curve} \\#E = ${result.order}` : `${curve} ${result.latex}`;
  }
  useAutoSaveHistory('elliptic_curves', values, summary);

  const field = (key, labelKey) => (
    <IntegerField
      label={t(labelKey)}
      value={values[key]}
      onChange={(next) => setValue(key, next)}
      invalid={parseBigInt(values[key]) === null}
    />
  );

  return (
    <div className="space-y-6">
      <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
        <SolverHeader titleKey="topics.elliptic_curves.title" badge="y² ≡ x³ + ax + b (mod p)" />
        <ModeTabs modes={MODES} value={mode} onChange={(next) => setValue('mode', next)} label={t('solvers.modeLabel')} />
        <p className="text-xs text-slate-400 leading-relaxed">{t(`solvers.ec.explain.${mode}`)}</p>
        <div className="grid grid-cols-3 gap-3">
          {field('a', 'fields.coefficientA')}
          {field('b', 'fields.coefficientB')}
          {field('p', 'fields.primeP')}
        </div>
        {mode !== 'points' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {field('x1', 'fields.pointPx')}
            {field('y1', 'fields.pointPy')}
            {mode === 'add' && field('x2', 'fields.pointQx')}
            {mode === 'add' && field('y2', 'fields.pointQy')}
            {mode === 'multiply' && field('k', 'fields.multiplierK')}
          </div>
        )}
        <div className="flex justify-end">
          <SaveToHistoryButton onSave={() => save(summary)} justSaved={justSaved} disabled={!summary} />
        </div>
      </div>

      {!result.ok ? (
        <EngineMessage code={result.code} vars={result.vars} title={t('solvers.invalidInputTitle')} />
      ) : (
        <Panel tone="emerald">
          {mode === 'points' && (
            <>
              <PanelHeading Icon={Spline} tone="emerald">
                {t('solvers.ec.countHeading', { count: result.order })}
              </PanelHeading>
              <MathBox math={`|\\#E - (p + 1)| = |${result.order} - ${result.p + 1n}| \\le 2\\sqrt{${result.p}}`} />
              <p className="text-xs text-slate-400 leading-relaxed">
                {t('solvers.ec.hasseNote', { low: result.hasse.low, high: result.hasse.high })}
              </p>
              <CurveModGraph curve={result} points={result.points} />
              <PointChips
                items={[
                  { key: 'O', text: '𝒪' },
                  ...result.points.slice(0, CHIP_LIMIT).map((P) => ({ key: pointText(P), text: pointText(P) })),
                ]}
              />
              {result.points.length > CHIP_LIMIT && (
                <p className="text-xs text-slate-500">
                  {t('solvers.listTruncated', { shown: CHIP_LIMIT + 1, total: result.order })}
                </p>
              )}
            </>
          )}

          {mode === 'add' && (
            <>
              <PanelHeading Icon={Plus} tone="emerald">
                {t('solvers.ec.sumHeading')}
              </PanelHeading>
              <MathBox math={result.latex} />
              <StepList steps={result.steps} />
              {all && (
                <CurveModGraph
                  curve={result}
                  points={all.points}
                  marks={
                    result.kind === 'tangent'
                      ? [{ point: result.P, label: 'P' }, { point: result.sum, label: '2P' }]
                      : [{ point: result.P, label: 'P' }, { point: result.Q, label: 'Q' }, { point: result.sum, label: 'P+Q' }]
                  }
                />
              )}
            </>
          )}

          {mode === 'multiply' && (
            <>
              <PanelHeading Icon={Repeat} tone="emerald">
                {t('solvers.ec.multipleHeading')}
              </PanelHeading>
              <MathBox math={result.latex} />
              <FactList items={[{ label: t('solvers.ec.pointOrder'), value: result.order ?? t('solvers.ec.orderUnknown') }]} />
              {all && (
                <CurveModGraph
                  curve={result}
                  points={all.points}
                  marks={
                    result.k === 1n
                      ? [{ point: result.P, label: 'P' }]
                      : [{ point: result.P, label: 'P' }, { point: result.result, label: 'kP' }]
                  }
                />
              )}
              <PointChips items={result.multiples.map((m) => ({ key: m.k, text: `${m.k}P = ${pointText(m.point)}` }))} />
              {(result.order === null || result.order > result.multiples.length) && (
                <p className="text-xs text-slate-500">{t('solvers.ec.multiplesTruncated', { shown: result.multiples.length })}</p>
              )}
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
