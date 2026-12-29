import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, GenerationStartedResponse } from "./types";


interface UseRetryGenerationRequestEvalReturn {
    retryRequest: (requestId: number) => Promise<EvalResult<GenerationStartedResponse>>;
    data: GenerationStartedResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /questions/generation-requests/:id/retry: "Retry" (p15). Starts a new request with the same counts.
 * 409 GENERATION_NOT_FAILED unless the request failed.
 */
export function useRetryGenerationRequestEval(orgId?: number): UseRetryGenerationRequestEvalReturn {
    const [data, setData] = useState<GenerationStartedResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const retryRequest = useCallback(
        async (requestId: number): Promise<EvalResult<GenerationStartedResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<GenerationStartedResponse>(buildEvalUrl(`/questions/generation-requests/${requestId}/retry`, { orgId }));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to retry the generation");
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

    return { retryRequest, data, isLoading, error, reset };
}
