import React from 'react';
import { Loader2, Minus, Plus, RefreshCw } from 'lucide-react';
import { Difficulty, DistributionCheck, DistributionRow } from '@/hooks/adaptiveAssessmentEval/types';
import { CARD, DIFFS, DIFF_LABEL } from '@/components/adaptiveAssessment/evalUi';

/** Each count in the table is at most 200 (guide 3.4). */
export const CELL_MAX = 200;

interface QuestionDistributionProps {
  rows: DistributionRow[];
  check: DistributionCheck | null;
  questionsPerSet: number;
  isBaseline: boolean;
  checking: boolean;
  disabled?: boolean;
  onChange: (topicId: number, d: Difficulty, value: number) => void;
  onReset: () => void;
}

const pill = 'inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-medium';
const okPill = `${pill} border-green-300 bg-green-50 text-green-700 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-300`;
const badPill = `${pill} border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300`;

export function Stepper({
  value,
  min = 0,
  max = CELL_MAX,
  disabled,
  label,
  onChange,
}: {
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  label: string;
  onChange: (v: number) => void;
}) {
  const btn =
    'flex h-full w-8 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="inline-flex h-9 items-stretch overflow-hidden rounded-md border border-border bg-card">
      <button type="button" className={btn} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${label}`}>
        <Minus size={13} />
      </button>
      <span className="flex w-9 items-center justify-center text-sm font-semibold tabular-nums">{value}</span>
      <button type="button" className={btn} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label={`More ${label}`}>
        <Plus size={13} />
      </button>
    </div>
  );
}

export function QuestionDistribution({ rows, check, questionsPerSet, isBaseline, checking, disabled, onChange, onReset }: QuestionDistributionProps) {
  const perSet = rows.reduce((s, r) => s + r.easy + r.medium + r.hard, 0);
  const totalOk = perSet === questionsPerSet;

  return (
    <div className={CARD}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h4 className="m-0 mb-1 flex items-center gap-2 text-base font-bold">
            Question Distribution
            {checking && <Loader2 size={14} className="animate-spin text-muted-foreground" aria-label="Checking" />}
          </h4>
          <p className="m-0 text-[13px] text-muted-foreground">
            Proposed from availability. Change any number — each topic and difficulty is checked against the pool.
          </p>
        </div>
        {!disabled && rows.length > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted"
          >
            <RefreshCw size={14} /> Reset to proposed
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="py-6 text-center text-[13px] text-muted-foreground">
          Select topics above to set how many questions each set draws from them.
        </div>
      ) : (
        <>
          {check && (
            <div className="mb-4 rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 text-[13px] leading-relaxed">
              {isBaseline ? (
                <>
                  One set: every student gets the same <strong>{check.questionsPerSet} questions</strong>. Each cell needs
                  exactly its own count — <strong>{check.poolSize} questions</strong> in total.
                </>
              ) : (
                <>
                  Per set: <strong>{check.common} common</strong> (shared by all {check.sets} sets) +{' '}
                  <strong>{check.unique} unique</strong>. For each topic and difficulty, the pool needs{' '}
                  <strong>common + {check.sets} × unique</strong> — <strong>{check.poolSize} questions</strong> in total.
                </>
              )}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-3 pr-4 text-left font-medium">Topic</th>
                  {DIFFS.map((d) => (
                    <th key={d} className="px-2 py-3 text-center font-medium">
                      {DIFF_LABEL[d]}
                    </th>
                  ))}
                  <th className="px-2 py-3 text-center font-medium">Per set</th>
                  <th className="py-3 pl-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const t = check?.topics.find((x) => x.topicId === row.topicId);
                  return (
                    <tr key={row.topicId} className="border-b border-border">
                      <td className="py-4 pr-4 text-left font-medium">{row.topicName}</td>
                      {DIFFS.map((d) => {
                        const cell = t?.cells[d];
                        return (
                          <td key={d} className="px-2 py-4 text-center">
                            <Stepper
                              value={row[d]}
                              disabled={disabled}
                              label={`${DIFF_LABEL[d]} ${row.topicName} questions`}
                              onChange={(v) => onChange(row.topicId, d, v)}
                            />
                            <div className={`mt-1 text-[11px] ${cell && cell.short > 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>
                              {cell ? `needs ${cell.needs} · has ${cell.has}` : ' '}
                            </div>
                          </td>
                        );
                      })}
                      <td className="px-2 py-4 text-center font-semibold tabular-nums">{row.easy + row.medium + row.hard}</td>
                      <td className="py-4 pl-2 text-right">
                        {t && <span className={t.status === 'short' ? badPill : okPill}>{t.status === 'short' ? `${t.short} short` : 'Enough'}</span>}
                      </td>
                    </tr>
                  );
                })}
                <tr>
                  <td className="py-4 pr-4 text-left font-semibold">Total per set</td>
                  <td colSpan={3} />
                  <td className="px-2 py-4 text-center">
                    <span className={totalOk ? okPill : badPill}>
                      {perSet} / {questionsPerSet}
                    </span>
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          {!totalOk && (
            <p className="m-0 mt-2 text-left text-xs text-red-600 dark:text-red-400">
              Each set must have exactly {questionsPerSet} questions —{' '}
              {perSet < questionsPerSet ? `add ${questionsPerSet - perSet} more` : `remove ${perSet - questionsPerSet}`}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
