import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/use-toast';
import { useGetModuleEligibilityEval } from '@/hooks/adaptiveAssessmentEval/useGetModuleEligibilityEval';
import { useGetModuleAssessmentsEval } from '@/hooks/adaptiveAssessmentEval/useGetModuleAssessmentsEval';
import { useGetAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useGetAdaptiveAssessmentEval';
import { useCreateAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useCreateAdaptiveAssessmentEval';
import { useUpdateAssessmentDetailsEval } from '@/hooks/adaptiveAssessmentEval/useUpdateAssessmentDetailsEval';
import {
  AdaptiveAssessment,
  EvalApiError,
  ModuleEligibility,
  UpdateAssessmentDetailsBody,
} from '@/hooks/adaptiveAssessmentEval/types';
import { BuilderState } from './types';

/** Step 1 rules from the API guide (section 3.3). */
export const DETAILS_LIMITS = { textMax: 255, perSetMin: 5, perSetMax: 200 } as const;

export type DetailsField = 'name' | 'objective' | 'outcomes' | 'questionsPerForm';
export type DetailsFieldErrors = Partial<Record<DetailsField, string>>;

/** Server field name → builder field name, for VALIDATION_FAILED details.fields. */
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
    ['outcomes', a.outcomes, 'Expected outcomes'],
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

const ORG_CODES = ['ORG_CONTEXT_REQUIRED', 'ORG_NOT_FOUND', 'ORG_MISMATCH'];
const ORG_MESSAGE = "We couldn't load this organization's assessment data.";
const NETWORK_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

/** A message for a refusal that isn't about one field. */
function formMessage(error: EvalApiError): string {
  if (!error.code && !error.statusCode) return NETWORK_MESSAGE;
  if (error.code && ORG_CODES.includes(error.code)) return ORG_MESSAGE;
  switch (error.code) {
    case 'CHAPTER_NOT_IN_MODULE':
      return "This chapter isn't part of this module. Reopen the builder from the module's Adaptive Assessment chapter.";
    case 'MODULE_NOT_FOUND':
      return 'This module no longer exists. Reload the course and try again.';
    case 'MODULE_NOT_ELIGIBLE':
      return "You can't create an adaptive assessment in this module yet.";
    case 'ASSESSMENT_LIVE_LOCKED':
      return 'Editing is locked once an assessment goes live.';
    case 'ASSESSMENT_NOT_FOUND':
      return 'This assessment was deleted. Your details are still here; continue to create it again.';
    case 'STAFF_ONLY':
      return "Only admins and instructors can create adaptive assessments.";
    default:
      return error.message;
  }
}

interface UseDetailsStepEvalArgs {
  moduleId: number;
  chapterId?: number;
  orgId?: number;
  a: BuilderState;
  set: (patch: Partial<BuilderState>) => void;
  /** true while the older /ai-assessment flow owns this chapter: step 1 is then read-only and not saved here */
  readOnly: boolean;
}

export interface DetailsStepEval {
  eligibility: ModuleEligibility | null;
  eligibilityLoading: boolean;
  eligibilityError: string | null;
  retryEligibility: () => Promise<void>;
  /** The module has nothing graded and no assessment exists yet: show the "can't create" panel */
  isBlocked: boolean;
  /** This will be (or is) the module's Baseline */
  isBaseline: boolean;
  /** The saved draft on the eval server, once created or reopened */
  assessment: AdaptiveAssessment | null;
  isHydrating: boolean;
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
  a,
  set,
  readOnly,
}: UseDetailsStepEvalArgs): DetailsStepEval {
  const [assessment, setAssessment] = useState<AdaptiveAssessment | null>(null);
  const [showClientErrors, setShowClientErrors] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<DetailsFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const savingRef = useRef(false);

  // ---- Eligibility (p1, p2) ----
  const {
    data: eligibility,
    isLoading: eligibilityLoading,
    error: eligibilityApiError,
    refetch: retryEligibility,
  } = useGetModuleEligibilityEval(moduleId || null, orgId);

  // ---- Reopen the newest assessment of this chapter, if there is one ----
  const { data: moduleList, isLoading: listLoading } = useGetModuleAssessmentsEval(
    readOnly ? null : moduleId || null,
    orgId
  );
  const newestId = moduleList?.assessments?.[0]?.id ?? null;
  // A failed reopen (e.g. ASSESSMENT_NOT_FOUND) just starts a new draft.
  const { data: newest, isLoading: newestLoading } = useGetAdaptiveAssessmentEval(
    readOnly ? null : newestId,
    orgId
  );

  const hydrated = useRef(false);
  useEffect(() => {
    if (hydrated.current || readOnly || !newest) return;
    hydrated.current = true;
    // The list is per module; only reopen it when it belongs to this chapter.
    if (chapterId && newest.chapterId !== chapterId) return;
    setAssessment(newest);
    set({
      name: newest.title,
      objective: newest.objective,
      outcomes: newest.expectedOutcomes,
      questionsPerForm: newest.questionsPerSet,
      status: newest.displayStatus === 'ended' ? 'published' : newest.displayStatus,
    });
  }, [newest, chapterId, readOnly, set]);

  const isHydrating = !readOnly && !assessment && (listLoading || (newestId !== null && newestLoading));

  // ---- Errors ----
  // Server field errors describe the values that were sent; drop them once a field changes.
  useEffect(() => {
    setServerFieldErrors({});
  }, [a.name, a.objective, a.outcomes, a.questionsPerForm]);

  const fieldErrors = useMemo<DetailsFieldErrors>(
    () => ({ ...(showClientErrors ? validateDetails(a) : {}), ...serverFieldErrors }),
    [a, showClientErrors, serverFieldErrors]
  );

  const eligibilityError = eligibilityApiError
    ? eligibilityApiError.code && ORG_CODES.includes(eligibilityApiError.code)
      ? ORG_MESSAGE
      : eligibilityApiError.code
        ? eligibilityApiError.message
        : NETWORK_MESSAGE
    : null;

  const isBlocked = !readOnly && !assessment && eligibility?.eligible === false;
  const isBaseline = assessment ? assessment.isBaseline : !!eligibility?.wouldBeBaseline;
  const isLocked = !!assessment?.locked;
  const willUnschedule =
    !!assessment &&
    assessment.displayStatus === 'scheduled' &&
    Number.isFinite(a.questionsPerForm) &&
    a.questionsPerForm !== assessment.questionsPerSet;

  const { createAssessment } = useCreateAdaptiveAssessmentEval(orgId);
  const { updateDetails } = useUpdateAssessmentDetailsEval(orgId);
  const [isSaving, setIsSaving] = useState(false);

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
      if (error.code === 'MODULE_NOT_ELIGIBLE') retryEligibility();
      if (error.code === 'ASSESSMENT_LIVE_LOCKED' && assessment) {
        setAssessment({ ...assessment, locked: true });
      }
      if (error.code === 'ASSESSMENT_NOT_FOUND') {
        // Deleted elsewhere: forget it, so the next Continue creates a new draft.
        setAssessment(null);
        set({ status: 'editing' });
      }
      setFormError(formMessage(error));
    },
    [assessment, retryEligibility, set]
  );

  const saveDetails = useCallback(async (): Promise<boolean> => {
    if (readOnly) return true;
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
        hydrated.current = true; // don't let a late hydration overwrite the new draft
        setAssessment(data);
        set({ status: 'draft' });
        toast({ description: `Draft saved as Assessment #${data.id}.`, variant: 'success', duration: 3200 });
        return true;
      }

      const body = changedDetails(a, assessment);
      if (Object.keys(body).length === 0) return true;

      const wasScheduled = assessment.displayStatus === 'scheduled';
      const { data, error } = await updateDetails(assessment.id, body);
      if (error) {
        handleError(error);
        return false;
      }
      setAssessment(data);
      if (wasScheduled && data.displayStatus === 'draft') {
        set({ status: 'draft' });
        toast({
          title: 'Moved back to draft',
          description: 'The question sets no longer match. Build the pool and publish again.',
          duration: 6000,
        });
      } else {
        toast({ description: 'Details saved.', variant: 'success', duration: 2400 });
      }
      return true;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }, [readOnly, assessment, a, isBlocked, chapterId, moduleId, createAssessment, updateDetails, handleError, set]);

  return {
    eligibility,
    eligibilityLoading,
    eligibilityError,
    retryEligibility,
    isBlocked,
    isBaseline,
    assessment,
    isHydrating,
    isLocked,
    isSaving,
    fieldErrors,
    formError,
    dismissFormError: () => setFormError(null),
    willUnschedule,
    saveDetails,
  };
}
