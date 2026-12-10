import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AdaptiveAssessment } from "./types";


interface UseEndAdaptiveAssessmentEvalReturn {
    endAssessment: (assessmentId: number) => Promise<EvalResult<AdaptiveAssessment>>;
    isLoading: boolean;
    error: EvalApiError | null;
}

/**
 * POST /adaptive-assessment/assessments/:id/end: end a live assessment now (guide 4.1).
 * Attempts in progress are submitted with submissionType "timer". Cannot be undone.
 * 409 NOT_LIVE unless displayStatus is "published".
 */
export function useEndAdaptiveAssessmentEval(orgId?: number): UseEndAdaptiveAssessmentEvalReturn {
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const endAssessment = useCallback(
        async (assessmentId: number): Promise<EvalResult<AdaptiveAssessment>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<AdaptiveAssessment>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/end`, { orgId })
                );
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to end the assessment");
                setError(apiError);
                return { data: null, error: apiError };
            } finally {
                setIsLoading(false);
            }
        },
        [orgId]
    );

    return { endAssessment, isLoading, error };
}
