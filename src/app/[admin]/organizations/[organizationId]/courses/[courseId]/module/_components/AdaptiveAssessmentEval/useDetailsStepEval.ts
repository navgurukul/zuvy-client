import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/use-toast';
import { useGetModuleEligibilityEval } from '@/hooks/adaptiveAssessmentEval/useGetModuleEligibilityEval';
import { useCreateAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useCreateAdaptiveAssessmentEval';
import { useUpdateAssessmentDetailsEval } from '@/hooks/adaptiveAssessmentEval/useUpdateAssessmentDetailsEval';
import {
  AdaptiveAssessment,
  EvalApiError,
  ModuleEligibility,
  UpdateAssessmentDetailsBody,
} from '@/hooks/adaptiveAssessmentEval/types';
import { BuilderState } from './types';
import { errorText, isOrgError } from '@/components/adaptiveAssessment/evalUi';

/** Step 1 rules from the API guide (section 3.3). */
export const DETAILS_LIMITS = { textMax: 255, perSetMin: 5, perSetMax: 200 } as const;

export type DetailsField = keyof BuilderState;
export type DetailsFieldErrors = Partial<Record<DetailsField, string>>;

/** Server field name → form field name, for VALIDATION_FAILED details.fields. */
const SERVER_FIELD: Record<string, DetailsField> = {
  title: 'name',
  objective: 'objective',
  expectedOutcomes: 'outcomes',
  questionsPerSet: 'questionsPerForm',
};

export function validateDetails(a: BuilderState): DetailsFieldErrors {
  const errors: DetailsFieldErrors = {};
  const text: [DetailsField, string, string][] = [
    ['name', a.name, 'Assessment name'],
    ['objective', a.objective, 'Objective'],
    ['outcomes', a.outcomes, 'Expected outcome'],
  ];
  text.forEach(([field, value, label]) => {
    const trimmed = value.trim();
    if (!trimmed) errors[field] = `${label} is required.`;
    else if (trimmed.length > DETAILS_LIMITS.textMax)
      errors[field] = `${label} can be at most ${DETAILS_LIMITS.textMax} characters (now ${trimmed.length}).`;
  });
  const n = a.questionsPerForm;
  if (!Number.isFinite(n)) errors.questionsPerForm = 'Enter the number of questions per set.';
  else if (!Number.isInteger(n)) errors.questionsPerForm = 'Use a whole number.';
  else if (n < DETAILS_LIMITS.perSetMin || n > DETAILS_LIMITS.perSetMax)
    errors.questionsPerForm = `Use a number from ${DETAILS_LIMITS.perSetMin} to ${DETAILS_LIMITS.perSetMax}.`;
  return errors;
}

/** The changed step-1 fields, as the PATCH body wants them. Empty when nothing changed. */
function changedDetails(a: BuilderState, saved: AdaptiveAssessment): UpdateAssessmentDetailsBody {
  const body: UpdateAssessmentDetailsBody = {};
  if (a.name.trim() !== saved.title) body.title = a.name.trim();
  if (a.objective.trim() !== saved.objective) body.objective = a.objective.trim();
  if (a.outcomes.trim() !== saved.expectedOutcomes) body.expectedOutcomes = a.outcomes.trim();
  if (a.questionsPerForm !== saved.questionsPerSet) body.questionsPerSet = a.questionsPerForm;
  return body;
}

/** A message for a refusal that isn't about one field. */
function formMessage(error: EvalApiError): string {
  switch (error.code) {
    case 'CHAPTER_NOT_IN_MODULE':
      return "This chapter isn't part of this module. Reopen the builder from the module's Adaptive Assessment chapter.";
    case 'MODULE_NOT_FOUND':
      return 'This module no longer exists. Reload the course and try again.';
    case 'MODULE_NOT_ELIGIBLE':
      return "You can't create an adaptive assessment in this module yet.";
    case 'STAFF_ONLY':
      return 'Only admins and instructors can create adaptive assessments.';
    default:
      return errorText(error);
  }
}

interface UseDetailsStepEvalArgs {
  moduleId: number;
  chapterId?: number;
  orgId?: number;
  /** The saved assessment, or null for a new one */
  assessment: AdaptiveAssessment | null;
  onSaved: (a: AdaptiveAssessment) => void;
  handleError: (e: EvalApiError) => boolean;
}

export interface DetailsStepEval {
  a: BuilderState;
  setField: (patch: Partial<BuilderState>) => void;
  eligibility: ModuleEligibility | null;
  eligibilityLoading: boolean;
  eligibilityError: string | null;
  retryEligibility: () => Promise<void>;
  /** The module has nothing graded and this is a new assessment: show the "can't create" panel */
  isBlocked: boolean;
  /** This will be (or is) the module's Baseline */
  isBaseline: boolean;
  isLocked: boolean;
  isSaving: boolean;
  fieldErrors: DetailsFieldErrors;
  formError: string | null;
  dismissFormError: () => void;
  /** Changing questions per set on a scheduled assessment sends it back to draft */
  willUnschedule: boolean;
  /** Validates, then creates the draft or saves the changed fields. Resolves true when the wizard may move on. */
  saveDetails: () => Promise<boolean>;
}

export function useDetailsStepEval({
  moduleId,
  chapterId,
  orgId,
  assessment,
  onSaved,
  handleError: handleSharedError,
}: UseDetailsStepEvalArgs): DetailsStepEval {
  const [a, setA] = useState<BuilderState>(() => ({
    name: assessment?.title ?? '',
    objective: assessment?.objective ?? '',
    outcomes: assessment?.expectedOutcomes ?? '',
    questionsPerForm: assessment?.questionsPerSet ?? 20,
  }));
  const [showClientErrors, setShowClientErrors] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<DetailsFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  // Eligibility only matters before the assessment exists (p1, p2).
  const {
    data: eligibility,
    isLoading: eligibilityLoading,
    error: eligibilityApiError,
    refetch: retryEligibility,
  } = useGetModuleEligibilityEval(assessment ? null : moduleId || null, orgId);

  const setField = useCallback((patch: Partial<BuilderState>) => {
    setA((prev) => ({ ...prev, ...patch }));
    setFormError(null);
  }, []);

  // Server field errors describe the values that were sent; drop them once a field changes.
  useEffect(() => {
    setServerFieldErrors({});
  }, [a.name, a.objective, a.outcomes, a.questionsPerForm]);

  const fieldErrors = useMemo<DetailsFieldErrors>(
    () => ({ ...(showClientErrors ? validateDetails(a) : {}), ...serverFieldErrors }),
    [a, showClientErrors, serverFieldErrors]
  );

  const eligibilityError = eligibilityApiError
    ? isOrgError(eligibilityApiError)
      ? "We couldn't load this organization's assessment data."
      : errorText(eligibilityApiError)
    : null;

  const isBlocked = !assessment && eligibility?.eligible === false;
  const isBaseline = assessment ? assessment.isBaseline : !!eligibility?.wouldBeBaseline;
  const isLocked = !!assessment?.locked;
  const willUnschedule =
    assessment?.displayStatus === 'scheduled' &&
    Number.isFinite(a.questionsPerForm) &&
    a.questionsPerForm !== assessment.questionsPerSet;

  const { createAssessment } = useCreateAdaptiveAssessmentEval(orgId);
  const { updateDetails } = useUpdateAssessmentDetailsEval(orgId);

  const handleError = useCallback(
    (error: EvalApiError) => {
      if (error.code === 'VALIDATION_FAILED') {
        const fields: string[] = Array.isArray(error.details?.fields) ? error.details!.fields : [];
        const mapped: DetailsFieldErrors = {};
        const unmatched: string[] = [];
        fields.forEach((line) => {
          const [serverField, ...rest] = line.split(':');
          const field = SERVER_FIELD[serverField.trim()];
          const message = rest.join(':').trim() || line;
          if (field && !mapped[field]) mapped[field] = message;
          else if (!field) unmatched.push(line);
        });
        setServerFieldErrors(mapped);
        if (unmatched.length || !fields.length) setFormError(unmatched.join(' ') || error.message);
        return;
      }
      if (handleSharedError(error)) return;
      if (error.code === 'MODULE_NOT_ELIGIBLE') retryEligibility();
      setFormError(formMessage(error));
    },
    [handleSharedError, retryEligibility]
  );

  const saveDetails = useCallback(async (): Promise<boolean> => {
    if (savingRef.current) return false;
    if (assessment?.locked) return true; // read-only: nothing to save

    setFormError(null);
    setShowClientErrors(true);
    if (Object.keys(validateDetails(a)).length > 0) return false;

    if (!assessment) {
      if (isBlocked) {
        setFormError("You can't create an adaptive assessment in this module yet.");
        return false;
      }
      if (!chapterId || !moduleId) {
        setFormError("This builder isn't attached to a chapter. Reopen it from the module's Adaptive Assessment chapter.");
        return false;
      }
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      if (!assessment) {
        const { data, error } = await createAssessment({
          moduleId,
          chapterId: chapterId!,
          title: a.name.trim(),
          objective: a.objective.trim(),
          expectedOutcomes: a.outcomes.trim(),
          questionsPerSet: a.questionsPerForm,
        });
        if (error) {
          handleError(error);
          return false;
        }
        onSaved(data);
        toast({ description: `Draft saved as Assessment #${data.id}.`, variant: 'success', duration: 3200 });
        return true;
      }

      const body = changedDetails(a, assessment);
      if (Object.keys(body).length === 0) return true;

      const { data, error } = await updateDetails(assessment.id, body);
      if (error) {
        handleError(error);
        return false;
      }
      onSaved(data);
      return true;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }, [assessment, a, isBlocked, chapterId, moduleId, createAssessment, updateDetails, handleError, onSaved]);

  return {
    a,
    setField,
    eligibility,
    eligibilityLoading,
    eligibilityError,
    retryEligibility,
    isBlocked,
    isBaseline,
    isLocked,
    isSaving,
    fieldErrors,
    formError,
    dismissFormError: () => setFormError(null),
    willUnschedule,
    saveDetails,
  };
}
