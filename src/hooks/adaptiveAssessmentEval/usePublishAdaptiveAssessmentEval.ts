import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AdaptiveAssessment, PublishAssessmentBody } from "./types";


interface UsePublishAdaptiveAssessmentEvalReturn {
    publishAssessment: (assessmentId: number, body: PublishAssessmentBody) => Promise<EvalResult<AdaptiveAssessment>>;
    data: AdaptiveAssessment | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/assessments/:id/publish: Publish now, Schedule for future, or Save as draft (p8).
 * Errors, in the order checked: POOL_NOT_BUILT, SETTINGS_INCOMPLETE (details.missing), then the SCHEDULE_* codes.
 */
export function usePublishAdaptiveAssessmentEval(orgId?: number): UsePublishAdaptiveAssessmentEvalReturn {
    const [data, setData] = useState<AdaptiveAssessment | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const publishAssessment = useCallback(
        async (assessmentId: number, body: PublishAssessmentBody): Promise<EvalResult<AdaptiveAssessment>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<AdaptiveAssessment>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/publish`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to publish the assessment");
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

    return { publishAssessment, data, isLoading, error, reset };
}
