import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, BulkDeleteQuestionsBody, BulkDeleteQuestionsResponse } from "./types";


interface UseBulkDeleteQuestionsEvalReturn {
    bulkDeleteQuestions: (body: BulkDeleteQuestionsBody) => Promise<EvalResult<BulkDeleteQuestionsResponse>>;
    data: BulkDeleteQuestionsResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /questions/bulk-delete: "Delete MCQs (3)" (p17). At most 100 ids. Deletes what it can and reports the rest.
 */
export function useBulkDeleteQuestionsEval(orgId?: number): UseBulkDeleteQuestionsEvalReturn {
    const [data, setData] = useState<BulkDeleteQuestionsResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const bulkDeleteQuestions = useCallback(
        async (body: BulkDeleteQuestionsBody): Promise<EvalResult<BulkDeleteQuestionsResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<BulkDeleteQuestionsResponse>(
                    buildEvalUrl("/questions/bulk-delete", { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to delete the questions");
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

    return { bulkDeleteQuestions, data, isLoading, error, reset };
}
