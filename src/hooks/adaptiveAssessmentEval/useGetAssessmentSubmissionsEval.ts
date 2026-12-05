import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, AssessmentSubmissionsResponse } from "./types";


interface UseGetAssessmentSubmissionsEvalReturn {
    data: AssessmentSubmissionsResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/assessments/:id/submissions: every student of the bootcamp, including those not started (p10).
 */
export function useGetAssessmentSubmissionsEval(assessmentId: number | null | undefined, orgId?: number): UseGetAssessmentSubmissionsEvalReturn {
    const [data, setData] = useState<AssessmentSubmissionsResponse | null>(null);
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
            const response = await api.get<AssessmentSubmissionsResponse>(buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/submissions`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch submissions"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [assessmentId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
