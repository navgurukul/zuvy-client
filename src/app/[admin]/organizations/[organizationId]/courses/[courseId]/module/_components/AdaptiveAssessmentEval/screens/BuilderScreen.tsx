import React from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import { AdaptiveAssessment } from '@/hooks/adaptiveAssessmentEval/types';
import { BaselineBadge, IdChip, StatusBadge } from '@/components/adaptiveAssessment/evalUi';

export const STEPS = ['Details', 'Topics & Level signal', 'Build pool', 'Review', 'Settings', 'Publish'];

/** Whether wizard step i (1 to 6) can be opened for this assessment. */
export function stepReachable(A: AdaptiveAssessment | null, i: number): boolean {
  if (i === 1) return true;
  if (!A) return false;
  if (i === 2) return true;
  if (i === 3) return A.distribution.length > 0;
  if (A.pool.status !== 'built') return false;
  return i < 6 || A.settings.timeLimitMinutes !== null;
}

interface BuilderScreenProps {
  step: number;
  assessment: AdaptiveAssessment | null;
  onStep: (step: number) => void;
  onList: () => void;
  children: React.ReactNode;
}

export function BuilderScreen({ step, assessment: A, onStep, onList, children }: BuilderScreenProps) {
  return (
    <div className="mx-auto w-full max-w-[1000px] px-6 py-5 text-left">
      <button type="button" onClick={onList} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft size={14} /> All adaptive assessments in this module
      </button>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="m-0 text-xl font-bold">{A?.title || 'Adaptive Assessment'}</h2>
          {A && <IdChip>Assessment #{A.id}</IdChip>}
        </div>
        <div className="flex items-center gap-2">
          {A?.isBaseline && <BaselineBadge />}
          {A ? (
            <StatusBadge status={A.displayStatus} />
          ) : (
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">Not created yet</span>
          )}
        </div>
      </div>

      <nav aria-label="Wizard steps" className="mb-6 flex items-center gap-2 overflow-x-auto py-1">
        {STEPS.map((label, idx) => {
          const i = idx + 1;
          const active = i === step;
          const done = i < step;
          const reachable = !active && stepReachable(A, i);
          return (
            <React.Fragment key={label}>
              {idx > 0 && <div className={`h-px min-w-[16px] flex-1 ${i <= step ? 'bg-primary' : 'bg-border'}`} />}
              <button
                type="button"
                disabled={!reachable}
                aria-current={active ? 'step' : undefined}
                onClick={() => onStep(i)}
                className={`flex shrink-0 items-center gap-2 text-[13px] font-semibold disabled:cursor-default ${active || done ? 'text-foreground' : 'text-muted-foreground'}`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold ${
                    active ? 'border-primary bg-primary text-primary-foreground' : done ? 'border-primary text-primary' : 'border-border bg-muted/60'
                  }`}
                >
                  {done ? <Check size={13} /> : i}
                </span>
                {label}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
