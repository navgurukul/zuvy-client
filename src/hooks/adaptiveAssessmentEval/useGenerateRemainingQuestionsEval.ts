import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, GenerationStartedResponse } from "./types";


interface UseGenerateRemainingQuestionsEvalReturn {
    generateRemaining: (requestId: number) => Promise<EvalResult<GenerationStartedResponse>>;
    data: GenerationStartedResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /questions/generation-requests/:id/generate-remaining: "Generate the remaining N" (p21).
 * Errors: GENERATION_NO_GAPS, GENERATION_NOT_FINISHED.
 */
export function useGenerateRemainingQuestionsEval(orgId?: number): UseGenerateRemainingQuestionsEvalReturn {
    const [data, setData] = useState<GenerationStartedResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const generateRemaining = useCallback(
        async (requestId: number): Promise<EvalResult<GenerationStartedResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<GenerationStartedResponse>(buildEvalUrl(`/questions/generation-requests/${requestId}/generate-remaining`, { orgId }));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to generate the remaining questions");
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

    return { generateRemaining, data, isLoading, error, reset };
}
