import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, DeleteTopicResponse } from "./types";


interface UseDeleteTopicV2EvalReturn {
    deleteTopic: (topicId: number) => Promise<EvalResult<DeleteTopicResponse>>;
    data: DeleteTopicResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * DELETE /topic/:id: delete a topic (p22).
 * 409 TOPIC_IN_USE when it has questions or is selected by an assessment (details.questions, details.assessments).
 */
export function useDeleteTopicV2Eval(orgId?: number): UseDeleteTopicV2EvalReturn {
    const [data, setData] = useState<DeleteTopicResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const deleteTopic = useCallback(
        async (topicId: number): Promise<EvalResult<DeleteTopicResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.delete<DeleteTopicResponse>(buildEvalUrl(`/topic/${topicId}`, { orgId }));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to delete the topic");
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

    return { deleteTopic, data, isLoading, error, reset };
}
