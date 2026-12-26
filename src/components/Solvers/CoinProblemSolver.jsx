import React, { useMemo } from 'react';
import { Coins, Wallet } from 'lucide-react';
import { parseBigInt } from '../../utils/numberTheoryEngine';
import { coinProblem } from '../../utils/extraEngine';
import { useApp } from '../../context/AppContext';
import { useAutoSaveHistory, useSolverState } from '../../hooks/useSolverState';
import { CoinGraph } from './panels/ExtraGraphs';
import {
  EngineMessage,
  FactList,
  IntegerField,
  MathBox,
  Panel,
  PanelHeading,
  ResidueChips,
  SaveToHistoryButton,
  SolverHeader,
  TextField,
} from '../ui/SolverPrimitives';

export default function CoinProblemSolver() {
  const { t } = useApp();
  const { values, setValue, save, justSaved } = useSolverState('coin_problem', { coins: '6, 9, 20', target: '44' });
  const result = useMemo(() => coinProblem(values.coins, values.target), [values.coins, values.target]);

  const summary = result.ok ? result.formulaLatex : null;
  useAutoSaveHistory('coin_problem', values, summary);

  return (
    <div className="space-y-6">
      <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
        <SolverHeader titleKey="topics.coin_problem.title" badge="g(a, b) = ab − a − b" />
        <p className="text-xs text-slate-400 leading-relaxed">{t('solvers.coins.explain')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <TextField
            className="sm:col-span-2"
            label={t('fields.coinList')}
            value={values.coins}
            onChange={(next) => setValue('coins', next)}
            invalid={!result.ok && parseBigInt(values.target) !== null}
          />
          <IntegerField
            label={t('fields.amount')}
            value={values.target}
            onChange={(next) => setValue('target', next)}
            invalid={parseBigInt(values.target) === null}
          />
        </div>
        <div className="flex justify-end">
          <SaveToHistoryButton onSave={() => save(summary)} justSaved={justSaved} disabled={!summary} />
        </div>
      </div>

      {!result.ok ? (
        <EngineMessage code={result.code} vars={result.vars} title={t('solvers.invalidInputTitle')} />
      ) : (
        <>
          <Panel tone="emerald">
            <PanelHeading Icon={Coins} tone="emerald">
              {result.frobenius < 0
                ? t('solvers.coins.everyAmount')
                : t('solvers.coins.largest', { f: result.frobenius })}
            </PanelHeading>
            {result.frobenius >= 0 && (
              <>
                <MathBox math={result.formulaLatex} />
                <FactList items={[{ label: t('solvers.coins.gapCount'), value: result.gaps }]} />
                {result.coins.length > 2 && <p className="text-xs text-slate-400 leading-relaxed">{t('solvers.coins.noFormula')}</p>}
                <CoinGraph result={result} />
                <div className="text-xs font-semibold text-slate-300">{t('solvers.coins.gapHeading')}</div>
                <ResidueChips values={result.gapList} tone="rose" />
                {result.gaps > result.gapList.length && (
                  <p className="text-xs text-slate-500">
                    {t('solvers.listTruncated', { shown: result.gapList.length, total: result.gaps })}
                  </p>
                )}
              </>
            )}
          </Panel>
          <Panel tone={result.payable ? 'emerald' : 'rose'}>
            <PanelHeading Icon={Wallet} tone={result.payable ? 'emerald' : 'rose'}>
              {t(result.payable ? 'solvers.coins.payable' : 'solvers.coins.notPayable', { n: result.target })}
            </PanelHeading>
            {result.payable && <MathBox math={result.paymentLatex} />}
          </Panel>
        </>
      )}
    </div>
  );
}
