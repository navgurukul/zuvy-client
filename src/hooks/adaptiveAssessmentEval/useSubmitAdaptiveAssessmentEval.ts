import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, SubmitAttemptBody, SubmitAttemptResponse } from "./types";


interface UseSubmitAdaptiveAssessmentEvalReturn {
    submitAttempt: (assessmentId: number, body?: SubmitAttemptBody) => Promise<EvalResult<SubmitAttemptResponse>>;
    data: SubmitAttemptResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/student/assessments/:id/submit: "Submit", and when the timer reaches zero (p25).
 * answers is optional: an empty body submits what was saved. Calling it twice is safe.
 */
export function useSubmitAdaptiveAssessmentEval(): UseSubmitAdaptiveAssessmentEvalReturn {
    const [data, setData] = useState<SubmitAttemptResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const submitAttempt = useCallback(
        async (assessmentId: number, body: SubmitAttemptBody = {}): Promise<EvalResult<SubmitAttemptResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<SubmitAttemptResponse>(
                    buildEvalUrl(`/adaptive-assessment/student/assessments/${assessmentId}/submit`),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to submit the assessment");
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

    return { submitAttempt, data, isLoading, error, reset };
}
