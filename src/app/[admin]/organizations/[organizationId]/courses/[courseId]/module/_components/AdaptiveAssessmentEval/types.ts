import type {
  AdaptiveAssessment,
  EvalApiError,
  GenerationPrefillRow,
} from '@/hooks/adaptiveAssessmentEval/types';

/** Step 1 form fields. */
export interface BuilderState {
  name: string;
  objective: string;
  outcomes: string;
  questionsPerForm: number;
}

/** What the wizard gives every step after step 1 (the assessment exists by then). */
export interface WizardCtx {
  orgId?: number;
  moduleId: number;
  assessment: AdaptiveAssessment;
  /** Store an assessment object a call returned */
  setAssessment: (a: AdaptiveAssessment) => void;
  /** Fetch the assessment again */
  refresh: () => Promise<void>;
  /** Move to a wizard step (1 to 6), running the current step's leave handler first unless skipLeave */
  goTo: (step: number, skipLeave?: boolean) => void;
  /** A step registers what must happen before the wizard leaves it; resolve false to stay */
  setLeave: (fn: (() => Promise<boolean>) | null) => void;
  /** Handles refusals every screen treats the same way. true when handled */
  handleError: (e: EvalApiError) => boolean;
  /** Changes when an AI generation finishes, so counts are fetched again */
  bankVersion: number;
  /** An AI generation of this person's is running */
  generating: boolean;
  /** Opens "Generate missing questions" with these locked minimums */
  openGenerate: (prefill: GenerationPrefillRow[]) => void;
  /** Back to the module's list */
  exit: () => void;
}
