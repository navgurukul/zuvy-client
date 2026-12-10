import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalTopic } from "./types";


interface UseGetTopicListEvalReturn {
    data: EvalTopic[] | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /topic: the organisation's topic list, shared by the Question Bank, the generation dialog and the wizard (p22).
 */
export function useGetTopicListEval(orgId?: number): UseGetTopicListEvalReturn {
    const [data, setData] = useState<EvalTopic[] | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<EvalTopic[]>(buildEvalUrl("/topic", { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch topics"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
