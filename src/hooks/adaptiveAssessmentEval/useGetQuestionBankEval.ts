import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, QuestionBankQuery, QuestionBankResponse } from "./types";


interface UseGetQuestionBankEvalReturn {
    data: QuestionBankResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

interface UseGetQuestionBankEvalOptions extends QuestionBankQuery {
    orgId?: number;
}

/**
 * GET /questions?page=&limit=&topicName=&difficulty=: the Question Bank list, newest first (p17, p20).
 * Each row has usage (the Usage column), isNew (the New tag) and canDelete (greys out the bin). limit is at most 100.
 */
export function useGetQuestionBankEval(options: UseGetQuestionBankEvalOptions = {}): UseGetQuestionBankEvalReturn {
    const { orgId, page = 1, limit = 20, topicName, difficulty } = options;
    const [data, setData] = useState<QuestionBankResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<QuestionBankResponse>(
                buildEvalUrl("/questions", { orgId, page, limit, topicName, difficulty })
            );
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch questions"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [orgId, page, limit, topicName, difficulty]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
