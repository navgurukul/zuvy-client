import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, StartAttemptResponse } from "./types";


interface UseStartAdaptiveAssessmentEvalReturn {
    startAttempt: (assessmentId: number) => Promise<EvalResult<StartAttemptResponse>>;
    data: StartAttemptResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/student/assessments/:id/start: Start, and resume after a reload (p24, p25).
 * The first call starts the clock; later calls return the same attempt with saved answers.
 * Errors: ASSESSMENT_NOT_OPEN (details.opensAt), ASSESSMENT_ENDED, ATTEMPT_ALREADY_SUBMITTED, ATTEMPT_TIME_UP,
 * ASSESSMENT_NOT_FOUND, NOT_ENROLLED.
 */
export function useStartAdaptiveAssessmentEval(): UseStartAdaptiveAssessmentEvalReturn {
    const [data, setData] = useState<StartAttemptResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const startAttempt = useCallback(
        async (assessmentId: number): Promise<EvalResult<StartAttemptResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<StartAttemptResponse>(buildEvalUrl(`/adaptive-assessment/student/assessments/${assessmentId}/start`));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to start the assessment");
                setError(apiError);
                return { data: null, error: apiError };
            } finally {
                setIsLoading(false);
            }
        },
        []
    );

    const reset = useCallback(() => {
        setData(null);
        setError(null);
    }, []);

    return { startAttempt, data, isLoading, error, reset };
}
