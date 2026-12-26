import React, { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { parseBigInt } from '../../utils/numberTheoryEngine';
import { decimalToContinued, fractionToContinued, parseDecimal, sqrtToContinued } from '../../utils/extraEngine';
import MathRender from '../MathRender';
import { useApp } from '../../context/AppContext';
import { useAutoSaveHistory, useSolverState } from '../../hooks/useSolverState';
import { ContinuedFractionGraph } from './panels/ExtraGraphs';
import {
  EngineMessage,
  IntegerField,
  MathBox,
  ModeTabs,
  Panel,
  PanelHeading,
  SaveToHistoryButton,
  ScrollableTable,
  SolverHeader,
  TextField,
} from '../ui/SolverPrimitives';

const MODES = [
  { id: 'fraction', labelKey: 'solvers.cf.modeFraction' },
  { id: 'decimal', labelKey: 'solvers.cf.modeDecimal' },
  { id: 'sqrt', labelKey: 'solvers.cf.modeSqrt' },
];

export default function ContinuedFractionsSolver() {
  const { t } = useApp();
  const { values, setValue, save, justSaved } = useSolverState('continued_fractions', {
    mode: 'fraction',
    p: '415',
    q: '93',
    x: '3.14159265',
    d: '23',
  });
  const { mode } = values;

  const result = useMemo(() => {
    if (mode === 'decimal') return decimalToContinued(values.x);
    if (mode === 'sqrt') return sqrtToContinued(values.d);
    return fractionToContinued(values.p, values.q);
  }, [mode, values.p, values.q, values.x, values.d]);

  const summary = result.ok ? result.latex : null;
  useAutoSaveHistory('continued_fractions', values, summary);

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
        <SolverHeader titleKey="topics.continued_fractions.title" badge="[a₀; a₁, a₂, …]" />
        <ModeTabs modes={MODES} value={mode} onChange={(next) => setValue('mode', next)} label={t('solvers.modeLabel')} />
        <p className="text-xs text-slate-400 leading-relaxed">{t(`solvers.cf.explain.${mode}`)}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode === 'fraction' && field('p', 'fields.numerator')}
          {mode === 'fraction' && field('q', 'fields.denominator')}
          {mode === 'decimal' && (
            <TextField
              label={t('fields.decimalNumber')}
              value={values.x}
              onChange={(next) => setValue('x', next)}
              invalid={parseDecimal(values.x) === null}
            />
          )}
          {mode === 'sqrt' && field('d', 'fields.nonSquareD')}
        </div>
        <div className="flex justify-end">
          <SaveToHistoryButton onSave={() => save(summary)} justSaved={justSaved} disabled={!summary} />
        </div>
      </div>

      {!result.ok ? (
        <EngineMessage code={result.code} vars={result.vars} title={t('solvers.invalidInputTitle')} />
      ) : (
        <Panel tone="emerald">
          <PanelHeading Icon={Layers} tone="emerald">
            {result.kind === 'sqrt'
              ? t('solvers.cf.periodHeading', { d: result.d, length: result.period.length })
              : t('solvers.cf.finiteHeading', { count: result.terms.length })}
          </PanelHeading>
          <MathBox math={result.latex} />
          {result.kind === 'fraction' && <ContinuedFractionGraph p={result.p} q={result.q} />}
          <p className="text-xs text-slate-400 leading-relaxed">{t('solvers.cf.convergentsExplain')}</p>
          <ScrollableTable maxHeightClass="max-h-80 overflow-y-auto">
            <thead className="bg-slate-900 text-amber-400 sticky top-0">
              <tr>
                <th scope="col" className="p-2">i</th>
                <th scope="col" className="p-2">aᵢ</th>
                <th scope="col" className="p-2 font-sans">{t('solvers.cf.convergent')}</th>
                <th scope="col" className="p-2 font-sans">{t('solvers.cf.error')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {result.convergents.map((c) => (
                <tr key={c.index}>
                  <td className="p-2 text-slate-400">{c.index}</td>
                  <td className="p-2 text-amber-300">{c.a.toString()}</td>
                  <td className="p-2 text-emerald-300">{`${c.h}/${c.k}`}</td>
                  <td className="p-2 text-slate-300 whitespace-nowrap">
                    <MathRender math={c.error} />
                  </td>
                </tr>
              ))}
            </tbody>
          </ScrollableTable>
          {result.truncated && <p className="text-xs text-amber-400">{t('solvers.cf.truncated')}</p>}
        </Panel>
      )}
    </div>
  );
}
