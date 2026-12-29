import { useState, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, CheckDistributionBody, DistributionCheck } from "./types";


interface UseCheckDistributionEvalReturn {
    checkDistribution: (assessmentId: number, body: CheckDistributionBody) => Promise<EvalResult<DistributionCheck>>;
    data: DistributionCheck | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/assessments/:id/distribution/check: the − and + buttons (p3). Nothing is saved.
 * Call after each change with a short debounce. Only the latest call's answer is kept in `data`.
 */
export function useCheckDistributionEval(orgId?: number): UseCheckDistributionEvalReturn {
    const [data, setData] = useState<DistributionCheck | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const checkDistribution = useCallback(
        async (assessmentId: number, body: CheckDistributionBody): Promise<EvalResult<DistributionCheck>> => {
            const callId = ++latestRequest.current;
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<DistributionCheck>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/distribution/check`, { orgId }),
                    body
                );
                if (callId === latestRequest.current) setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to check the distribution");
                if (callId === latestRequest.current) setError(apiError);
                return { data: null, error: apiError };
            } finally {
                if (callId === latestRequest.current) setIsLoading(false);
            }
        },
        [orgId]
    );

    const reset = useCallback(() => {
        setData(null);
        setError(null);
    }, []);

    return { checkDistribution, data, isLoading, error, reset };
}
