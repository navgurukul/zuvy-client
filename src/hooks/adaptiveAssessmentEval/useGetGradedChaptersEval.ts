import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, GradedChaptersResponse } from "./types";


interface UseGetGradedChaptersEvalReturn {
    data: GradedChaptersResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/modules/:moduleId/graded-chapters: chapters for the level signal (p3).
 * Pass moduleId as null for a Baseline: it has no level signal, so the call is skipped.
 */
export function useGetGradedChaptersEval(moduleId: number | null | undefined, orgId?: number): UseGetGradedChaptersEvalReturn {
    const [data, setData] = useState<GradedChaptersResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(moduleId));
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!(moduleId)) {
            setIsLoading(false);
            return;
        }
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<GradedChaptersResponse>(buildEvalUrl(`/adaptive-assessment/modules/${moduleId}/graded-chapters`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the graded chapters"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [moduleId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
