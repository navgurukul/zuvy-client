import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, TopicWithDifficultyEval, TopicsWithDifficultyQuery } from "./types";


interface UseGetTopicsWithDifficultyEvalReturn {
    data: TopicWithDifficultyEval[];
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

interface UseGetTopicsWithDifficultyEvalOptions extends TopicsWithDifficultyQuery {
    orgId?: number;
    /** false skips the fetch (data is kept). Each switch to true fetches again. Default true */
    enabled?: boolean;
}

/**
 * GET /topic/with-difficulty-levels: topic chips with counts for wizard step 2 (p3).
 * "Functions & Closures 47" is name and total. A topic with no questions comes back with zeros and can be selected.
 */
export function useGetTopicsWithDifficultyEval(
    options: UseGetTopicsWithDifficultyEvalOptions = {}
): UseGetTopicsWithDifficultyEvalReturn {
    const { orgId, search, id, limit, offset, enabled = true } = options;
    const [data, setData] = useState<TopicWithDifficultyEval[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(enabled);
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!enabled) return;
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<TopicWithDifficultyEval[]>(
                buildEvalUrl("/topic/with-difficulty-levels", { orgId, search, id, limit, offset })
            );
            if (callId !== latestRequest.current) return;
            setData(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch topics"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [orgId, search, id, limit, offset, enabled]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
