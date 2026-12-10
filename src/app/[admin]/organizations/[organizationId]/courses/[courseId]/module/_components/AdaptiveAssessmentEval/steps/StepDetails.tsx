import React, { useEffect } from 'react';
import { ChevronRight, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdaptiveAssessment, EvalApiError } from '@/hooks/adaptiveAssessmentEval/types';
import { DETAILS_LIMITS, useDetailsStepEval } from '../useDetailsStepEval';
import { CARD, Notice } from '@/components/adaptiveAssessment/evalUi';

const inputClasses =
  'w-full px-3 py-2.5 rounded-md border border-border text-sm bg-card focus:outline-none font-[inherit] box-border disabled:opacity-60 disabled:cursor-not-allowed';
const errorInput = '!border-red-500';

function FieldMeta({ error, hint, length }: { error?: string; hint?: string; length?: number }) {
  const over = length !== undefined && length > DETAILS_LIMITS.textMax;
  return (
    <div className="mt-1 flex items-start justify-between gap-3">
      <div className={`text-xs ${error ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>{error || hint}</div>
      {length !== undefined && length > DETAILS_LIMITS.textMax - 40 && (
        <span className={`shrink-0 text-[11px] tabular-nums ${over ? 'font-semibold text-red-600' : 'text-muted-foreground'}`}>
          {length}/{DETAILS_LIMITS.textMax}
        </span>
      )}
    </div>
  );
}


interface StepDetailsProps {
  moduleId: number;
  chapterId?: number;
  orgId?: number;
  assessment: AdaptiveAssessment | null;
  onSaved: (a: AdaptiveAssessment) => void;
  handleError: (e: EvalApiError) => boolean;
  setLeave: (fn: (() => Promise<boolean>) | null) => void;
  onNext: () => void;
  onCancel: () => void;
}

export function StepDetails({ moduleId, chapterId, orgId, assessment, onSaved, handleError, setLeave, onNext, onCancel }: StepDetailsProps) {
  const details = useDetailsStepEval({ moduleId, chapterId, orgId, assessment, onSaved, handleError });
  const { a, setField, fieldErrors: errs, isLocked, isSaving } = details;
  const disabled = isLocked || isSaving;

  // Leaving step 1 (Next or the stepper) saves it first.
  useEffect(() => {
    setLeave(details.saveDetails);
    return () => setLeave(null);
  }, [setLeave, details.saveDetails]);

  if (!assessment && details.eligibilityLoading && !details.eligibility) {
    return (
      <div className="flex items-center gap-2 p-5 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> Checking this module…
      </div>
    );
  }

  return (
    <div className="max-w-[760px] space-y-5">
      {isLocked && <Notice tone="info">Editing is locked once an assessment goes live. These details are read-only.</Notice>}

      {!isLocked && details.isBaseline && (
        <Notice tone="info" title="This will be the Baseline assessment for this module">
          It&apos;s the first adaptive assessment here, so it&apos;s tagged Baseline automatically. It has one set that every
          student takes. The tag is only visible to admins and is used for reporting.
        </Notice>
      )}

      {details.eligibilityError && !assessment && (
        <Notice
          tone="warn"
          action={
            <button type="button" onClick={() => details.retryEligibility()} className="font-semibold text-primary">
              Retry
            </button>
          }
        >
          Couldn&apos;t check whether this module can have an adaptive assessment. {details.eligibilityError}
        </Notice>
      )}

      {details.formError && (
        <Notice
          tone="error"
          action={
            <button type="button" aria-label="Dismiss" onClick={details.dismissFormError}>
              <X size={14} />
            </button>
          }
        >
          {details.formError}
        </Notice>
      )}

      <div className={CARD}>
        <h4 className="m-0 mb-4 text-base font-semibold text-muted-foreground">Assessment details</h4>

        <div className="mb-5">
          <label htmlFor="aa-name" className="mb-1 block text-sm font-semibold">
            Assessment Name <span className="text-red-500">*</span>
          </label>
          <input
            id="aa-name"
            className={`${inputClasses} ${errs.name ? errorInput : ''}`}
            value={a.name}
            disabled={disabled}
            aria-invalid={!!errs.name}
            placeholder="e.g., JS Functions & Async — Adaptive Check"
            onChange={(e) => setField({ name: e.target.value })}
          />
          <FieldMeta error={errs.name} length={a.name.trim().length} />
        </div>

        <div className="mb-5">
          <label htmlFor="aa-objective" className="mb-1 block text-sm font-semibold">
            Objective <span className="text-red-500">*</span>
          </label>
          <textarea
            id="aa-objective"
            className={`${inputClasses} min-h-[64px] resize-y ${errs.objective ? errorInput : ''}`}
            value={a.objective}
            disabled={disabled}
            aria-invalid={!!errs.objective}
            placeholder="What this assessment checks, in one or two sentences."
            onChange={(e) => setField({ objective: e.target.value })}
          />
          <FieldMeta error={errs.objective} length={a.objective.trim().length} />
        </div>

        <div className="mb-5">
          <label htmlFor="aa-outcomes" className="mb-1 block text-sm font-semibold">
            Expected Outcome <span className="text-red-500">*</span>
          </label>
          <textarea
            id="aa-outcomes"
            className={`${inputClasses} min-h-[64px] resize-y ${errs.outcomes ? errorInput : ''}`}
            value={a.outcomes}
            disabled={disabled}
            aria-invalid={!!errs.outcomes}
            placeholder="What a learner who passes can do."
            onChange={(e) => setField({ outcomes: e.target.value })}
          />
          <FieldMeta error={errs.outcomes} length={a.outcomes.trim().length} />
        </div>

        <div className="flex flex-col">
          <label htmlFor="aa-per-set" className="mb-1 text-sm font-semibold">
            MCQs per Assessment / Set <span className="text-red-500">*</span>
          </label>
          <input
            id="aa-per-set"
            type="number"
            inputMode="numeric"
            step={1}
            min={DETAILS_LIMITS.perSetMin}
            max={DETAILS_LIMITS.perSetMax}
            className={`${inputClasses} !w-[240px] ${errs.questionsPerForm ? errorInput : ''}`}
            value={Number.isFinite(a.questionsPerForm) ? a.questionsPerForm : ''}
            disabled={disabled}
            aria-invalid={!!errs.questionsPerForm}
            onChange={(e) => setField({ questionsPerForm: e.target.value === '' ? NaN : Number(e.target.value) })}
          />
          <FieldMeta
            error={errs.questionsPerForm}
            hint={
              details.isBaseline
                ? `Every student gets the one set, with this many questions (${DETAILS_LIMITS.perSetMin} to ${DETAILS_LIMITS.perSetMax}).`
                : `Each of the 6 sets gets this many questions (${DETAILS_LIMITS.perSetMin} to ${DETAILS_LIMITS.perSetMax}), some common to all sets and the rest unique.`
            }
          />
          {details.willUnschedule && !errs.questionsPerForm && (
            <p className="m-0 mt-2 text-xs text-amber-700 dark:text-amber-400">
              This assessment is scheduled. Changing the questions per set sends it back to draft: you&apos;ll need to build
              the pool and publish again.
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button onClick={onNext} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 size={14} className="mr-2 animate-spin" /> {assessment ? 'Saving…' : 'Creating draft…'}
            </>
          ) : (
            <>
              Next: Topics <ChevronRight size={14} className="ml-1" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
