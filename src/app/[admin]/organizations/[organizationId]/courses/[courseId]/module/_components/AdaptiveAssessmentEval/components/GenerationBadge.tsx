import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, Check, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { useDismissGenerationRequestEval } from '@/hooks/adaptiveAssessmentEval/useDismissGenerationRequestEval';
import { useRetryGenerationRequestEval } from '@/hooks/adaptiveAssessmentEval/useRetryGenerationRequestEval';
import { useGetGenerationRequestEval } from '@/hooks/adaptiveAssessmentEval/useGetGenerationRequestEval';
import { useGenerateRemainingQuestionsEval } from '@/hooks/adaptiveAssessmentEval/useGenerateRemainingQuestionsEval';
import { AssessmentRef, GenerationRequestSummary } from '@/hooks/adaptiveAssessmentEval/types';
import { DIFF_LABEL, Notice, errorText } from '@/components/adaptiveAssessment/evalUi';

interface Props {
  request: GenerationRequestSummary | null;
  orgId?: number;
  /** Fetch the current request again */
  onChanged: () => void;
  onGoBack: (a: AssessmentRef) => void;
}

const COPY = {
  generating: { title: 'Generating questions with AI', body: "You can keep working. We'll let you know here when it finishes." },
  completed: { title: 'Questions generated', body: 'All requested questions were added to the Question Bank.' },
  completed_with_gaps: { title: 'Generated with gaps', body: "Some questions couldn't be generated. Nothing is hidden — see exactly what's missing." },
  failed: { title: 'Generation failed', body: 'No questions were added. Your assessment draft is still saved.' },
};

/** The AI generation badge (p15) and its "See what's missing" dialog (p21). Never shown to students. */
export function GenerationBadge({ request, ...props }: Props) {
  const [closed, setClosed] = useState<GenerationRequestSummary | null>(null);
  // Closed while generating, it comes back with the result. An older request never takes the place of a closed one.
  const visible = request && (!closed || request.id > closed.id || (request.id === closed.id && request.status !== closed.status));
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{visible && <Badge key="badge" request={request} setClosed={setClosed} {...props} />}</AnimatePresence>
    </MotionConfig>
  );
}

function Badge({
  request,
  orgId,
  onChanged,
  onGoBack,
  setClosed,
}: Props & { request: GenerationRequestSummary; setClosed: (r: GenerationRequestSummary | null) => void }) {
  const { dismissRequest, isLoading: dismissing } = useDismissGenerationRequestEval(orgId);
  const { retryRequest, isLoading: retrying } = useRetryGenerationRequestEval(orgId);
  const [gapsOpen, setGapsOpen] = useState(false);
  const { id, status } = request;

  // Every refusal here (not failed, not found) means the badge is out of date: say why and fetch it again.
  const retry = async () => {
    const { error } = await retryRequest(id);
    if (error) toast({ description: errorText(error), variant: 'destructive' });
    onChanged();
  };
  // Closes at once and tells the server in the background. The server refuses while generating, so then it only hides.
  const close = async () => {
    setGapsOpen(false);
    setClosed(request);
    if (status === 'generating' || !request.canDismiss) return;
    const { error } = await dismissRequest(id);
    if (error) {
      setClosed(null);
      toast({ description: errorText(error), variant: 'destructive' });
    }
    onChanged();
  };
  const goBack = (a: AssessmentRef) => {
    close();
    onGoBack(a);
  };

  const tone =
    status === 'failed'
      ? 'border-red-300 dark:border-red-500/50'
      : status === 'completed_with_gaps'
        ? 'border-amber-300 dark:border-amber-500/50'
        : 'border-border';
  const icon =
    status === 'generating' ? (
      <Loader2 size={18} className="animate-spin text-primary" />
    ) : status === 'completed' ? (
      <Check size={18} className="text-green-600" />
    ) : status === 'failed' ? (
      <AlertCircle size={18} className="text-red-600" />
    ) : (
      <AlertTriangle size={18} className="text-amber-600" />
    );

  return (
    <>
      <motion.div
        role="status"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 24 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className={`fixed right-6 top-20 z-40 w-[340px] rounded-lg border bg-card p-4 text-left shadow-lg transition-colors ${tone}`}
      >
        <motion.div key={status} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className="flex gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">{icon}</span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{COPY[status].title}</div>
            <div className="text-xs text-muted-foreground">{COPY[status].body}</div>
            {status === 'completed' && request.shortageCovered && request.startedFromAssessment && (
              <div className="mt-1 text-xs text-green-700 dark:text-green-400">
                The shortage for {request.startedFromAssessment.title} is covered. Pick up where you left off.
              </div>
            )}
            {status === 'generating' && (
              <div className="relative mt-2 h-1 overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="absolute inset-y-0 w-1/3 rounded-full bg-primary"
                  animate={{ left: ['-35%', '100%'] }}
                  transition={{ duration: 1.5, ease: 'easeInOut', repeat: Infinity }}
                />
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {status === 'completed' && request.startedFromAssessment && (
                <Button size="sm" onClick={() => goBack(request.startedFromAssessment!)}>
                  Go back to Assessment Generation
                </Button>
              )}
              {status === 'completed_with_gaps' && (
                <Button size="sm" variant="outline" onClick={() => setGapsOpen(true)}>
                  See what&apos;s missing
                </Button>
              )}
              {status === 'failed' && request.canRetry && (
                <Button size="sm" onClick={retry} disabled={retrying}>
                  <RefreshCw size={13} className={`mr-1.5 ${retrying ? 'animate-spin' : ''}`} /> Retry
                </Button>
              )}
            </div>
          </div>
          {(status === 'generating' || request.canDismiss) && (
            <button type="button" aria-label="Close" disabled={dismissing} onClick={close} className="self-start text-muted-foreground hover:text-foreground">
              <X size={15} />
            </button>
          )}
        </motion.div>
      </motion.div>
      {gapsOpen && (
        <GapsDialog
          requestId={id}
          orgId={orgId}
          onClose={() => setGapsOpen(false)}
          onChanged={onChanged}
          onGoBack={goBack}
        />
      )}
    </>
  );
}

function GapsDialog({
  requestId,
  orgId,
  onClose,
  onChanged,
  onGoBack,
}: {
  requestId: number;
  orgId?: number;
  onClose: () => void;
  onChanged: () => void;
  onGoBack: (a: AssessmentRef) => void;
}) {
  const { data, isLoading, error, refetch } = useGetGenerationRequestEval(requestId, orgId);
  const { generateRemaining, isLoading: starting } = useGenerateRemainingQuestionsEval(orgId);
  const missing = data?.gaps.reduce((s, g) => s + g.missing, 0) ?? 0;

  const generateRest = async () => {
    const { data: started, error } = await generateRemaining(requestId);
    if (error) {
      toast({ description: errorText(error), variant: 'destructive' });
      refetch();
      onChanged();
      return;
    }
    toast({ description: `Generating the remaining ${started.totalRequested} questions.`, variant: 'success' });
    onChanged();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[560px] text-left">
        <DialogHeader>
          <DialogTitle>{data ? `Generated ${data.totalGenerated} of the ${data.totalRequested} questions you asked for` : "What's missing"}</DialogTitle>
        </DialogHeader>
        {isLoading && !data ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={14} className="animate-spin" /> Loading…
          </div>
        ) : error ? (
          <Notice tone="error">{errorText(error)}</Notice>
        ) : (
          data && (
            <>
              <p className="m-0 text-sm text-muted-foreground">
                {data.startedFromAssessment && data.shortageCovered === false
                  ? `These weren't generated, so "${data.startedFromAssessment.title}" is still short:`
                  : "These weren't generated:"}
              </p>
              <ul className="m-0 list-disc space-y-1 pl-5 text-sm">
                {data.gaps.map((g) => (
                  <li key={`${g.topicName}-${g.difficulty}`}>
                    {g.topicName} · {DIFF_LABEL[g.difficulty]} — asked for {g.requested}, got {g.generated} (<b>{g.missing} missing</b>)
                  </li>
                ))}
              </ul>
              {data.shortageCovered === true && (
                <Notice tone="success">The assessment&apos;s shortage is covered anyway, so you can go back and build it.</Notice>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {data.startedFromAssessment && (
                  <Button variant="outline" onClick={() => onGoBack(data.startedFromAssessment!)}>
                    Go back to Assessment Generation
                  </Button>
                )}
                {data.canGenerateRemaining && missing > 0 && (
                  <Button onClick={generateRest} disabled={starting}>
                    {starting ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Sparkles size={14} className="mr-2" />}
                    Generate the remaining {missing}
                  </Button>
                )}
              </div>
            </>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
