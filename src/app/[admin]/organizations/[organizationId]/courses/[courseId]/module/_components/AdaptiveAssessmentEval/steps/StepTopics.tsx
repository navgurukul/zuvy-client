import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AlertCircle, AlertTriangle, Check, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/components/ui/use-toast';
import { useGetTopicsWithDifficultyEval } from '@/hooks/adaptiveAssessmentEval/useGetTopicsWithDifficultyEval';
import { useGetGradedChaptersEval } from '@/hooks/adaptiveAssessmentEval/useGetGradedChaptersEval';
import { useProposeDistributionEval } from '@/hooks/adaptiveAssessmentEval/useProposeDistributionEval';
import { useCheckDistributionEval } from '@/hooks/adaptiveAssessmentEval/useCheckDistributionEval';
import { useSaveBlueprintEval } from '@/hooks/adaptiveAssessmentEval/useSaveBlueprintEval';
import {
  ChapterType,
  Difficulty,
  DistributionCheck,
  DistributionRow,
  EvalApiError,
  SaveBlueprintResponse,
  TopicWithDifficultyEval,
} from '@/hooks/adaptiveAssessmentEval/types';
import { WizardCtx } from '../types';
import { QuestionDistribution } from '../components/QuestionDistribution';
import { CARD, CHAPTER_TYPE_LABEL, DIFF_LABEL, Notice, errorText } from '@/components/adaptiveAssessment/evalUi';

const toInput = ({ topicId, easy, medium, hard }: DistributionRow) => ({ topicId, easy, medium, hard });

interface SignalRow {
  chapterId: number;
  title: string;
  type: ChapterType;
  selected: boolean;
  /** NaN while the box is empty */
  weightage: number;
}

function topicErrorText(e: EvalApiError): string {
  if (e.code === 'TOPIC_NOT_FOUND') return 'A selected topic no longer exists. Deselect it and try again.';
  if (e.code === 'TOPIC_REPEATED') return 'Two selected topics have the same name. Deselect one of them.';
  return errorText(e);
}

export function StepTopics({ ctx }: { ctx: WizardCtx }) {
  const { assessment: A, orgId } = ctx;
  const isBaseline = A.isBaseline;
  const pathname = usePathname();
  const [, role, , orgSeg] = pathname.split('/');
  const questionBankUrl = `/${role}/organizations/${orgSeg}/resource/mcq`;

  // ---- Topic chips (GET /topic/with-difficulty-levels) ----
  const topicsQ = useGetTopicsWithDifficultyEval({ orgId });
  // The list can hold one name twice; the server refuses two selected topics with one name, so show one chip per name.
  const chips = useMemo(() => {
    const byName = new Map<string, TopicWithDifficultyEval>();
    topicsQ.data.forEach((t) => {
      const key = t.name.trim().toLowerCase();
      const kept = byName.get(key);
      if (!kept || t.total > kept.total || (t.total === kept.total && t.id < kept.id)) byName.set(key, t);
    });
    const keep = new Set(byName.values());
    return topicsQ.data.filter((t) => keep.has(t));
  }, [topicsQ.data]);

  // ---- The table ----
  const [selected, setSelected] = useState<number[]>(() => A.distribution.map((r) => r.topicId));
  const [rows, setRows] = useState<DistributionRow[]>(A.distribution);
  const [check, setCheck] = useState<DistributionCheck | null>(null);
  const [busy, setBusy] = useState<'propose' | 'check' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const { proposeDistribution } = useProposeDistributionEval(orgId);
  const { checkDistribution } = useCheckDistributionEval(orgId);
  const { saveBlueprint, isLoading: saving } = useSaveBlueprintEval(orgId);

  // ctx is rebuilt each render; read it through a ref so the callbacks below stay stable.
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const fail = useCallback((e: EvalApiError) => {
    if (!ctxRef.current.handleError(e)) setProblem(topicErrorText(e));
  }, []);

  // Each call takes a number; only the latest answer is used, so fast clicks can't show an old table.
  const runCheck = useCallback(
    async (next: DistributionRow[]) => {
      const id = ++seq.current;
      if (!next.length) {
        setCheck(null);
        setBusy(null);
        return;
      }
      setBusy('check');
      const { data, error } = await checkDistribution(A.id, { distribution: next.map(toInput) });
      if (id !== seq.current) return;
      setBusy(null);
      if (error) return fail(error);
      setProblem(null);
      setCheck(data);
    },
    [A.id, checkDistribution, fail]
  );

  const propose = useCallback(
    async (ids: number[]) => {
      clearTimeout(timer.current);
      const id = ++seq.current;
      if (!ids.length) {
        setRows([]);
        setCheck(null);
        setBusy(null);
        return;
      }
      setBusy('propose');
      const { data, error } = await proposeDistribution(A.id, { topicIds: ids });
      if (id !== seq.current) return;
      setBusy(null);
      if (error) {
        setSelected(rowsRef.current.map((r) => r.topicId));
        return fail(error);
      }
      setProblem(null);
      setRows(data.distribution);
      setCheck(data.check);
    },
    [A.id, proposeDistribution, fail]
  );

  // Opening the step (and coming back after generating) checks the saved table (guide 5.4).
  useEffect(() => {
    runCheck(rowsRef.current);
    return () => clearTimeout(timer.current);
  }, [runCheck]);

  // A finished generation or a return to this tab can change the counts.
  const firstBank = useRef(true);
  useEffect(() => {
    if (firstBank.current) {
      firstBank.current = false;
      return;
    }
    topicsQ.refetch();
    runCheck(rowsRef.current);
    ctxRef.current.refresh(); // for questionsAddedSinceSave
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.bankVersion]);
  useEffect(() => {
    const onFocus = () => {
      topicsQ.refetch();
      runCheck(rowsRef.current);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runCheck]);

  const toggleTopic = (topicId: number) => {
    const next = selected.includes(topicId) ? selected.filter((x) => x !== topicId) : [...selected, topicId];
    setSelected(next);
    propose(next);
  };

  const changeCell = (topicId: number, d: Difficulty, value: number) => {
    const next = rows.map((r) => (r.topicId === topicId ? { ...r, [d]: value } : r));
    setRows(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => runCheck(next), 350);
  };

  // ---- Level signal (not for a Baseline) ----
  const graded = useGetGradedChaptersEval(isBaseline ? null : ctx.moduleId, orgId);
  const [signal, setSignal] = useState<SignalRow[] | null>(null);
  const [signalServerError, setSignalServerError] = useState<string | null>(null);
  const [showSignalProblem, setShowSignalProblem] = useState(false);
  useEffect(() => {
    if (signal || !graded.data) return;
    const saved = new Map(A.levelSignal.map((s) => [s.chapterId, s.weightage]));
    setSignal(
      graded.data.chapters.map((c) => ({
        chapterId: c.chapterId,
        title: c.title,
        type: c.type,
        selected: saved.size ? saved.has(c.chapterId) : c.selected,
        weightage: saved.size ? saved.get(c.chapterId) ?? NaN : c.selected ? c.weightage : NaN,
      }))
    );
  }, [graded.data, signal, A.levelSignal]);

  const editSignal = (chapterId: number, patch: Partial<SignalRow>) => {
    setSignalServerError(null);
    setSignal((cur) => cur && cur.map((s) => (s.chapterId === chapterId ? { ...s, ...patch } : s)));
  };

  const chosen = (signal ?? []).filter((s) => s.selected);
  const signalTotal = chosen.reduce((sum, s) => sum + (Number.isFinite(s.weightage) ? s.weightage : 0), 0);
  const signalProblem = useMemo(() => {
    if (isBaseline) return null;
    if (!signal) return graded.error ? `Couldn't load the graded chapters. ${errorText(graded.error)}` : 'Loading the graded chapters…';
    if (!signal.length) return 'This module has no graded chapters to count toward a level.';
    if (!chosen.length) return 'Select at least one chapter to count toward a level.';
    if (chosen.some((s) => !Number.isInteger(s.weightage) || s.weightage < 1 || s.weightage > 100))
      return 'Each weightage must be a whole number from 1 to 100.';
    if (signalTotal !== 100) return `Weightage must add up to 100%. It adds up to ${signalTotal}%.`;
    return null;
  }, [isBaseline, signal, graded.error, chosen, signalTotal]);
  // Until the chapters load, the saved signal stands in, so an unchanged signal doesn't look edited.
  const levelSignal = signal
    ? chosen.map((s) => ({ chapterId: s.chapterId, weightage: s.weightage }))
    : A.levelSignal.map(({ chapterId, weightage }) => ({ chapterId, weightage }));
  const signalBlock = !signal && A.levelSignal.length ? null : signalProblem;

  // ---- Saving (PUT blueprint): on Generate Assessment, Generate missing questions, and leaving the step ----
  const snapshot = (dist: DistributionRow[], sig: { chapterId: number; weightage: number }[]) =>
    JSON.stringify([
      dist.map(toInput).sort((x, y) => x.topicId - y.topicId),
      sig.map((s) => [s.chapterId, s.weightage]).sort((x, y) => x[0] - y[0]),
    ]);
  const dirty =
    snapshot(rows, isBaseline ? [] : levelSignal) !== snapshot(A.distribution, isBaseline ? [] : A.levelSignal);

  const save = async (): Promise<SaveBlueprintResponse | null> => {
    if (signalBlock) {
      setShowSignalProblem(true);
      return null;
    }
    clearTimeout(timer.current);
    const { data, error } = await saveBlueprint(A.id, {
      distribution: rows.map(toInput),
      ...(isBaseline ? {} : { levelSignal }),
    });
    if (error) {
      if (ctx.handleError(error)) return null;
      if (error.code === 'LEVEL_SIGNAL_INVALID') setSignalServerError(error.message);
      else setProblem(topicErrorText(error));
      return null;
    }
    ++seq.current; // the saved check is the freshest
    setBusy(null);
    setProblem(null);
    setCheck(data.check);
    ctx.setAssessment(data.assessment);
    return data;
  };

  // Leaving keeps the edits. A table with no topics has nothing to keep, and with no level signal to send
  // (chapters never loaded, none saved) it can't be saved, so leaving must not trap the user here.
  const leave = async () => {
    if (!rows.length || !dirty) return true;
    if (!isBaseline && !signal && !A.levelSignal.length) return true;
    return !!(await save());
  };
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    const setLeave = ctxRef.current.setLeave;
    setLeave(() => leaveRef.current());
    return () => setLeave(null);
  }, []);

  const generateAssessment = async () => {
    const res = await save();
    if (!res) return;
    if (!res.check.canBuild) {
      setProblem('The question bank no longer covers this table. Check the shortage above.');
      return;
    }
    ctx.goTo(3, true);
  };

  const generateMissing = async () => {
    const res = await save();
    if (!res) return;
    if (!res.check.generationPrefill.length) {
      toast({ description: 'Nothing is short any more.', variant: 'success' });
      return;
    }
    ctx.openGenerate(res.check.generationPrefill);
  };

  // ---- Rendering ----
  const chipList = [
    ...chips.map((t) => ({ id: t.id, name: t.name, total: t.total })),
    // A selected topic the list no longer has (deleted, or renamed): keep it visible so it can be deselected.
    ...rows.filter((r) => !chips.some((t) => t.id === r.topicId)).map((r) => ({ id: r.topicId, name: r.topicName, total: 0 })),
  ];
  const emptySelected = chipList.filter((t) => selected.includes(t.id) && t.total === 0);
  const canBuild = !!check?.canBuild && !signalBlock && !busy;
  const buildHint = !rows.length
    ? 'Select at least one topic.'
    : !check
      ? null
      : !check.totalMatches
        ? `Each set must have exactly ${check.questionsPerSet} questions.`
        : check.totalShort > 0
          ? `Resolve the ${check.totalShort}-question shortage to continue.`
          : signalBlock;

  return (
    <div className="flex flex-col gap-5">
      {A.questionsAddedSinceSave > 0 && (
        <Notice tone="success" title={`Your draft was restored${check?.canBuild ? ', and the shortage is covered' : ''}`}>
          Kept as you left it: name, objective, expected outcome, {A.questionsPerSet} MCQs per set, and your distribution
          edits. {A.questionsAddedSinceSave} new question{A.questionsAddedSinceSave === 1 ? ' is' : 's are'} now available.
        </Notice>
      )}

      {/* Select topics */}
      <div className={CARD}>
        <div className="mb-1 flex items-start justify-between gap-4">
          <h4 className="m-0 text-base font-bold">Select topics</h4>
          <a href={questionBankUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-primary hover:underline">
            Manage topics
          </a>
        </div>
        <p className="m-0 mb-4 text-[13px] text-muted-foreground">
          Same topic list as Question Bank. Counts include only your organization&apos;s questions.
        </p>

        {topicsQ.error && (
          <Notice
            tone="error"
            className="mb-3"
            action={
              <button type="button" onClick={() => topicsQ.refetch()} className="font-semibold text-primary hover:underline">
                Retry
              </button>
            }
          >
            Couldn&apos;t load topics. {errorText(topicsQ.error)}
          </Notice>
        )}

        {chipList.length === 0 ? (
          <div className="flex items-center gap-2 py-2 text-[13px] text-muted-foreground">
            {topicsQ.isLoading ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Loading topics…
              </>
            ) : topicsQ.error ? null : (
              <span>
                No topics yet.{' '}
                <a href={questionBankUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
                  Create topics in the Question Bank
                </a>
                , then come back.
              </span>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {chipList.map((t) => {
              const on = selected.includes(t.id);
              const empty = t.total === 0;
              const cls = on
                ? empty
                  ? 'border-red-400 bg-red-50 text-red-700 dark:border-red-500/60 dark:bg-red-500/10 dark:text-red-300'
                  : 'border-primary/60 bg-primary/10 text-foreground'
                : 'border-border bg-card text-foreground hover:bg-muted';
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleTopic(t.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${cls}`}
                >
                  {on && (empty ? <AlertTriangle size={15} /> : <Check size={15} />)}
                  {t.name}
                  <span className="text-xs font-semibold text-muted-foreground">{t.total}</span>
                </button>
              );
            })}
          </div>
        )}

        {emptySelected.length > 0 && (
          <p className="m-0 mt-3 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
            <AlertCircle size={13} className="shrink-0" />
            {emptySelected.map((t) => t.name).join(', ')} {emptySelected.length === 1 ? 'has' : 'have'} no questions yet. You
            can keep {emptySelected.length === 1 ? 'it' : 'them'} selected and generate questions for{' '}
            {emptySelected.length === 1 ? 'it' : 'them'}.
          </p>
        )}
      </div>

      {problem && (
        <Notice
          tone="error"
          action={
            <button type="button" className="inline-flex items-center gap-1 font-semibold text-primary" onClick={() => runCheck(rowsRef.current)}>
              <RefreshCw size={12} /> Check again
            </button>
          }
        >
          {problem}
        </Notice>
      )}

      {/* Shortage */}
      {check && check.totalShort > 0 && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-5 text-left dark:border-red-500/40 dark:bg-red-500/10">
          <div className="flex gap-3">
            <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
            <div className="flex-1 text-red-700 dark:text-red-300">
              <div className="font-bold">
                Not enough questions to build {check.sets === 1 ? 'the set' : `${check.sets} sets`} — {check.totalShort} short
              </div>
              <div className="mb-2 text-sm">The pool needs {check.poolSize} questions. Here&apos;s exactly what&apos;s missing:</div>
              <ul className="m-0 mb-4 list-disc space-y-0.5 pl-5 text-sm">
                {check.shortages.map((s) => (
                  <li key={`${s.topicName}-${s.difficulty}`}>
                    {s.topicName} · {DIFF_LABEL[s.difficulty]} — needs {s.needs}, has {s.has} (<strong>{s.short} short</strong>)
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button onClick={generateMissing} disabled={saving || ctx.generating || !!busy}>
                  {saving ? <Loader2 size={15} className="mr-2 animate-spin" /> : <Sparkles size={15} className="mr-2" />}
                  {ctx.generating ? 'Generating questions…' : 'Generate missing questions'}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {ctx.generating
                    ? 'This step updates by itself when the questions arrive.'
                    : "Your progress here is saved. You'll come straight back after generating."}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <QuestionDistribution
        rows={rows}
        check={check}
        questionsPerSet={A.questionsPerSet}
        isBaseline={isBaseline}
        checking={!!busy}
        onChange={changeCell}
        onReset={() => propose(rows.map((r) => r.topicId))}
      />

      {/* Level signal */}
      {!isBaseline && (
        <div className={CARD}>
          <h4 className="m-0 mb-1 text-base font-bold">Level signal</h4>
          <p className="m-0 mb-4 text-[13px] text-muted-foreground">
            Each student gets one of the 6 sets (A+, A, B, C, D, E) from their results <b>in this module</b>. Students with
            no results in this module get <b>Set C</b>.
          </p>
          <div className="mb-1 text-sm font-semibold">Count these chapters toward a student&apos;s level</div>
          <p className="m-0 mb-3 text-xs text-muted-foreground">
            We&apos;ve selected the latest 3 graded chapters in this module. Weightage must add up to 100%.
          </p>
          {!signal ? (
            graded.error ? (
              <Notice
                tone="error"
                action={
                  <button type="button" onClick={() => graded.refetch()} className="font-semibold text-primary">
                    Retry
                  </button>
                }
              >
                Couldn&apos;t load the graded chapters. {errorText(graded.error)}
              </Notice>
            ) : (
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Loader2 size={14} className="animate-spin" /> Loading chapters…
              </div>
            )
          ) : signal.length === 0 ? (
            <p className="m-0 text-[13px] text-muted-foreground">This module has no graded chapters.</p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {signal.map((s) => (
                <label key={s.chapterId} className="flex items-center gap-3 px-4 py-3">
                  <Checkbox
                    checked={s.selected}
                    onCheckedChange={(v) => editSignal(s.chapterId, { selected: !!v })}
                    aria-label={`Count ${s.title}`}
                  />
                  <span className="flex-1 text-sm">
                    {s.title} <span className="text-muted-foreground">· {CHAPTER_TYPE_LABEL[s.type]}</span>
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    disabled={!s.selected}
                    aria-label={`Weightage for ${s.title}`}
                    value={Number.isFinite(s.weightage) ? s.weightage : ''}
                    onChange={(e) => editSignal(s.chapterId, { weightage: e.target.value === '' ? NaN : Number(e.target.value) })}
                    className="w-[70px] rounded-md border border-border bg-card px-2 py-1.5 text-right text-sm disabled:opacity-50"
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </label>
              ))}
            </div>
          )}
          {signal && signal.length > 0 && (
            <p className={`m-0 mt-2 text-xs ${signalTotal === 100 ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              Total {signalTotal}%
            </p>
          )}
          {(signalServerError || (showSignalProblem && signalProblem && signal)) && (
            <p className="m-0 mt-1 text-xs text-red-600 dark:text-red-400">{signalServerError || signalProblem}</p>
          )}
        </div>
      )}

      <div className="flex items-start justify-between">
        <Button variant="outline" onClick={() => ctx.goTo(1)} disabled={saving}>
          Back
        </Button>
        <div className="flex flex-col items-end gap-1.5">
          <Button onClick={generateAssessment} disabled={!canBuild || saving}>
            {saving && <Loader2 size={14} className="mr-2 animate-spin" />}
            Generate Assessment
          </Button>
          {buildHint && !busy && <span className="text-xs text-muted-foreground">{buildHint}</span>}
        </div>
      </div>
    </div>
  );
}
