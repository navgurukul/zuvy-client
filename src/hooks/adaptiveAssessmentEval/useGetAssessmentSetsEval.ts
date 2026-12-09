import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, AssessmentSetsResponse } from "./types";


interface UseGetAssessmentSetsEvalReturn {
    data: AssessmentSetsResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/assessments/:id/sets: review sets and "View sets" (p6, p9).
 * 409 POOL_NOT_BUILT when the pool is not built or is stale (error.details.poolStatus).
 */
export function useGetAssessmentSetsEval(assessmentId: number | null | undefined, orgId?: number): UseGetAssessmentSetsEvalReturn {
    const [data, setData] = useState<AssessmentSetsResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(assessmentId));
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!(assessmentId)) {
            setIsLoading(false);
            return;
        }
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<AssessmentSetsResponse>(buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/sets`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the assessment's sets"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [assessmentId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
