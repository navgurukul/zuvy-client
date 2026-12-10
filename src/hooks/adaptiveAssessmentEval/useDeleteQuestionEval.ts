import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, DeleteQuestionResponse } from "./types";


interface UseDeleteQuestionEvalReturn {
    deleteQuestion: (questionId: number) => Promise<EvalResult<DeleteQuestionResponse>>;
    data: DeleteQuestionResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * DELETE /questions/:id: delete one question (p17).
 * 409 QUESTION_IN_USE when it is in an assessment or has student answers (details.reason, details.usedIn).
 */
export function useDeleteQuestionEval(orgId?: number): UseDeleteQuestionEvalReturn {
    const [data, setData] = useState<DeleteQuestionResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const deleteQuestion = useCallback(
        async (questionId: number): Promise<EvalResult<DeleteQuestionResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.delete<DeleteQuestionResponse>(buildEvalUrl(`/questions/${questionId}`, { orgId }));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to delete the question");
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

    return { deleteQuestion, data, isLoading, error, reset };
}
