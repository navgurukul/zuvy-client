import React, { useEffect, useState } from 'react';
import { Loader2, Lock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGetAssessmentSetsEval } from '@/hooks/adaptiveAssessmentEval/useGetAssessmentSetsEval';
import { EvalApiError, LevelCode, SetQuestion } from '@/hooks/adaptiveAssessmentEval/types';
import { WizardCtx } from '../types';
import { CARD, DiffPill, Notice, TopicPill, errorText, setLabel } from '@/components/adaptiveAssessment/evalUi';
import { ReplaceQuestionModal } from '../components/ReplaceQuestionModal';

const LEVEL_NOTE: Record<LevelCode, string> = {
  'A+': 'For students performing strongest in this module',
  A: 'For strong performers in this module',
  B: 'For students doing well in this module',
  C: 'For students in the middle, and for students with no results in this module',
  D: 'For students who need more practice',
  E: 'For students who need the most support',
};

const SHOWN = 4;

interface QuestionListProps {
  title: React.ReactNode;
  items: SetQuestion[];
  questionSetId: number;
  orgId?: number;
  onReplaced: () => void;
}

function QuestionList({ title, items, questionSetId, orgId, onReplaced }: QuestionListProps) {
  const [all, setAll] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<SetQuestion | null>(null);
  const shown = all ? items : items.slice(0, SHOWN);
  return (
    <div className="mb-5">
      <div className="mb-2 text-sm font-semibold">{title}</div>
      <ul className="m-0 list-none divide-y divide-border p-0">
        {shown.map((q) => (
          <li key={q.questionId} className="flex items-start gap-3 py-3">
            <span className="w-6 shrink-0 text-sm text-muted-foreground">{q.position}</span>
            <div className="min-w-0 flex-1">
              <div className="whitespace-pre-wrap text-sm">{q.question}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">Answer: {q.answer}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <TopicPill name={q.topicName} />
              <DiffPill d={q.difficulty} />
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setReplaceTarget(q)}
              >
                <RefreshCw size={11} />
                Replace
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {items.length > SHOWN && (
        <button type="button" className="mt-1 text-sm font-semibold text-primary hover:underline" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show ${items.length - SHOWN} more`}
        </button>
      )}
      {replaceTarget && (
        <ReplaceQuestionModal
          open
          question={replaceTarget}
          questionSetId={questionSetId}
          orgId={orgId}
          onClose={() => setReplaceTarget(null)}
          onReplaced={() => {
            setReplaceTarget(null);
            onReplaced();
          }}
        />
      )}
    </div>
  );
}

interface SetsViewProps {
  assessmentId: number;
  orgId?: number;
  handleError: (e: EvalApiError) => boolean;
  /** Shown when the sets are missing or out of date */
  onRebuild?: () => void;
}

/** GET /sets (p6, and "View sets" on p9). */
export function SetsView({ assessmentId, orgId, handleError, onRebuild }: SetsViewProps) {
  const { data, isLoading, error, refetch } = useGetAssessmentSetsEval(assessmentId, orgId);
  const handleReplaced = () => refetch();
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (error) handleError(error);
  }, [error, handleError]);

  if (isLoading && !data) {
    return (
      <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> Loading the sets…
      </div>
    );
  }
  if (error) {
    const notBuilt = error.code === 'POOL_NOT_BUILT';
    return (
      <Notice
        tone={notBuilt ? 'warn' : 'error'}
        title={notBuilt ? (error.details?.poolStatus === 'stale' ? 'The sets are out of date' : 'The sets have not been built yet') : "Couldn't load the sets"}
        action={
          notBuilt && onRebuild ? (
            <Button size="sm" onClick={onRebuild}>
              Build the pool
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          )
        }
      >
        {notBuilt ? 'An edit changed the table after the sets were built. Build the pool again to see them.' : errorText(error)}
      </Notice>
    );
  }
  if (!data) return null;

  const { summary, sets } = data;
  const set = sets[Math.min(tab, sets.length - 1)];
  const tiles: [string, React.ReactNode][] = [
    ['Sets', summary.sets],
    ['Questions per set', summary.questionsPerSet],
    ['Common / Unique', `${summary.common} / ${summary.unique}`],
    ['Mix per set', `${summary.mixPerSet.easy} Easy · ${summary.mixPerSet.medium} Medium · ${summary.mixPerSet.hard} Hard`],
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-card px-4 py-3 text-left">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="text-lg font-semibold">{value}</div>
          </div>
        ))}
      </div>

      <div className={`${CARD} !p-0`}>
        {sets.length > 1 && (
          <div role="tablist" className="flex border-b border-border">
            {sets.map((s, i) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={i === tab}
                onClick={() => setTab(i)}
                className={`flex-1 border-b-2 px-3 py-3 text-sm font-semibold ${i === tab ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                {setLabel(s)}
              </button>
            ))}
          </div>
        )}
        {set && (
          <div className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold">{setLabel(set)}</span>
                <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold">Set # {set.id}</span>
                <span className="text-sm text-muted-foreground">
                  {set.levelCode ? LEVEL_NOTE[set.levelCode] : 'Every student takes this set'}
                </span>
              </div>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Lock size={12} /> IDs are visible to admins only
              </span>
            </div>
            {set.common.length > 0 && (
              <QuestionList
                key={`c-${set.id}`}
                title={
                  <>
                    Common questions · {set.common.length} <span className="font-normal text-muted-foreground">— same in all {sets.length} sets</span>
                  </>
                }
                items={set.common}
                questionSetId={set.id}
                orgId={orgId}
                onReplaced={handleReplaced}
              />
            )}
            <QuestionList
              key={`u-${set.id}`}
              title={set.levelCode ? `Unique to ${setLabel(set)} · ${set.unique.length}` : `Questions · ${set.unique.length}`}
              items={set.unique}
              questionSetId={set.id}
              orgId={orgId}
              onReplaced={handleReplaced}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function StepReview({ ctx }: { ctx: WizardCtx }) {
  return (
    <div className="space-y-5">
      <SetsView assessmentId={ctx.assessment.id} orgId={ctx.orgId} handleError={ctx.handleError} onRebuild={() => ctx.goTo(3)} />
      <div className="flex justify-between">
        <Button variant="outline" onClick={() => ctx.goTo(3)}>
          Back
        </Button>
        <Button onClick={() => ctx.goTo(5)}>Next: Settings</Button>
      </div>
    </div>
  );
}
