import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, DismissGenerationResponse } from "./types";


interface UseDismissGenerationRequestEvalReturn {
    dismissRequest: (requestId: number) => Promise<EvalResult<DismissGenerationResponse>>;
    data: DismissGenerationResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /questions/generation-requests/:id/dismiss: close the badge (p15).
 * 409 GENERATION_NOT_FINISHED while it is still generating.
 */
export function useDismissGenerationRequestEval(orgId?: number): UseDismissGenerationRequestEvalReturn {
    const [data, setData] = useState<DismissGenerationResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const dismissRequest = useCallback(
        async (requestId: number): Promise<EvalResult<DismissGenerationResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<DismissGenerationResponse>(buildEvalUrl(`/questions/generation-requests/${requestId}/dismiss`, { orgId }));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to close the notice");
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

    return { dismissRequest, data, isLoading, error, reset };
}
