'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { useGetReplacementQuestions } from '@/hooks/useGetReplacementQuestionEval';
import { useReplaceQuestion } from '@/hooks/usePutReplacementQuestion';
import { ReplaceQuestionOption_ } from '@/hooks/hookType';
import { SetQuestion } from '@/hooks/adaptiveAssessmentEval/types';
import { DiffPill, Notice, TopicPill } from '@/components/adaptiveAssessment/evalUi';
import { useToast } from '@/components/ui/use-toast';

interface ReplaceQuestionModalProps {
  open: boolean;
  question: SetQuestion;
  questionSetId: number;
  orgId?: number;
  onClose: () => void;
  onReplaced: () => void;
}

export function ReplaceQuestionModal({
  open,
  question,
  questionSetId,
  orgId,
  onClose,
  onReplaced,
}: ReplaceQuestionModalProps) {
  const { toast } = useToast();
  const { getReplacementQuestions, isFetching, fetchError, fetchErrorCode, replacementQuestions } =
    useGetReplacementQuestions();
  const { replaceQuestion, isReplacing, replaceError, replaceErrorCode } = useReplaceQuestion();
  const [search, setSearch] = useState('');
  const [replacingId, setReplacingId] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setReplacingId(null);
    getReplacementQuestions({
      topicName: question.topicName,
      difficulty: question.difficulty,
      questionSetId,
      excludeId: question.questionId,
      ...(orgId !== undefined ? { orgId } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const candidates: ReplaceQuestionOption_[] = replacementQuestions?.data ?? [];
  const filtered = search.trim()
    ? candidates.filter(
        (c) =>
          c.question.toLowerCase().includes(search.toLowerCase()) ||
          c.topicName.toLowerCase().includes(search.toLowerCase()),
      )
    : candidates;

  async function handleSelect(candidate: ReplaceQuestionOption_) {
    setReplacingId(candidate.id);
    const result = await replaceQuestion(
      question.questionId,
      { questionSetId, replacementQuestionId: candidate.id },
      orgId
    );
    if (result) {
      toast({ description: 'Question replaced successfully.', variant: 'success' });
      onReplaced();
      onClose();
    } else {
      setReplacingId(null);
    }
  }

  const isBusy = isReplacing;

  return (
    <Dialog open={open} onOpenChange={(v) => !isBusy && !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-full max-w-2xl flex-col gap-0 overflow-hidden p-0">

        {/* Header */}
        <div className="border-b border-border px-5 py-3">
          <DialogTitle className="text-left text-sm font-semibold">Replace Question</DialogTitle>
          <p className="text-left text-xs text-muted-foreground">
            Select a replacement from {question.topicName} · {question.difficulty}
          </p>
        </div>

        {/* Current question */}
        <div className="border-b border-border bg-muted/30 px-5 py-3">
          <p className="mb-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Current question
          </p>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 text-left">
              <p className="text-sm">{question.question}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Answer: {question.answer}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <TopicPill name={question.topicName} />
              <DiffPill d={question.difficulty} />
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col overflow-hidden">

          {/* PUT error */}
          {replaceError && (
            <div className="px-5 pt-3">
              <Notice tone={replaceErrorCode === 'REPLACE_NOT_SUPPORTED' ? 'warn' : 'error'}>
                {replaceError}
              </Notice>
            </div>
          )}

          {/* Search */}
          {!fetchError && (
            <div className="px-5 pt-3">
              <div className="flex w-52 items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
                <Search size={13} className="shrink-0 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search questions…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  disabled={isFetching}
                  className="min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Results — full width so scrollbar reaches the modal edge */}
          <div className="mt-3 flex-1 overflow-y-auto scrollbar-thin">
            {isFetching ? (
              <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
                <Loader2 size={15} className="mr-2 animate-spin" /> Loading replacements…
              </div>
            ) : fetchError ? (
              <div className="px-5">
                <Notice tone={fetchErrorCode === 'REPLACE_NOT_SUPPORTED' ? 'warn' : 'error'}>
                  {fetchError}
                </Notice>
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                {search ? 'No questions match your search.' : 'No replacement questions available.'}
              </div>
            ) : (
              <ul className="m-0 list-none divide-y divide-border p-0">
                {filtered.map((c) => {
                  const isThis = replacingId === c.id && isReplacing;
                  return (
                    // pl-5 matches body padding; pr-4 gives Select gap from scrollbar
                    <li key={c.id} className="flex items-start gap-3 py-3 pl-5 pr-4 text-left">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">{c.question}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <TopicPill name={c.topicName} />
                        <DiffPill d={c.difficulty} />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleSelect(c)}
                          className="h-7 px-2.5 text-xs"
                        >
                          {isThis
                            ? <Loader2 size={11} className="animate-spin" />
                            : 'Select'
                          }
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Footer — Cancel pinned to the right */}
        <div className="flex justify-end border-t border-border px-5 py-3">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isBusy}>
            Cancel
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}
