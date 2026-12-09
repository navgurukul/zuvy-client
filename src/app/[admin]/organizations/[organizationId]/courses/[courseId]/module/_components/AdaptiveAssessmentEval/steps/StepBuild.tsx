import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { useBuildPoolEval } from '@/hooks/adaptiveAssessmentEval/useBuildPoolEval';
import { BuildPoolResponse } from '@/hooks/adaptiveAssessmentEval/types';
import { WizardCtx } from '../types';
import { Notice, errorText } from '@/components/adaptiveAssessment/evalUi';

/** Refusals that mean the table on step 2 needs another look (guide 3.5). */
const BACK_TO_TABLE: Record<string, string> = {
  POOL_SHORT: 'The question bank no longer covers the table.',
  DISTRIBUTION_MISSING: 'No question table was saved.',
  DISTRIBUTION_TOTAL_MISMATCH: "The table doesn't add up to the questions per set.",
  LEVEL_SIGNAL_INVALID: 'The level signal is missing.',
};

export function StepBuild({ ctx }: { ctx: WizardCtx }) {
  const A = ctx.assessment;
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const { buildPool } = useBuildPoolEval(ctx.orgId);
  const [result, setResult] = useState<BuildPoolResponse | null>(null);
  const [state, setState] = useState<'building' | 'done' | 'error'>(A.pool.status === 'built' ? 'done' : 'building');
  const [error, setError] = useState<string | null>(null);

  const build = useCallback(async () => {
    setState('building');
    setError(null);
    const { data, error } = await buildPool(A.id);
    if (error) {
      if (ctxRef.current.handleError(error)) return;
      const why = error.code ? BACK_TO_TABLE[error.code] : undefined;
      if (why) {
        toast({ title: "Couldn't build the sets", description: `${why} Check step 2.`, variant: 'destructive' });
        ctxRef.current.goTo(2, true);
        return;
      }
      setError(
        error.code === 'POOL_MIX_MISMATCH'
          ? "The sets came out with the wrong difficulty mix. This shouldn't happen: try again, and report it if it keeps happening."
          : errorText(error)
      );
      setState('error');
      return;
    }
    setResult(data);
    setState('done');
    ctxRef.current.refresh();
  }, [A.id, buildPool]);

  // Build once on arrival unless the sets are already built and up to date. The ref survives React's dev double-mount.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (A.pool.status !== 'built') build();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = <K extends BuildPoolResponse['steps'][number]['key']>(key: K) =>
    result?.steps.find((s) => s.key === key) as Extract<BuildPoolResponse['steps'][number], { key: K }> | undefined;
  const common = step('common_picked')?.count ?? A.pool.common;
  const unique = step('unique_assigned')?.perSet ?? A.pool.unique;
  const mix = step('mix_checked')?.mixPerSet ?? A.pool.mixPerSet;
  const levels = (result?.sets ?? A.pool.sets).map((s) => s.levelCode).filter(Boolean).join(', ') || 'A+, A, B, C, D, E';
  const done = state === 'done';

  const lines = A.isBaseline
    ? [`Picked ${unique || A.questionsPerSet} questions for the one set every student takes`, 'Checking difficulty mix']
    : [`Picked ${common} common questions for every set`, `Assigning ${unique} unique questions to each set (${levels})`, 'Checking difficulty mix per set'];

  return (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-[540px] rounded-lg border border-border bg-card p-8 text-center shadow-sm">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          {done ? <Check size={24} /> : state === 'building' ? <Loader2 size={24} className="animate-spin" /> : <RefreshCw size={22} />}
        </span>
        <h3 className="m-0 mb-1 text-lg font-bold">{done ? 'Your question pool is ready' : 'Building your question pool'}</h3>
        <p className="m-0 mb-6 text-sm text-muted-foreground">
          {done ? 'Review the sets before you publish.' : 'This usually takes under a minute. Keep this page open.'}
        </p>
        <ul className="m-0 mb-5 list-none space-y-3 p-0 text-left text-sm">
          {lines.map((line, i) => (
            <li key={line} className="flex items-center gap-3">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full ${done ? 'bg-green-50 text-green-600' : 'bg-muted text-muted-foreground'}`}>
                {done ? <Check size={12} /> : state === 'building' ? <Loader2 size={12} className="animate-spin" /> : null}
              </span>
              <span className={done ? '' : 'text-muted-foreground'}>
                {line}
                {done && i === lines.length - 1 && ` — ${mix.easy} Easy · ${mix.medium} Medium · ${mix.hard} Hard`}
              </span>
            </li>
          ))}
        </ul>
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className={`h-full bg-primary transition-all duration-500 ${done ? 'w-full' : state === 'building' ? 'w-1/2 animate-pulse' : 'w-0'}`} />
        </div>
        {error && (
          <Notice tone="error" className="mb-4">
            {error}
          </Notice>
        )}
        {state === 'error' ? (
          <Button className="w-full" onClick={build}>
            <RefreshCw size={14} className="mr-2" /> Try again
          </Button>
        ) : (
          <Button className="w-full" disabled={!done} onClick={() => ctx.goTo(4)}>
            Review sets
          </Button>
        )}
      </div>
      <div className="mt-4 flex gap-4 text-sm">
        <button type="button" className="font-semibold text-muted-foreground hover:underline" onClick={() => ctx.goTo(2)} disabled={state === 'building'}>
          Back to topics
        </button>
        {done && (
          <button type="button" className="font-semibold text-primary hover:underline" onClick={build}>
            Build the sets again
          </button>
        )}
      </div>
    </div>
  );
}
