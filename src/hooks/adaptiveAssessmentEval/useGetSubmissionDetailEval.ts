import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, SubmissionDetail } from "./types";


interface UseGetSubmissionDetailEvalReturn {
    data: SubmissionDetail | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/assessments/:id/submissions/:studentId: one submission and its proctoring log (p13).
 * 404 ATTEMPT_NOT_FOUND for a student who has not started.
 */
export function useGetSubmissionDetailEval(assessmentId: number | null | undefined, studentId: number | null | undefined, orgId?: number): UseGetSubmissionDetailEvalReturn {
    const [data, setData] = useState<SubmissionDetail | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(assessmentId && studentId));
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!(assessmentId && studentId)) {
            setIsLoading(false);
            return;
        }
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<SubmissionDetail>(buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/submissions/${studentId}`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the submission"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [assessmentId, studentId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
