import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePublishAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/usePublishAdaptiveAssessmentEval';
import { AdaptiveAssessment, PublishAssessmentBody } from '@/hooks/adaptiveAssessmentEval/types';
import { WizardCtx } from '../types';
import { CARD, DateTimeField, EMPTY_DT, Notice, errorText, istParts, istToIso, scheduleProblem } from '@/components/adaptiveAssessment/evalUi';

type Mode = 'now' | 'schedule' | 'draft';
const TABS: [Mode, string][] = [
  ['now', 'Publish Now'],
  ['schedule', 'Schedule for Future'],
  ['draft', 'Save as Draft'],
];

export function StepPublish({ ctx, onDone }: { ctx: WizardCtx; onDone: (a: AdaptiveAssessment) => void }) {
  const A = ctx.assessment;
  const [mode, setMode] = useState<Mode>(A.schedule.startDatetime ? 'schedule' : 'now');
  const [start, setStart] = useState(A.schedule.startDatetime ? istParts(A.schedule.startDatetime) : EMPTY_DT);
  const [end, setEnd] = useState(A.schedule.endDatetime ? istParts(A.schedule.endDatetime) : EMPTY_DT);
  const [failure, setFailure] = useState<{ text: string; step?: number; label?: string } | null>(null);
  const { publishAssessment, isLoading } = usePublishAdaptiveAssessmentEval(ctx.orgId);

  const problem = mode === 'draft' ? null : scheduleProblem(mode, start, end);
  const today = istParts().date;

  const submit = async () => {
    if (problem) return;
    setFailure(null);
    const body: PublishAssessmentBody =
      mode === 'draft'
        ? { mode }
        : mode === 'now'
          ? { mode, ...(end.date && end.time ? { endDatetime: istToIso(end) } : {}) }
          : { mode, startDatetime: istToIso(start), endDatetime: istToIso(end) };
    const { data, error } = await publishAssessment(A.id, body);
    if (error) {
      if (ctx.handleError(error)) return;
      if (error.code === 'POOL_NOT_BUILT')
        setFailure({ text: 'The question sets are missing or out of date. Build the pool again before publishing.', step: 3, label: 'Build the pool' });
      else if (error.code === 'SETTINGS_INCOMPLETE') {
        const missing: string[] = error.details?.missing ?? [];
        setFailure({ text: `Settings aren't finished${missing.length ? `: ${missing.join(', ')}` : ''}.`, step: 5, label: 'Go to Settings' });
      } else setFailure({ text: errorText(error) });
      return;
    }
    ctx.setAssessment(data);
    onDone(data);
  };

  return (
    <div className="max-w-[640px] space-y-4">
      <div className={CARD}>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="m-0 text-base font-bold">Publish</h4>
          <span className="text-xs text-muted-foreground">
            All times in <span className="rounded bg-muted px-1.5 py-0.5 font-semibold">IST</span>
          </span>
        </div>
        <div role="tablist" className="mb-5 flex border-b border-border">
          {TABS.map(([m, label]) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setFailure(null);
              }}
              className={`flex-1 border-b-2 px-3 py-2.5 text-sm font-semibold ${mode === m ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === 'draft' ? (
          <p className="m-0 text-sm text-muted-foreground">
            Keeps it as a draft. Students don&apos;t see it, and you can come back to publish or schedule it.
          </p>
        ) : (
          <div className="space-y-4">
            {mode === 'schedule' && <DateTimeField label="Start Date and Time" required value={start} onChange={setStart} minDate={today} />}
            <DateTimeField
              label={mode === 'now' ? 'End Date and Time (optional)' : 'End Date and Time'}
              required={mode === 'schedule'}
              value={end}
              onChange={setEnd}
              minDate={mode === 'schedule' && start.date ? start.date : today}
            />
            {mode === 'schedule' && <p className="m-0 text-xs text-muted-foreground">Dates before the start date are unavailable.</p>}
            {mode === 'now' && !end.date && !end.time && (
              <Notice tone="warn">
                With no end time it stays live until someone ends it. Until then it can&apos;t be edited or deleted, and students
                don&apos;t see which answers were right.
              </Notice>
            )}
            {problem && <Notice tone="warn">{problem}</Notice>}
            <p className="m-0 text-xs text-muted-foreground">
              Students see only the most recently published or scheduled adaptive assessment in a module, so this one replaces
              the one they see now.
            </p>
          </div>
        )}

        {failure && (
          <Notice
            tone="error"
            className="mt-4"
            action={
              failure.step && (
                <Button size="sm" variant="outline" onClick={() => ctx.goTo(failure.step!, true)}>
                  {failure.label}
                </Button>
              )
            }
          >
            {failure.text}
          </Notice>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => ctx.goTo(5)} disabled={isLoading}>
            Back
          </Button>
          <Button onClick={submit} disabled={!!problem || isLoading}>
            {isLoading && <Loader2 size={14} className="mr-2 animate-spin" />}
            {mode === 'now' ? 'Publish Now' : mode === 'schedule' ? 'Schedule Assessment' : 'Save as Draft'}
          </Button>
        </div>
        {mode !== 'draft' && (
          <p className="m-0 mt-2 text-right text-xs text-muted-foreground">
            The schedule is checked again when you click. If a time has passed by then, publishing is blocked.
          </p>
        )}
      </div>
    </div>
  );
}
