import React, { useMemo } from 'react';
import { Sigma, Triangle } from 'lucide-react';
import { parseBigInt } from '../../utils/numberTheoryEngine';
import { factorialValuation, lucasBinomial } from '../../utils/extraEngine';
import { useApp } from '../../context/AppContext';
import { useAutoSaveHistory, useSolverState } from '../../hooks/useSolverState';
import { PascalGraph } from './panels/ExtraGraphs';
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
} from '../ui/SolverPrimitives';

const MODES = [
  { id: 'factorial', labelKey: 'solvers.fact.modeFactorial' },
  { id: 'binomial', labelKey: 'solvers.fact.modeBinomial' },
];

export default function FactorialsSolver() {
  const { t } = useApp();
  const { values, setValue, save, justSaved } = useSolverState('factorials_binomials', {
    mode: 'factorial',
    n: '100',
    p: '5',
    bn: '20',
    bk: '6',
    bp: '3',
  });
  const { mode } = values;

  const factorial = useMemo(
    () => (mode === 'factorial' ? factorialValuation(values.n, values.p) : null),
    [mode, values.n, values.p]
  );
  const binomial = useMemo(
    () => (mode === 'binomial' ? lucasBinomial(values.bn, values.bk, values.bp) : null),
    [mode, values.bn, values.bk, values.bp]
  );
  const result = factorial ?? binomial;

  let summary = null;
  if (factorial?.ok) summary = `v_{${factorial.p}}(${factorial.n}!) = ${factorial.exponent}`;
  if (binomial?.ok) summary = `\\binom{${binomial.n}}{${binomial.k}} \\equiv ${binomial.value} \\pmod{${binomial.p}}`;
  useAutoSaveHistory('factorials_binomials', values, summary);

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
        <SolverHeader titleKey="topics.factorials_binomials.title" badge="vₚ(n!) · C(n, k) mod p" />
        <ModeTabs modes={MODES} value={mode} onChange={(next) => setValue('mode', next)} label={t('solvers.modeLabel')} />
        <p className="text-xs text-slate-400 leading-relaxed">{t(`solvers.fact.explain.${mode}`)}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {mode === 'factorial' && field('n', 'fields.integerN')}
          {mode === 'factorial' && field('p', 'fields.primeP')}
          {mode === 'binomial' && field('bn', 'fields.integerN')}
          {mode === 'binomial' && field('bk', 'fields.integerK')}
          {mode === 'binomial' && field('bp', 'fields.primeP')}
        </div>
        <div className="flex justify-end">
          <SaveToHistoryButton onSave={() => save(summary)} justSaved={justSaved} disabled={!summary} />
        </div>
      </div>

      {!result.ok && <EngineMessage code={result.code} vars={result.vars} title={t('solvers.invalidInputTitle')} />}

      {factorial?.ok && (
        <Panel tone="emerald">
          <PanelHeading Icon={Sigma} tone="emerald">
            {t('solvers.fact.exponentHeading', { p: factorial.p, n: factorial.n, e: factorial.exponent })}
          </PanelHeading>
          <MathBox math={factorial.latex} />
          {factorial.rows.length > 0 && (
            <ScrollableTable maxHeightClass="max-h-64 overflow-y-auto">
              <thead className="bg-slate-900 text-amber-400 sticky top-0">
                <tr>
                  <th scope="col" className="p-2">i</th>
                  <th scope="col" className="p-2">pⁱ</th>
                  <th scope="col" className="p-2">⌊n / pⁱ⌋</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {factorial.rows.map((row) => (
                  <tr key={row.i}>
                    <td className="p-2 text-slate-400">{row.i}</td>
                    <td className="p-2 text-slate-300">{row.power.toString()}</td>
                    <td className="p-2 text-emerald-300">{row.count.toString()}</td>
                  </tr>
                ))}
              </tbody>
            </ScrollableTable>
          )}
          <p className="text-xs text-slate-400 leading-relaxed">
            {t('solvers.fact.digitSumNote', { p: factorial.p, sum: factorial.digitSum })}
          </p>
          <MathBox math={factorial.digitLatex} />
          <FactList items={[{ label: t('solvers.fact.trailingZeros', { n: factorial.n }), value: factorial.trailingZeros.toString() }]} />
        </Panel>
      )}

      {binomial?.ok && (
        <Panel tone="emerald">
          <PanelHeading Icon={Triangle} tone="emerald">
            {t('solvers.fact.binomialHeading', { p: binomial.p })}
          </PanelHeading>
          <MathBox math={binomial.latex} />
          <ScrollableTable maxHeightClass="max-h-64 overflow-y-auto">
            <thead className="bg-slate-900 text-amber-400 sticky top-0">
              <tr>
                <th scope="col" className="p-2">pⁱ</th>
                <th scope="col" className="p-2">nᵢ</th>
                <th scope="col" className="p-2">kᵢ</th>
                <th scope="col" className="p-2">C(nᵢ, kᵢ) mod p</th>
                <th scope="col" className="p-2 font-sans">{t('solvers.fact.carry')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {binomial.rows.map((row) => (
                <tr key={row.i}>
                  <td className="p-2 text-slate-400">{`${binomial.p}^${row.i}`}</td>
                  <td className="p-2 text-slate-300">{row.nDigit.toString()}</td>
                  <td className="p-2 text-slate-300">{row.kDigit.toString()}</td>
                  <td className={`p-2 ${row.value === 0n ? 'text-rose-300' : 'text-emerald-300'}`}>{row.value.toString()}</td>
                  <td className="p-2 text-amber-300">{row.carry ? '✓' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </ScrollableTable>
          <p className="text-xs text-slate-300 leading-relaxed">
            {t(binomial.carries > 0 ? 'solvers.fact.kummerSome' : 'solvers.fact.kummerNone', {
              count: binomial.carries,
              p: binomial.p,
            })}
          </p>
          <PascalGraph p={binomial.p} n={binomial.n} k={binomial.k} />
        </Panel>
      )}
    </div>
  );
}
