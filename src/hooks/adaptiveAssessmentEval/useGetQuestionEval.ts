import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, BankQuestion } from "./types";


interface UseGetQuestionEvalReturn {
    data: BankQuestion | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /questions/:id: view one question from the bank (p17).
 */
export function useGetQuestionEval(questionId: number | null | undefined, orgId?: number): UseGetQuestionEvalReturn {
    const [data, setData] = useState<BankQuestion | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(questionId));
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!(questionId)) {
            setIsLoading(false);
            return;
        }
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<BankQuestion>(buildEvalUrl(`/questions/${questionId}`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the question"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [questionId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
