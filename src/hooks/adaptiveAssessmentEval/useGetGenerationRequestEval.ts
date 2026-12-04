import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, GenerationRequestDetail } from "./types";


interface UseGetGenerationRequestEvalReturn {
    data: GenerationRequestDetail | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /questions/generation-requests/:id: "See what's missing" (p20, p21).
 */
export function useGetGenerationRequestEval(requestId: number | null | undefined, orgId?: number): UseGetGenerationRequestEvalReturn {
    const [data, setData] = useState<GenerationRequestDetail | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(requestId));
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!(requestId)) {
            setIsLoading(false);
            return;
        }
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<GenerationRequestDetail>(buildEvalUrl(`/questions/generation-requests/${requestId}`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the generation request"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [requestId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
