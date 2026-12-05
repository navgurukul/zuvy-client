import React from 'react';
import { AlertTriangle, Check, Info, Loader2, Lock, RefreshCw, X } from 'lucide-react';
import { BuilderState } from '../types';
import { DETAILS_LIMITS, DetailsStepEval } from '../useDetailsStepEval';

interface StepDetailsProps {
  a: BuilderState;
  set: (patch: Partial<BuilderState>) => void;
  isGenerated?: boolean;
  details: DetailsStepEval;
}

const inputClasses = "w-full px-3 py-2.5 rounded-md border border-slate-200 text-sm text-slate-900 bg-white dark:bg-card dark:border-gray-600 dark:text-muted-foreground focus:outline-none font-[inherit] box-border disabled:opacity-50 disabled:bg-slate-50 dark:disabled:bg-muted disabled:cursor-not-allowed";
const errorInput = '!border-red-500 dark:!border-red-500';

const REQUIREMENT_LABEL: Record<string, string> = {
  quiz_or_coding_chapter: 'A quiz or coding problem chapter',
  assessment_with_mcq_or_coding: 'An assessment chapter with MCQs or coding questions',
};

function FieldMeta({ error, hint, length }: { error?: string; hint?: string; length?: number }) {
  const over = length !== undefined && length > DETAILS_LIMITS.textMax;
  return (
    <div className="flex items-start justify-between gap-3 mt-1">
      <div className={`text-xs ${error ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-muted-foreground'}`}>
        {error || hint}
      </div>
      {length !== undefined && length > DETAILS_LIMITS.textMax - 40 && (
        <span className={`text-[11px] tabular-nums shrink-0 ${over ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-slate-500'}`}>
          {length}/{DETAILS_LIMITS.textMax}
        </span>
      )}
    </div>
  );
}

function NotEligiblePanel({ details }: { details: DetailsStepEval }) {
  const { eligibility, eligibilityLoading, retryEligibility } = details;
  if (!eligibility) return null;
  return (
    <div className="bg-white dark:bg-card rounded-lg border border-slate-200 dark:border-gray-600 shadow-sm p-5 max-w-[680px]">
      <div className="flex items-center gap-2.5 mb-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
        </span>
        <h4 className="text-base font-bold m-0">
          You can&apos;t create an adaptive assessment in this module yet
        </h4>
      </div>
      <p className="text-[13px] text-slate-600 dark:text-muted-foreground mt-0 mb-3 text-left">
        An adaptive assessment places students by what they have already done in{' '}
        <b>{eligibility.moduleName}</b>. Add either of these to the module, then check again.
      </p>
      <ul className="m-0 mb-4 p-0 list-none space-y-2.5 text-left">
        {eligibility.requirements.map((r) => (
          <li key={r.key} className="text-[13px]">
            <div className="flex items-center gap-2 font-semibold">
              {r.met ? <Check size={14} className="text-emerald-600" /> : <X size={14} className="text-red-500" />}
              {REQUIREMENT_LABEL[r.key] ?? r.key}
            </div>
            {r.chapters
              .filter((c) => c.onlyOpenEnded)
              .map((c) => (
                <div key={c.chapterId} className="ml-6 text-xs text-slate-500 dark:text-muted-foreground">
                  &lsquo;{c.title}&rsquo; only has open-ended questions, so it doesn&apos;t count.
                </div>
              ))}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => retryEligibility()}
        disabled={eligibilityLoading}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary disabled:opacity-60"
      >
        <RefreshCw size={14} className={eligibilityLoading ? 'animate-spin' : ''} /> Check again
      </button>
    </div>
  );
}

export function StepDetails({ a, set, isGenerated, details }: StepDetailsProps) {
  const { fieldErrors: errs, isLocked, isSaving, isHydrating } = details;
  const disabled = !!isGenerated || isLocked || isSaving || isHydrating;

  if (isHydrating) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-muted-foreground p-5">
        <Loader2 size={16} className="animate-spin" /> Loading the assessment…
      </div>
    );
  }

  if (details.isBlocked) return <NotEligiblePanel details={details} />;

  const setField = (patch: Partial<BuilderState>) => {
    set(patch);
    if (details.formError) details.dismissFormError();
  };

  return (
    <div className="bg-white dark:bg-card rounded-lg border border-slate-200 dark:border-gray-600 shadow-sm p-5 max-w-[680px]">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="text-base font-bold flex mb-0.5 mt-0">Assessment details</h4>
        {details.assessment && (
          <span className="text-xs text-slate-500 dark:text-muted-foreground whitespace-nowrap">
            Assessment #{details.assessment.id}
          </span>
        )}
      </div>
      <p className="text-[12.5px] flex text-slate-600 dark:text-muted-foreground mb-3.5 mt-0">
        Objective and outcomes are used to guide AI question generation — be specific.
      </p>

      {isLocked && (
        <div className="flex items-start gap-2 rounded-md border border-slate-200 dark:border-gray-600 bg-slate-50 dark:bg-muted px-3 py-2.5 mb-4 text-[13px] text-left">
          <Lock size={14} className="mt-0.5 shrink-0" />
          <span>Editing is locked once an assessment goes live. These details are read-only.</span>
        </div>
      )}

      {!isLocked && !isGenerated && details.isBaseline && (
        <div className="flex items-start gap-2 rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-3 py-2.5 mb-4 text-[13px] text-left">
          <Info size={14} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
          <span>
            <b>This will be the module&apos;s Baseline.</b> The first adaptive assessment in a module has one set
            that every student takes, and no level signal. Later adaptive assessments in this module have six sets.
          </span>
        </div>
      )}

      {details.eligibilityError && !details.assessment && !isGenerated && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 mb-4 text-[13px] text-left">
          <span>Couldn&apos;t check whether this module can have an adaptive assessment. {details.eligibilityError}</span>
          <button
            type="button"
            onClick={() => details.retryEligibility()}
            className="shrink-0 font-semibold text-primary"
          >
            Retry
          </button>
        </div>
      )}

      {details.formError && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2.5 mb-4 text-[13px] text-red-700 dark:text-red-300 text-left">
          <span className="flex items-start gap-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            {details.formError}
          </span>
          <button type="button" aria-label="Dismiss" onClick={details.dismissFormError} className="shrink-0">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="mb-5">
        <label htmlFor="aa-name" className="block flex font-semibold text-sm dark:text-muted-foreground text-slate-900 mb-1">
          Assessment name <span className="text-red-500">*</span>
        </label>
        <input
          id="aa-name"
          className={`${inputClasses} ${errs.name ? errorInput : ''}`}
          value={a.name}
          disabled={disabled}
          aria-invalid={!!errs.name}
          placeholder="e.g., HTML & CSS — Module checkpoint"
          onChange={(e) => setField({ name: e.target.value })}
        />
        <FieldMeta error={errs.name} length={a.name.trim().length} />
      </div>

      <div className="mb-5">
        <label htmlFor="aa-objective" className="block flex font-semibold text-sm text-slate-900 dark:text-muted-foreground mb-1">
          Objective <span className="text-red-500">*</span>
        </label>
        <textarea
          id="aa-objective"
          className={`${inputClasses} min-h-[56px] resize-y ${errs.objective ? errorInput : ''}`}
          value={a.objective}
          disabled={disabled}
          aria-invalid={!!errs.objective}
          placeholder="e.g., Verify learners can apply CSS layout and specificity concepts to solve small practical problems."
          onChange={(e) => setField({ objective: e.target.value })}
        />
        <FieldMeta
          error={errs.objective}
          hint="What this assessment measures — one or two sentences. This is sent to the AI generation API."
          length={a.objective.trim().length}
        />
      </div>

      <div className="mb-5">
        <label htmlFor="aa-outcomes" className="block flex font-semibold text-sm text-slate-900 dark:text-muted-foreground mb-1">
          Expected outcomes <span className="text-red-500">*</span>
        </label>
        <textarea
          id="aa-outcomes"
          className={`${inputClasses} min-h-[56px] resize-y ${errs.outcomes ? errorInput : ''}`}
          value={a.outcomes}
          disabled={disabled}
          aria-invalid={!!errs.outcomes}
          placeholder="e.g., Correctly predict layout behaviour, choose the right positioning model for a described UI."
          onChange={(e) => setField({ outcomes: e.target.value })}
        />
        <FieldMeta
          error={errs.outcomes}
          hint="What a passing learner should demonstrate. Also sent to AI generation for question relevance."
          length={a.outcomes.trim().length}
        />
      </div>

      <div className="mb-1 flex flex-col">
        <label htmlFor="aa-per-set" className="flex font-semibold text-sm text-slate-900 dark:text-muted-foreground mb-1">
          Questions per set <span className="text-red-500 ml-1">*</span>
        </label>
        <input
          id="aa-per-set"
          type="number"
          inputMode="numeric"
          step={1}
          min={DETAILS_LIMITS.perSetMin}
          max={DETAILS_LIMITS.perSetMax}
          className={`${inputClasses} !w-[100px] ${errs.questionsPerForm ? errorInput : ''}`}
          value={Number.isFinite(a.questionsPerForm) ? a.questionsPerForm : ''}
          disabled={disabled}
          aria-invalid={!!errs.questionsPerForm}
          onChange={(e) =>
            setField({
              questionsPerForm: e.target.value === '' ? NaN : Number(e.target.value),
            })
          }
        />
        <FieldMeta
          error={errs.questionsPerForm}
          hint={`Each student's MCQ section has this many questions, from ${DETAILS_LIMITS.perSetMin} to ${DETAILS_LIMITS.perSetMax}.`}
        />
        {details.willUnschedule && !errs.questionsPerForm && (
          <div className="flex items-start gap-2 mt-2 text-xs text-amber-700 dark:text-amber-400 text-left">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" />
            This assessment is scheduled. Changing the questions per set sends it back to draft: you&apos;ll need to
            build the pool and publish again.
          </div>
        )}
      </div>
    </div>
  );
}
