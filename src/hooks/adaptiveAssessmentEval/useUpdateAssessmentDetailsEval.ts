import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AdaptiveAssessment, UpdateAssessmentDetailsBody } from "./types";


interface UseUpdateAssessmentDetailsEvalReturn {
    updateDetails: (assessmentId: number, body: UpdateAssessmentDetailsBody) => Promise<EvalResult<AdaptiveAssessment>>;
    data: AdaptiveAssessment | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * PATCH /adaptive-assessment/assessments/:id/details: step 1, edit the details (p2).
 */
export function useUpdateAssessmentDetailsEval(orgId?: number): UseUpdateAssessmentDetailsEvalReturn {
    const [data, setData] = useState<AdaptiveAssessment | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const updateDetails = useCallback(
        async (assessmentId: number, body: UpdateAssessmentDetailsBody): Promise<EvalResult<AdaptiveAssessment>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.patch<AdaptiveAssessment>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/details`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to save the details");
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

    return { updateDetails, data, isLoading, error, reset };
}
