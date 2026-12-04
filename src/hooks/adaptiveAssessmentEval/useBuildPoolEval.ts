import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, BuildPoolResponse } from "./types";


interface UseBuildPoolEvalReturn {
    buildPool: (assessmentId: number) => Promise<EvalResult<BuildPoolResponse>>;
    data: BuildPoolResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/assessments/:id/build-pool: "Generate Assessment" (p5). No body.
 * Errors: POOL_SHORT (details.shortages, details.totalShort), DISTRIBUTION_MISSING, DISTRIBUTION_TOTAL_MISMATCH,
 * LEVEL_SIGNAL_INVALID, ASSESSMENT_LIVE_LOCKED. Go back to step 2 on each.
 */
export function useBuildPoolEval(orgId?: number): UseBuildPoolEvalReturn {
    const [data, setData] = useState<BuildPoolResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const buildPool = useCallback(
        async (assessmentId: number): Promise<EvalResult<BuildPoolResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<BuildPoolResponse>(buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/build-pool`, { orgId }));
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to build the question pool");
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

    return { buildPool, data, isLoading, error, reset };
}
