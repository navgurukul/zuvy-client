import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, DeleteAssessmentResponse } from "./types";


interface UseDeleteAdaptiveAssessmentEvalReturn {
    deleteAssessment: (assessmentId: number) => Promise<EvalResult<DeleteAssessmentResponse>>;
    data: DeleteAssessmentResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * DELETE /adaptive-assessment/assessments/:id: delete (p11). Sends { confirm: true } as the body; call it after the dialog is confirmed.
 * Errors: CONFIRMATION_REQUIRED, ASSESSMENT_LIVE_LOCKED (the list row's canDelete says when it is allowed).
 */
export function useDeleteAdaptiveAssessmentEval(orgId?: number): UseDeleteAdaptiveAssessmentEvalReturn {
    const [data, setData] = useState<DeleteAssessmentResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const deleteAssessment = useCallback(
        async (assessmentId: number): Promise<EvalResult<DeleteAssessmentResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.delete<DeleteAssessmentResponse>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}`, { orgId }),
                    { data: { confirm: true } }
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to delete the assessment");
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

    return { deleteAssessment, data, isLoading, error, reset };
}
