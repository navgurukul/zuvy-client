'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useGetCurrentGenerationRequestEval } from '@/hooks/adaptiveAssessmentEval/useGetCurrentGenerationRequestEval';
import { api } from '@/utils/axios.config';
import { buildEvalUrl, toEvalApiError } from '@/hooks/adaptiveAssessmentEval/evalClient';
import { AdaptiveAssessment, EvalApiError, EvalResult, GenerationPrefillRow } from '@/hooks/adaptiveAssessmentEval/types';
import { WizardCtx } from './types';
import { LoadError, fmtIST, isOrgError } from '@/components/adaptiveAssessment/evalUi';
import { BuilderScreen, stepReachable } from './screens/BuilderScreen';
import { ListScreen } from './screens/ListScreen';
import { AssessmentPage } from './screens/AssessmentPage';
import { GradesView, SubmissionDetailView, SubmissionsView } from './screens/Reports';
import { StepDetails } from './steps/StepDetails';
import { StepTopics } from './steps/StepTopics';
import { StepBuild } from './steps/StepBuild';
import { SetsView, StepReview } from './steps/StepReview';
import { StepSettings } from './steps/StepSettings';
import { StepPublish } from './steps/StepPublish';
import { GenerateDialog } from './components/GenerateDialog';
import { GenerationBadge } from './components/GenerationBadge';

type View =
  | { kind: 'list' }
  /** Loading an assessment; then the wizard (a draft) or its page */
  | { kind: 'open'; id: number; step?: number }
  | { kind: 'wizard'; step: number }
  | { kind: 'page' }
  | { kind: 'sets' }
  | { kind: 'submissions'; id: number }
  | { kind: 'submission'; id: number; studentId: number }
  | { kind: 'grades' };

interface AssessmentBuilderProps {
  /** The module's Adaptive Assessment chapter */
  chapterId?: number;
  moduleId: number;
  canEdit?: boolean;
}

/** The highest step up to `step` that this assessment can open. */
const clampStep = (a: AdaptiveAssessment, step: number) => {
  let s = Math.min(Math.max(Math.round(step) || 1, 1), 6);
  while (s > 1 && !stepReachable(a, s)) s--;
  return s;
};

const Loading = () => (
  <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
    <Loader2 size={16} className="animate-spin" /> Loading…
  </div>
);

export default function AssessmentBuilder({ chapterId, moduleId, canEdit: canEditProp }: AssessmentBuilderProps) {
  const canEdit = canEditProp !== false;
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const [, role, , orgSeg] = pathname.split('/');
  const orgNum = Number(orgSeg);
  const orgId = Number.isFinite(orgNum) && orgNum > 0 ? orgNum : undefined;

  // ?aa=<id>&step=<n> opens one assessment, e.g. "Go back to Assessment Generation" from another module's page.
  const [view, setView] = useState<View>(() => {
    const id = Number(search?.get('aa'));
    return id > 0 ? { kind: 'open', id, step: Number(search?.get('step')) || undefined } : { kind: 'list' };
  });
  const [fatal, setFatal] = useState<EvalApiError | null>(null);

  // ---- The open assessment: fetched by id, then replaced by every call that returns it ----
  const [assessment, setAssessmentState] = useState<AdaptiveAssessment | null>(null);
  const [openError, setOpenError] = useState<EvalApiError | null>(null);
  const prevRef = useRef<AdaptiveAssessment | null>(null);
  /** Bumped by every open and by leaving for the list, so a slow open can't land after the user moved on */
  const openSeq = useRef(0);
  const setAssessment = useCallback((a: AdaptiveAssessment) => {
    const prev = prevRef.current;
    if (prev?.id === a.id && prev.displayStatus === 'scheduled' && a.displayStatus === 'draft') {
      toast({
        title: 'Moved back to draft',
        description: 'This edit changed what the sets are built from, so the schedule was cleared. Build the pool and publish again.',
        variant: 'warning',
        duration: 8000,
      });
    }
    prevRef.current = a;
    setAssessmentState(a);
  }, []);

  const fetchAssessment = useCallback(
    async (id: number): Promise<EvalResult<AdaptiveAssessment>> => {
      try {
        const res = await api.get<AdaptiveAssessment>(buildEvalUrl(`/adaptive-assessment/assessments/${id}`, { orgId }));
        return { data: res.data, error: null };
      } catch (err) {
        return { data: null, error: toEvalApiError(err, 'Failed to fetch the assessment') };
      }
    },
    [orgId]
  );

  const goList = useCallback(() => {
    openSeq.current++;
    setView({ kind: 'list' });
    setAssessmentState(null);
    prevRef.current = null;
    if (search?.get('aa')) router.replace(pathname);
  }, [search, router, pathname]);

  // Refusals every screen treats the same way.
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  const goListRef = useRef(goList);
  goListRef.current = goList;
  const handleError = useCallback((e: EvalApiError): boolean => {
    if (isOrgError(e)) {
      setFatal(e);
      return true;
    }
    if (e.code === 'ASSESSMENT_LIVE_LOCKED') {
      toast({ description: 'Editing is locked once an assessment goes live.', variant: 'warning' });
      refreshRef.current();
      setView({ kind: 'page' });
      return true;
    }
    if (e.code === 'ASSESSMENT_NOT_FOUND') {
      toast({ description: 'This assessment was deleted, or no longer exists.', variant: 'destructive' });
      goListRef.current();
      return true;
    }
    return false;
  }, []);

  const refresh = useCallback(async () => {
    const id = prevRef.current?.id;
    if (!id) return;
    const { data, error } = await fetchAssessment(id);
    if (data && prevRef.current?.id === id) setAssessment(data);
    else if (error) handleError(error);
  }, [fetchAssessment, setAssessment, handleError]);
  refreshRef.current = refresh;

  // Open one assessment: a draft goes to the wizard (at its furthest step), anything else to its page.
  const openAssessment = useCallback(
    async (id: number, step?: number) => {
      const seq = ++openSeq.current;
      setFatal(null);
      setOpenError(null);
      setView({ kind: 'open', id, step });
      const { data: a, error } = await fetchAssessment(id);
      if (seq !== openSeq.current) return;
      if (error) {
        if (!handleError(error)) setOpenError(error);
        return;
      }
      if (a.moduleId !== moduleId) {
        router.push(`/${role}/organizations/${orgSeg}/courses/${a.bootcampId}/module/${a.moduleId}/chapters/${a.chapterId}?aa=${a.id}${step ? `&step=${step}` : ''}`);
        return;
      }
      setAssessment(a);
      const editable = canEdit && !a.locked;
      setView(
        editable && (step || a.displayStatus === 'draft') ? { kind: 'wizard', step: clampStep(a, step ?? a.wizardStep) } : { kind: 'page' }
      );
    },
    [fetchAssessment, handleError, moduleId, router, role, orgSeg, canEdit, setAssessment]
  );

  // A link with ?aa= opens that assessment once.
  const initialOpen = useRef(view.kind === 'open' ? view : null);
  useEffect(() => {
    const v = initialOpen.current;
    if (v) openAssessment(v.id, v.step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Wizard navigation: a step may need to save before it is left ----
  const leaveRef = useRef<(() => Promise<boolean>) | null>(null);
  const setLeave = useCallback((fn: (() => Promise<boolean>) | null) => {
    leaveRef.current = fn;
  }, []);
  const navigating = useRef(false);
  const goTo = useCallback(async (step: number, skipLeave = false) => {
    if (navigating.current) return;
    navigating.current = true;
    try {
      if (!skipLeave && leaveRef.current && !(await leaveRef.current())) return;
      setView({ kind: 'wizard', step });
    } finally {
      navigating.current = false;
    }
  }, []);
  // Leaving the wizard keeps edits made after step 1; leaving step 1 is Cancel.
  const exitWizard = useCallback(async () => {
    if (view.kind === 'wizard' && view.step > 1 && leaveRef.current && !(await leaveRef.current())) return;
    goList();
  }, [view, goList]);

  // ---- AI generation: the badge, and counts fetched again when a generation finishes ----
  const gen = useGetCurrentGenerationRequestEval({ orgId });
  const genStatus = gen.request?.status;
  // Keyed by id too: a generation that finishes before the first poll is never seen as "generating".
  const genKey = gen.request ? `${gen.request.id}:${genStatus}` : null;
  const [bankVersion, setBankVersion] = useState(0);
  const prevGen = useRef(genKey);
  useEffect(() => {
    if (genKey && genKey !== prevGen.current && genStatus !== 'generating') setBankVersion((v) => v + 1);
    prevGen.current = genKey;
  }, [genKey, genStatus]);
  const [prefill, setPrefill] = useState<GenerationPrefillRow[] | null>(null);

  const ctx = useMemo<WizardCtx | null>(
    () =>
      assessment && {
        orgId,
        moduleId,
        assessment,
        setAssessment,
        refresh,
        goTo,
        setLeave,
        handleError,
        bankVersion,
        generating: genStatus === 'generating',
        openGenerate: setPrefill,
        exit: goList,
      },
    [assessment, orgId, moduleId, setAssessment, refresh, goTo, setLeave, handleError, bankVersion, genStatus, goList]
  );

  // "Go back to Assessment Generation". Topic selection that is already open stays as it is: reopening it would
  // drop the topics picked since the last save.
  const goToTopics = (id: number) => {
    if (view.kind !== 'wizard' || assessment?.id !== id) openAssessment(id, 2);
    else if (view.step !== 2) goTo(2);
  };

  const onPublished = (a: AdaptiveAssessment) => {
    if (a.displayStatus === 'draft') {
      toast({ description: 'Saved as draft. Students don’t see it.', variant: 'success' });
      goList();
      return;
    }
    toast({
      description: a.displayStatus === 'scheduled' ? `Scheduled. It goes live on ${fmtIST(a.schedule.startDatetime)}.` : 'Published. Students can start it now.',
      variant: 'success',
    });
    setView({ kind: 'page' });
  };

  let body: React.ReactNode;
  if (fatal) {
    body = (
      <LoadError
        error={fatal}
        onRetry={() => {
          setFatal(null);
          refresh();
        }}
      />
    );
  } else if (view.kind === 'list') {
    body = (
      <ListScreen
        moduleId={moduleId}
        orgId={orgId}
        canEdit={canEdit}
        onNew={() => {
          goList();
          setView({ kind: 'wizard', step: 1 });
        }}
        onOpen={(r) => openAssessment(r.id)}
        onSubmissions={(r) => setView({ kind: 'submissions', id: r.id })}
        onGrades={() => setView({ kind: 'grades' })}
      />
    );
  } else if (view.kind === 'open') {
    const { id, step } = view;
    body = openError ? <LoadError error={openError} onRetry={() => openAssessment(id, step)} /> : <Loading />;
  } else if (view.kind === 'wizard') {
    const step =
      view.step === 1 ? (
        <StepDetails
          moduleId={moduleId}
          chapterId={chapterId}
          orgId={orgId}
          assessment={assessment}
          onSaved={setAssessment}
          handleError={handleError}
          setLeave={setLeave}
          onNext={() => goTo(2)}
          onCancel={goList}
        />
      ) : !ctx ? (
        <Loading />
      ) : view.step === 2 ? (
        <StepTopics key={ctx.assessment.id} ctx={ctx} />
      ) : view.step === 3 ? (
        <StepBuild ctx={ctx} />
      ) : view.step === 4 ? (
        <StepReview ctx={ctx} />
      ) : view.step === 5 ? (
        <StepSettings ctx={ctx} />
      ) : (
        <StepPublish ctx={ctx} onDone={onPublished} />
      );
    body = (
      <BuilderScreen step={view.step} assessment={assessment} onStep={(s) => goTo(s)} onList={exitWizard}>
        {step}
      </BuilderScreen>
    );
  } else if (view.kind === 'page' && assessment) {
    body = (
      <AssessmentPage
        assessment={assessment}
        orgId={orgId}
        canEdit={canEdit}
        setAssessment={setAssessment}
        refresh={refresh}
        handleError={handleError}
        onViewSets={() => setView({ kind: 'sets' })}
        onEdit={() => setView({ kind: 'wizard', step: 1 })}
        onSubmissions={() => setView({ kind: 'submissions', id: assessment.id })}
        onList={goList}
      />
    );
  } else if (view.kind === 'sets' && assessment) {
    body = (
      <div className="mx-auto w-full max-w-[1000px] px-6 py-5 text-left">
        <button type="button" onClick={() => setView({ kind: 'page' })} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft size={14} /> Back to the assessment
        </button>
        <h2 className="m-0 mb-4 text-xl font-bold">{assessment.title} — sets</h2>
        <SetsView assessmentId={assessment.id} orgId={orgId} handleError={handleError} />
      </div>
    );
  } else if (view.kind === 'submissions') {
    body = (
      <SubmissionsView
        assessmentId={view.id}
        orgId={orgId}
        onBack={goList}
        onOpen={(studentId) => setView({ kind: 'submission', id: view.id, studentId })}
      />
    );
  } else if (view.kind === 'submission') {
    body = (
      <SubmissionDetailView
        assessmentId={view.id}
        studentId={view.studentId}
        orgId={orgId}
        onBack={() => setView({ kind: 'submissions', id: view.id })}
      />
    );
  } else if (view.kind === 'grades') {
    body = <GradesView moduleId={moduleId} orgId={orgId} onBack={goList} />;
  } else {
    body = <Loading />;
  }

  return (
    <div className="h-full w-full overflow-y-auto bg-background">
      {body}
      <GenerationBadge request={gen.request} orgId={orgId} onChanged={gen.refetch} onGoBack={(a) => goToTopics(a.id)} />
      {assessment && prefill && (
        <GenerateDialog
          open
          onClose={() => setPrefill(null)}
          orgId={orgId}
          assessment={assessment}
          prefill={prefill}
          onStarted={(res) => {
            setPrefill(null);
            gen.refetch();
            toast({
              title: `Generating ${res.totalRequested} questions`,
              description: "You can keep working. This step updates when they're ready.",
              variant: 'success',
            });
          }}
        />
      )}
    </div>
  );
}
