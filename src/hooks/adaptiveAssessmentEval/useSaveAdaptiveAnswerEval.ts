import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, SaveAnswerBody, SaveAnswerResponse } from "./types";


interface UseSaveAdaptiveAnswerEvalReturn {
    saveAnswer: (assessmentId: number, questionId: number, body: SaveAnswerBody) => Promise<EvalResult<SaveAnswerResponse>>;
    data: SaveAnswerResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * PUT /adaptive-assessment/student/assessments/:id/answers/:questionId: "Save & Next" (p25). { selectedOption: null } clears it.
 * Errors: ATTEMPT_TIME_UP (call submit, then show the result), ATTEMPT_ALREADY_SUBMITTED, QUESTION_NOT_IN_SET.
 */
export function useSaveAdaptiveAnswerEval(): UseSaveAdaptiveAnswerEvalReturn {
    const [data, setData] = useState<SaveAnswerResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const saveAnswer = useCallback(
        async (assessmentId: number, questionId: number, body: SaveAnswerBody): Promise<EvalResult<SaveAnswerResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.put<SaveAnswerResponse>(
                    buildEvalUrl(`/adaptive-assessment/student/assessments/${assessmentId}/answers/${questionId}`),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to save your answer");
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

    return { saveAnswer, data, isLoading, error, reset };
}
