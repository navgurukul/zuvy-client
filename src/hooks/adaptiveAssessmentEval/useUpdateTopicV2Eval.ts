import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, EvalTopic, UpdateTopicEvalBody } from "./types";


interface UseUpdateTopicV2EvalReturn {
    updateTopic: (topicId: number, body: UpdateTopicEvalBody) => Promise<EvalResult<EvalTopic>>;
    data: EvalTopic | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * PATCH /topic/:id: rename or edit a topic (p22). 409 TOPIC_EXISTS when renaming onto an existing name.
 */
export function useUpdateTopicV2Eval(orgId?: number): UseUpdateTopicV2EvalReturn {
    const [data, setData] = useState<EvalTopic | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const updateTopic = useCallback(
        async (topicId: number, body: UpdateTopicEvalBody): Promise<EvalResult<EvalTopic>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.patch<EvalTopic>(
                    buildEvalUrl(`/topic/${topicId}`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to update the topic");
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

    return { updateTopic, data, isLoading, error, reset };
}
