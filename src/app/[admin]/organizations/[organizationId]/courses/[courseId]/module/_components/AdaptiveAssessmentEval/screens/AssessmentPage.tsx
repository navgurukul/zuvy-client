import React, { useState } from 'react';
import { ChevronLeft, Eye, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { useChangeAssessmentScheduleEval } from '@/hooks/adaptiveAssessmentEval/useChangeAssessmentScheduleEval';
import { useEndAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useEndAdaptiveAssessmentEval';
import { AdaptiveAssessment, EvalApiError } from '@/hooks/adaptiveAssessmentEval/types';
import {
  BaselineBadge,
  CARD,
  DateTimeField,
  EMPTY_DT,
  IdChip,
  Notice,
  StatusBadge,
  errorText,
  fmtIST,
  istParts,
  istToIso,
  scheduleProblem,
  setLabel,
} from '@/components/adaptiveAssessment/evalUi';

interface AssessmentPageProps {
  assessment: AdaptiveAssessment;
  orgId?: number;
  canEdit: boolean;
  setAssessment: (a: AdaptiveAssessment) => void;
  refresh: () => Promise<void>;
  handleError: (e: EvalApiError) => boolean;
  onViewSets: () => void;
  onEdit: () => void;
  onSubmissions: () => void;
  onList: () => void;
}

function lifecycleText(A: AdaptiveAssessment) {
  const { startDatetime: start, endDatetime: end } = A.schedule;
  switch (A.displayStatus) {
    case 'draft':
      return "This is a draft. Students don't see it until you publish or schedule it.";
    case 'scheduled':
      return `Goes live on ${fmtIST(start)}. You can change the schedule until then. Editing is locked once it goes live.`;
    case 'published':
      return end
        ? `Live since ${fmtIST(start)}. Ends ${fmtIST(end)}. Editing is locked while it's live.`
        : `Live since ${fmtIST(start)}, with no end time. It stays live until you end it, and can't be edited or deleted until then.`;
    case 'ended':
      return `Ended ${fmtIST(end)}. Results are kept for reporting, and students can now see which answers were right.`;
  }
}

function studentsSee(A: AdaptiveAssessment) {
  if (A.visibility === 'hidden_newer_saved') return 'Nothing from this one. A newer assessment was saved after it, so students see that one instead.';
  if (A.visibility === 'draft') return 'Nothing yet.';
  if (A.visibility === 'ended' || A.displayStatus === 'ended') return 'Their results, and which answers were right.';
  if (A.displayStatus === 'scheduled') return `The chapter, marked "Opens ${fmtIST(A.schedule.startDatetime)}". They can't start it yet.`;
  return 'This assessment. They can start it until it ends.';
}

/** p9: one assessment after the wizard. */
export function AssessmentPage(props: AssessmentPageProps) {
  const { assessment: A, canEdit } = props;
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const steps = ['draft', 'scheduled', 'published', ...(A.displayStatus === 'ended' ? ['ended'] : [])];
  const reached = steps.indexOf(A.displayStatus);
  const { settings: S, pool } = A;
  const proctoring = [S.proctoring.copyPaste && 'Copy Paste', S.proctoring.tabChange && 'Tab Change'].filter(Boolean).join(', ');
  const first = pool.sets[0];
  const last = pool.sets[pool.sets.length - 1];

  const facts: [string, React.ReactNode][] = [
    [
      'Sets',
      !pool.sets.length
        ? 'Not built'
        : A.isBaseline
          ? `1 · Set #${first.id} (Baseline)`
          : `${pool.setCount} · Set #${first.id} to #${last.id} (${setLabel(first).replace('Set ', '')} to ${setLabel(last).replace('Set ', '')})`,
    ],
    ['Questions per set', A.isBaseline ? A.questionsPerSet : `${A.questionsPerSet} · ${pool.common} common + ${pool.unique} unique`],
    ['Passing %', S.passingPercentage !== null ? `${S.passingPercentage}%` : '—'],
    ['Topics', A.topics.map((t) => t.topicName).join(', ') || '—'],
    ['Proctoring', proctoring || 'Off'],
    ['Auto-submit', proctoring && S.proctoring.maxViolations ? `After ${S.proctoring.maxViolations} violations` : '—'],
  ];

  return (
    <div className="mx-auto w-full max-w-[1000px] px-6 py-5 text-left">
      <button type="button" onClick={props.onList} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft size={14} /> All adaptive assessments in this module
      </button>

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 mb-2 text-xl font-bold">{A.title}</h2>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={A.displayStatus} />
            {A.isBaseline && <BaselineBadge />}
            <IdChip>Assessment #{A.id}</IdChip>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {pool.status === 'built' && (
            <Button variant="outline" onClick={props.onViewSets}>
              View sets
            </Button>
          )}
          {(A.displayStatus === 'published' || A.displayStatus === 'ended') && (
            <Button variant="outline" onClick={props.onSubmissions}>
              Submissions
            </Button>
          )}
          {canEdit && !A.locked && (
            <Button variant="outline" onClick={props.onEdit}>
              Edit
            </Button>
          )}
          {canEdit && A.displayStatus === 'scheduled' && (
            <Button variant="outline" onClick={() => setScheduleOpen(true)}>
              Change schedule
            </Button>
          )}
          {canEdit && A.displayStatus === 'published' && (
            <Button variant="outline" className="border-red-300 text-red-600 hover:bg-red-50" onClick={() => setEndOpen(true)}>
              End now
            </Button>
          )}
        </div>
      </div>

      <div className={`${CARD} mb-4`}>
        <div className="mb-3 flex items-center gap-3 text-sm">
          {steps.map((s, i) => (
            <React.Fragment key={s}>
              {i > 0 && <div className={`h-px w-16 ${i <= reached ? 'bg-primary' : 'bg-border'}`} />}
              <span className={`flex items-center gap-1.5 ${i === reached ? 'font-semibold' : i < reached ? '' : 'text-muted-foreground'}`}>
                <span className={`h-2.5 w-2.5 rounded-full ${i <= reached ? 'bg-primary' : 'border border-border'}`} />
                {s[0].toUpperCase() + s.slice(1)}
              </span>
            </React.Fragment>
          ))}
        </div>
        <p className="m-0 border-b border-border pb-3 text-sm">{lifecycleText(A)}</p>
        <p className="m-0 mt-3 flex items-start gap-2 text-sm">
          <Eye size={15} className="mt-0.5 shrink-0 text-muted-foreground" />
          <span>
            <b>What students see:</b> {studentsSee(A)}
          </span>
        </p>
      </div>

      {A.displayStatus === 'scheduled' && canEdit && (
        <Notice tone="info" className="mb-4">
          Until it goes live you can still edit it. Changing the questions per set, the topics table or the level signal sends it
          back to draft, and you&apos;ll need to build the pool and publish again.
        </Notice>
      )}

      <div className={`${CARD} mb-4`}>
        <h4 className="m-0 mb-3 text-base font-semibold">Schedule</h4>
        <div className="grid gap-4 sm:grid-cols-3">
          <Fact label="Starts" value={fmtIST(A.schedule.startDatetime)} />
          <Fact label="Ends" value={A.schedule.endDatetime ? fmtIST(A.schedule.endDatetime) : A.schedule.startDatetime ? 'No end time' : '—'} />
          <Fact label="Time limit" value={S.timeLimitMinutes !== null ? fmtMinutes(S.timeLimitMinutes) : '—'} />
        </div>
      </div>

      <div className={`${CARD} mb-4`}>
        <h4 className="m-0 mb-3 text-base font-semibold">Assessment</h4>
        <div className="grid gap-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <Fact key={label} label={label} value={value} />
          ))}
        </div>
      </div>

      <button type="button" onClick={props.onList} className="text-sm font-semibold text-primary hover:underline">
        All adaptive assessments in this module →
      </button>

      {scheduleOpen && <ChangeScheduleDialog {...props} onClose={() => setScheduleOpen(false)} />}
      {endOpen && <EndNowDialog {...props} onClose={() => setEndOpen(false)} />}
    </div>
  );
}

const fmtMinutes = (m: number) =>
  [Math.floor(m / 60) && `${Math.floor(m / 60)} hour${Math.floor(m / 60) === 1 ? '' : 's'}`, m % 60 && `${m % 60} minutes`].filter(Boolean).join(' ');

const Fact = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div>
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="text-sm">{value}</div>
  </div>
);

function ChangeScheduleDialog({ assessment: A, orgId, setAssessment, refresh, handleError, onClose }: AssessmentPageProps & { onClose: () => void }) {
  const [start, setStart] = useState(A.schedule.startDatetime ? istParts(A.schedule.startDatetime) : EMPTY_DT);
  const [end, setEnd] = useState(A.schedule.endDatetime ? istParts(A.schedule.endDatetime) : EMPTY_DT);
  const [error, setError] = useState<string | null>(null);
  const { changeSchedule, isLoading } = useChangeAssessmentScheduleEval(orgId);
  const problem = scheduleProblem('schedule', start, end);

  const save = async () => {
    if (problem) return;
    setError(null);
    const { data, error } = await changeSchedule(A.id, { startDatetime: istToIso(start), endDatetime: istToIso(end) });
    if (error) {
      if (handleError(error)) return onClose();
      if (error.code === 'NOT_SCHEDULED') {
        refresh();
        return setError("It isn't scheduled any more, so its schedule can't be changed here. Open it to publish again.");
      }
      return setError(errorText(error));
    }
    setAssessment(data);
    toast({ description: `Rescheduled. It goes live on ${fmtIST(data.schedule.startDatetime)}.`, variant: 'success' });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !isLoading && onClose()}>
      <DialogContent className="max-w-[480px] text-left">
        <DialogHeader>
          <DialogTitle>Change schedule</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-xs text-muted-foreground">All times in IST. The schedule is checked again when you save.</p>
        <DateTimeField label="Start Date and Time" required value={start} onChange={setStart} minDate={istParts().date} />
        <DateTimeField label="End Date and Time" required value={end} onChange={setEnd} minDate={start.date || istParts().date} />
        {(error || problem) && <Notice tone={error ? 'error' : 'warn'}>{error || problem}</Notice>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!!problem || isLoading}>
            {isLoading && <Loader2 size={14} className="mr-2 animate-spin" />} Save schedule
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EndNowDialog({ assessment: A, orgId, setAssessment, refresh, handleError, onClose }: AssessmentPageProps & { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { endAssessment, isLoading } = useEndAdaptiveAssessmentEval(orgId);

  const end = async () => {
    setError(null);
    const { data, error } = await endAssessment(A.id);
    if (error) {
      if (handleError(error)) return onClose();
      if (error.code === 'NOT_LIVE') {
        refresh();
        return setError("It isn't live any more, so there's nothing to end.");
      }
      return setError(errorText(error));
    }
    setAssessment(data);
    toast({ description: `"${data.title}" has ended. Students can now see which answers were right.`, variant: 'success' });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !isLoading && onClose()}>
      <DialogContent className="max-w-[460px] text-left">
        <DialogHeader>
          <DialogTitle>End this assessment now?</DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm text-muted-foreground">
          Attempts in progress are submitted at once, scored from what students had saved. Students then see which answers were
          right. It can&apos;t be reopened or edited afterwards.
        </p>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={end} disabled={isLoading}>
            {isLoading && <Loader2 size={14} className="mr-2 animate-spin" />} End now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
