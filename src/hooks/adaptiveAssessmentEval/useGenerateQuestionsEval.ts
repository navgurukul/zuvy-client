import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, GenerateQuestionsEvalBody, GenerationStartedResponse } from "./types";


interface UseGenerateQuestionsEvalReturn {
    generateQuestions: (body: GenerateQuestionsEvalBody) => Promise<EvalResult<GenerationStartedResponse>>;
    data: GenerationStartedResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /questions/generate: start a generation (p18, p19). Keep generationRequestId; the badge follows it.
 * Add sourceAssessmentId only when filling an assessment's shortage.
 * 400 BELOW_ASSESSMENT_MINIMUM when a count is below check.generationPrefill (details.below).
 */
export function useGenerateQuestionsEval(orgId?: number): UseGenerateQuestionsEvalReturn {
    const [data, setData] = useState<GenerationStartedResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const generateQuestions = useCallback(
        async (body: GenerateQuestionsEvalBody): Promise<EvalResult<GenerationStartedResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<GenerationStartedResponse>(
                    buildEvalUrl("/questions/generate", { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to start question generation");
                setError(apiError);
                return { data: null, error: apiError };
            } finally {
                setIsLoading(false);
            }
        },
        [orgId]
    );

    const reset = useCallback(() => {
        setData(null);
        setError(null);
    }, []);

    return { generateQuestions, data, isLoading, error, reset };
}
