import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AddTopicSubtopicBody, EvalTopic } from "./types";


interface UseAddTopicSubtopicEvalReturn {
    addSubtopic: (topicId: number, body: AddTopicSubtopicBody) => Promise<EvalResult<EvalTopic>>;
    data: EvalTopic | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /topic/:id/subtopics: add a subtopic (p22). Body { subtopic: "Name" }.
 */
export function useAddTopicSubtopicEval(orgId?: number): UseAddTopicSubtopicEvalReturn {
    const [data, setData] = useState<EvalTopic | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const addSubtopic = useCallback(
        async (topicId: number, body: AddTopicSubtopicBody): Promise<EvalResult<EvalTopic>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<EvalTopic>(
                    buildEvalUrl(`/topic/${topicId}/subtopics`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to add the subtopic");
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

    return { addSubtopic, data, isLoading, error, reset };
}
