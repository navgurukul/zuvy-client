import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, ProposeDistributionBody, ProposeDistributionResponse } from "./types";


interface UseProposeDistributionEvalReturn {
    proposeDistribution: (assessmentId: number, body: ProposeDistributionBody) => Promise<EvalResult<ProposeDistributionResponse>>;
    data: ProposeDistributionResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/assessments/:id/distribution/propose: choosing topics and "Reset to proposed" (p3).
 */
export function useProposeDistributionEval(orgId?: number): UseProposeDistributionEvalReturn {
    const [data, setData] = useState<ProposeDistributionResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const proposeDistribution = useCallback(
        async (assessmentId: number, body: ProposeDistributionBody): Promise<EvalResult<ProposeDistributionResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<ProposeDistributionResponse>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/distribution/propose`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to propose a distribution");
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

    return { proposeDistribution, data, isLoading, error, reset };
}
