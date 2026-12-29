import React, { useEffect, useState } from 'react';
import { Check, Loader2, Lock, Plus, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGetTopicListEval } from '@/hooks/adaptiveAssessmentEval/useGetTopicListEval';
import { useCreateTopicV2Eval } from '@/hooks/adaptiveAssessmentEval/useCreateTopicV2Eval';
import { useGenerateQuestionsEval } from '@/hooks/adaptiveAssessmentEval/useGenerateQuestionsEval';
import {
  BloomsLevel,
  DifficultyCounts,
  GenerationPrefillRow,
  GenerationStartedResponse,
} from '@/hooks/adaptiveAssessmentEval/types';
import { Stepper } from './QuestionDistribution';
import { DIFFS, DIFF_LABEL, Notice, errorText } from '@/components/adaptiveAssessment/evalUi';

const BLOOMS: BloomsLevel[] = ['remember', 'understand', 'apply', 'analyze'];
const MAX_TOTAL = 500;
const MAX_CONTEXT = 8000;
const MAX_NAME = 255;

interface Row {
  topicName: string;
  counts: DifficultyCounts;
  /** Locked minimums from the assessment's shortage; null for a topic added here */
  min: DifficultyCounts | null;
}

const sum = (c: DifficultyCounts) => c.easy + c.medium + c.hard;
const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();

interface GenerateDialogProps {
  open: boolean;
  onClose: () => void;
  orgId?: number;
  assessment: { id: number; title: string; expectedOutcomes: string };
  prefill: GenerationPrefillRow[];
  onStarted: (res: GenerationStartedResponse) => void;
}

/** "Generate missing questions" (p18): POST /questions/generate with sourceAssessmentId. */
export function GenerateDialog({ open, onClose, orgId, assessment, prefill, onStarted }: GenerateDialogProps) {
  const topicsQ = useGetTopicListEval(orgId);
  const { createTopic, isLoading: creating } = useCreateTopicV2Eval(orgId);
  const { generateQuestions, isLoading } = useGenerateQuestionsEval(orgId);
  const [rows, setRows] = useState<Row[]>([]);
  const [blooms, setBlooms] = useState<BloomsLevel>('apply');
  const [context, setContext] = useState('');
  const [objective, setObjective] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [below, setBelow] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setRows(
      prefill.map((p) => {
        const c = { easy: p.easy, medium: p.medium, hard: p.hard };
        return { topicName: p.topicName, counts: c, min: { ...c } };
      })
    );
    setBlooms('apply');
    setContext('');
    setObjective(assessment.expectedOutcomes ?? '');
    setNewTopic('');
    setNote(null);
    setError(null);
    setBelow(new Set());
    topicsQ.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const topics = topicsQ.data ?? [];
  const addRow = (name: string) => {
    setError(null);
    setRows((cur) => (cur.some((r) => same(r.topicName, name)) ? cur : [...cur, { topicName: name, counts: { easy: 0, medium: 0, hard: 0 }, min: null }]));
  };

  const addNewTopic = async () => {
    const name = newTopic.trim();
    setNote(null);
    if (!name) return;
    if (name.length > MAX_NAME) return setError(`A topic name can be at most ${MAX_NAME} characters.`);
    const existing = topics.find((t) => same(t.name, name));
    if (existing) {
      addRow(existing.name);
      setNewTopic('');
      return setNote(`"${existing.name}" already exists, so it was added from the topic list.`);
    }
    const { data, error } = await createTopic({ name });
    if (error) {
      if (error.code === 'TOPIC_EXISTS' && error.details?.name) {
        addRow(error.details.name);
        setNewTopic('');
        topicsQ.refetch();
        return setNote(`"${error.details.name}" already exists, so it was added from the topic list.`);
      }
      return setError(errorText(error));
    }
    addRow(data.name);
    setNewTopic('');
    topicsQ.refetch();
    setNote(`"${data.name}" was created. It's now in Manage Topics and every topic picker.`);
  };

  const setCount = (name: string, d: keyof DifficultyCounts, v: number) => {
    setBelow(new Set());
    setError(null);
    setRows((cur) => cur.map((r) => (r.topicName === name ? { ...r, counts: { ...r.counts, [d]: v } } : r)));
  };

  const total = rows.reduce((s, r) => s + sum(r.counts), 0);
  const emptyRow = rows.find((r) => sum(r.counts) === 0);
  const problem = !rows.length
    ? 'Add at least one topic.'
    : emptyRow
      ? `Give "${emptyRow.topicName}" at least one question, or remove it.`
      : total > MAX_TOTAL
        ? `At most ${MAX_TOTAL} questions can be generated in one request.`
        : context.length > MAX_CONTEXT
          ? `Context can be at most ${MAX_CONTEXT.toLocaleString()} characters.`
          : null;

  const submit = async () => {
    if (problem) return;
    setError(null);
    const { data, error } = await generateQuestions({
      topicConfigurations: rows.map((r) => ({
        topicName: r.topicName,
        topicDescription: topics.find((t) => same(t.name, r.topicName))?.description || r.topicName,
        totalQuestions: sum(r.counts),
        questionCounts: r.counts,
      })),
      numberOfQuestions: total,
      bloomsLevel: blooms,
      ...(objective.trim() ? { learningObjectives: objective.trim() } : {}),
      ...(context.trim() ? { context: context.trim() } : {}),
      sourceAssessmentId: assessment.id,
    });
    if (error) {
      if (error.code === 'BELOW_ASSESSMENT_MINIMUM') {
        setBelow(new Set((error.details?.below ?? []).map((b: any) => `${b.topicName}|${b.difficulty}`)));
      }
      setError(error.code === 'VALIDATION_FAILED' && error.details?.fields?.length ? error.details.fields.join(' ') : errorText(error));
      return;
    }
    onStarted(data);
  };

  const addable = topics.filter((t) => !rows.some((r) => same(r.topicName, t.name)));

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !isLoading && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-[760px] overflow-y-auto text-left">
        <DialogHeader>
          <DialogTitle>Generate missing questions</DialogTitle>
        </DialogHeader>

        <Notice tone="success" title={`Filling the gap for "${assessment.title}"`}>
          Your assessment draft is saved. We&apos;ve added the topics and counts it&apos;s short of. You can raise any number,
          but not go below what the assessment needs.
        </Notice>

        <div>
          <div className="mb-1.5 text-sm font-medium">
            Topics <span className="text-red-500">*</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2">
            {rows.map((r) => (
              <span key={r.topicName} className="inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 px-3 py-1 text-sm">
                {r.topicName}
                {r.min ? (
                  <Lock size={11} className="text-muted-foreground" aria-label="Needed by the assessment" />
                ) : (
                  <button type="button" aria-label={`Remove ${r.topicName}`} onClick={() => setRows((cur) => cur.filter((x) => x !== r))}>
                    <X size={12} />
                  </button>
                )}
              </span>
            ))}
            {addable.length > 0 && (
              <Select value="" onValueChange={addRow}>
                <SelectTrigger className="h-8 w-[200px] border-none shadow-none">
                  <SelectValue placeholder="Add another topic…" />
                </SelectTrigger>
                <SelectContent className="max-h-[260px]">
                  {addable.map((t) => (
                    <SelectItem key={t.id} value={t.name}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addNewTopic()}
              placeholder="New topic name"
              aria-label="New topic name"
              className="w-[240px] rounded-md border border-border bg-card px-3 py-2 text-sm"
            />
            <Button type="button" variant="outline" onClick={addNewTopic} disabled={creating || !newTopic.trim()}>
              {creating ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Plus size={14} className="mr-1" />} Add topic
            </Button>
          </div>
          {note && (
            <p className="m-0 mt-1.5 flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
              <Check size={12} /> {note}
            </p>
          )}
        </div>

        {rows.length > 0 && (
          <div>
            <div className="mb-1.5 text-sm font-medium">
              Difficulty + Question Count <span className="text-red-500">*</span>
            </div>
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="px-3 py-2 text-left font-medium">Topic</th>
                    {DIFFS.map((d) => (
                      <th key={d} className="px-2 py-2 text-center font-medium">
                        {DIFF_LABEL[d]}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-center font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.topicName} className="border-b border-border last:border-0">
                      <td className="px-3 py-3">{r.topicName}</td>
                      {DIFFS.map((d) => {
                        const min = r.min?.[d] ?? 0;
                        const isBelow = below.has(`${r.topicName}|${d}`);
                        return (
                          <td key={d} className="px-2 py-3 text-center">
                            <Stepper
                              value={r.counts[d]}
                              min={min}
                              max={MAX_TOTAL}
                              label={`${DIFF_LABEL[d]} ${r.topicName} questions`}
                              onChange={(v) => setCount(r.topicName, d, v)}
                            />
                            {min > 0 && (
                              <div className={`mt-1 flex items-center justify-center gap-1 text-[11px] ${isBelow ? 'font-semibold text-red-600' : 'text-muted-foreground'}`}>
                                <Lock size={10} /> min {min}
                              </div>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-3 text-center font-semibold tabular-nums">{sum(r.counts)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div>
          <div className="mb-1.5 text-sm font-medium">
            Cognitive Level — Select One <span className="text-red-500">*</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {BLOOMS.map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={blooms === b}
                onClick={() => setBlooms(b)}
                className={`rounded-full border px-4 py-1.5 text-sm capitalize ${blooms === b ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-muted'}`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-medium">
            Context / Course Content <span className="font-normal text-muted-foreground">(Optional)</span>
            <textarea
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Paste notes or a summary the questions should be based on"
              className="mt-1.5 block min-h-[90px] w-full rounded-md border border-border bg-card px-3 py-2 text-sm font-normal"
            />
            {context.length > MAX_CONTEXT - 500 && (
              <span className={`text-[11px] ${context.length > MAX_CONTEXT ? 'text-red-600' : 'text-muted-foreground'}`}>
                {context.length.toLocaleString()}/{MAX_CONTEXT.toLocaleString()}
              </span>
            )}
          </label>
          <label className="text-sm font-medium">
            Learning Objective <span className="font-normal text-muted-foreground">(Optional)</span>
            <textarea
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="What should learners be able to do?"
              className="mt-1.5 block min-h-[90px] w-full rounded-md border border-border bg-card px-3 py-2 text-sm font-normal"
            />
          </label>
        </div>

        {(error || problem) && <Notice tone={error ? 'error' : 'warn'}>{error || problem}</Notice>}

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!!problem || isLoading}>
            {isLoading ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Sparkles size={14} className="mr-2" />}
            Generate {total} Question{total === 1 ? '' : 's'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
