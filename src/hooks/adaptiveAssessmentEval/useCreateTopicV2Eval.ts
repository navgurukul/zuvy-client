import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, CreateTopicEvalBody, EvalTopic } from "./types";


interface UseCreateTopicV2EvalReturn {
    createTopic: (body: CreateTopicEvalBody) => Promise<EvalResult<EvalTopic>>;
    data: EvalTopic | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /topic: "+ Add topic" (p18, p22).
 * 409 TOPIC_EXISTS for a name the organisation already has; details.topicId is the existing topic, to select instead.
 */
export function useCreateTopicV2Eval(orgId?: number): UseCreateTopicV2EvalReturn {
    const [data, setData] = useState<EvalTopic | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const createTopic = useCallback(
        async (body: CreateTopicEvalBody): Promise<EvalResult<EvalTopic>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<EvalTopic>(
                    buildEvalUrl("/topic", { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to add the topic");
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

    return { createTopic, data, isLoading, error, reset };
}
