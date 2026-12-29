import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, AttemptReview } from "./types";


interface UseGetAdaptiveAssessmentResultEvalReturn {
    data: AttemptReview | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/student/assessments/:id/result: "View answers" (p26).
 * 409 ATTEMPT_NOT_SUBMITTED before the attempt is submitted.
 */
export function useGetAdaptiveAssessmentResultEval(assessmentId: number | null | undefined): UseGetAdaptiveAssessmentResultEvalReturn {
    const [data, setData] = useState<AttemptReview | null>(null);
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
            const response = await api.get<AttemptReview>(buildEvalUrl(`/adaptive-assessment/student/assessments/${assessmentId}/result`));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch your answers"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [assessmentId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
