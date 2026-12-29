import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, QuestionExplanation } from "./types";


interface UseGetQuestionExplanationEvalReturn {
    data: QuestionExplanation | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/student/assessments/:id/questions/:questionId/explanation: why the correct option is
 * correct, for a submitted attempt.
 */
export function useGetQuestionExplanationEval(assessmentId: number, questionId: number): UseGetQuestionExplanationEvalReturn {
    const [data, setData] = useState<QuestionExplanation | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<QuestionExplanation>(
                buildEvalUrl(`/adaptive-assessment/student/assessments/${assessmentId}/questions/${questionId}/explanation`)
            );
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the explanation"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [assessmentId, questionId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
