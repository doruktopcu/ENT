import React, { useMemo } from 'react';
import { Divide, Repeat } from 'lucide-react';
import { parseBigInt } from '../../utils/numberTheoryEngine';
import { expandFraction, repeatingToFraction } from '../../utils/extraEngine';
import { useApp } from '../../context/AppContext';
import { useAutoSaveHistory, useSolverState } from '../../hooks/useSolverState';
import { RemainderGraph } from './panels/ExtraGraphs';
import {
  EngineMessage,
  FactList,
  IntegerField,
  MathBox,
  ModeTabs,
  Panel,
  PanelHeading,
  SaveToHistoryButton,
  ScrollableTable,
  SolverHeader,
  StepList,
  TextField,
} from '../ui/SolverPrimitives';

const MODES = [
  { id: 'expand', labelKey: 'solvers.expansion.modeExpand' },
  { id: 'fraction', labelKey: 'solvers.expansion.modeFraction' },
];

export default function DecimalExpansionsSolver() {
  const { t } = useApp();
  const { values, setValue, save, justSaved } = useSolverState('decimal_expansions', {
    mode: 'expand',
    a: '1',
    b: '7',
    base: '10',
    repeating: '0.1(6)',
  });
  const { mode } = values;

  const result = useMemo(
    () => (mode === 'expand' ? expandFraction(values.a, values.b, values.base) : repeatingToFraction(values.repeating)),
    [mode, values.a, values.b, values.base, values.repeating]
  );

  let summary = null;
  if (result.ok) {
    if (mode === 'fraction') summary = `x = ${result.latex}`;
    else summary = result.latex ?? `\\frac{${result.a}}{${result.b}} = \\mathtt{${result.plain.slice(0, 24)}}\\dots`;
  }
  useAutoSaveHistory('decimal_expansions', values, summary);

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
        <SolverHeader titleKey="topics.decimal_expansions.title" badge="1/7 = 0.(142857)" />
        <ModeTabs modes={MODES} value={mode} onChange={(next) => setValue('mode', next)} label={t('solvers.modeLabel')} />
        <p className="text-xs text-slate-400 leading-relaxed">{t(`solvers.expansion.explain.${mode}`)}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {mode === 'expand' && field('a', 'fields.numerator')}
          {mode === 'expand' && field('b', 'fields.denominator')}
          {mode === 'expand' && field('base', 'fields.numberBase')}
          {mode === 'fraction' && (
            <TextField
              className="sm:col-span-2"
              label={t('fields.repeatingNumber')}
              value={values.repeating}
              onChange={(next) => setValue('repeating', next)}
              invalid={!result.ok}
            />
          )}
        </div>
        <div className="flex justify-end">
          <SaveToHistoryButton onSave={() => save(summary)} justSaved={justSaved} disabled={!summary} />
        </div>
      </div>

      {!result.ok && <EngineMessage code={result.code} vars={result.vars} title={t('solvers.invalidInputTitle')} />}

      {result.ok && mode === 'expand' && (
        <Panel tone="emerald">
          <PanelHeading Icon={Repeat} tone="emerald">
            {result.terminates
              ? t('solvers.expansion.terminates', { count: result.preperiod })
              : t('solvers.expansion.repeats', { period: result.period })}
          </PanelHeading>
          {result.latex ? (
            <MathBox math={result.latex} />
          ) : (
            <p className="text-xs font-mono bg-slate-950 p-3 rounded-xl border border-slate-800 text-amber-300 break-all">{result.plain}</p>
          )}
          <FactList
            items={[
              { label: t('solvers.expansion.preperiod'), value: result.preperiod },
              { label: t('solvers.expansion.period'), value: result.period },
            ]}
          />
          {!result.terminates && (
            <>
              <p className="text-xs text-slate-400 leading-relaxed">{t('solvers.expansion.orderNote', { base: result.base, core: result.core })}</p>
              <MathBox math={`\\operatorname{ord}_{${result.core}}(${result.base}) = ${result.period}`} />
            </>
          )}
          {!result.terminates && result.isPrimeDenominator && (
            <p className="text-xs text-slate-300">
              {t(result.fullPeriod ? 'solvers.expansion.fullPeriod' : 'solvers.expansion.shortPeriod', {
                b: result.b,
                base: result.base,
                max: result.b - 1n,
              })}
            </p>
          )}
          <RemainderGraph result={result} />
          {result.remainders.length > 0 && (
            <ScrollableTable maxHeightClass="max-h-64 overflow-y-auto">
              <thead className="bg-slate-900 text-amber-400 sticky top-0">
                <tr>
                  <th scope="col" className="p-2 font-sans">{t('solvers.step')}</th>
                  <th scope="col" className="p-2 font-sans">{t('solvers.remainder')}</th>
                  <th scope="col" className="p-2">{`${result.base} · r`}</th>
                  <th scope="col" className="p-2 font-sans">{t('solvers.expansion.digit')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {result.remainders.map((r, index) => (
                  <tr key={index}>
                    <td className="p-2 text-slate-400">{index + 1}</td>
                    <td className="p-2 text-slate-300">{r.toString()}</td>
                    <td className="p-2 text-slate-300">{(r * result.base).toString()}</td>
                    <td className={`p-2 font-bold ${index < result.preperiod ? 'text-slate-300' : 'text-emerald-300'}`}>
                      {result.digits[index]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ScrollableTable>
          )}
          {result.digits.length > result.remainders.length && (
            <p className="text-xs text-slate-500">
              {t('solvers.listTruncated', { shown: result.remainders.length, total: result.digits.length })}
            </p>
          )}
        </Panel>
      )}

      {result.ok && mode === 'fraction' && (
        <Panel tone="emerald">
          <PanelHeading Icon={Divide} tone="emerald">
            {t('solvers.expansion.fractionHeading')}
          </PanelHeading>
          <MathBox math={`x = ${result.latex}`} />
          {result.negative && <p className="text-xs text-slate-400">{t('solvers.expansion.negativeNote')}</p>}
          <StepList steps={result.steps} />
        </Panel>
      )}
    </div>
  );
}
