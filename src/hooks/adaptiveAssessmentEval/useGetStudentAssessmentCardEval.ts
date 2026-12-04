import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, StudentAssessmentCardResponse } from "./types";


interface UseGetStudentAssessmentCardEvalReturn {
    data: StudentAssessmentCardResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/student/modules/:moduleId/assessment: the student's assessment card (p23 to p27).
 * `{ assessmentId: null }` means show nothing; otherwise `state` picks the card.
 */
export function useGetStudentAssessmentCardEval(moduleId: number | null | undefined): UseGetStudentAssessmentCardEvalReturn {
    const [data, setData] = useState<StudentAssessmentCardResponse | null>(null);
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
            const response = await api.get<StudentAssessmentCardResponse>(buildEvalUrl(`/adaptive-assessment/student/modules/${moduleId}/assessment`));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the assessment"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [moduleId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
