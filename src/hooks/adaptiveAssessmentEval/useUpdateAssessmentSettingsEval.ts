import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AdaptiveAssessment, UpdateAssessmentSettingsBody } from "./types";


interface UseUpdateAssessmentSettingsEvalReturn {
    updateSettings: (assessmentId: number, body: UpdateAssessmentSettingsBody) => Promise<EvalResult<AdaptiveAssessment>>;
    data: AdaptiveAssessment | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * PATCH /adaptive-assessment/assessments/:id/settings: pass mark, time limit, proctoring (p7).
 * 400 SETTINGS_INVALID when a toggle is on with no maxViolations (details.fields).
 */
export function useUpdateAssessmentSettingsEval(orgId?: number): UseUpdateAssessmentSettingsEvalReturn {
    const [data, setData] = useState<AdaptiveAssessment | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const updateSettings = useCallback(
        async (assessmentId: number, body: UpdateAssessmentSettingsBody): Promise<EvalResult<AdaptiveAssessment>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.patch<AdaptiveAssessment>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/settings`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to save the settings");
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

    return { updateSettings, data, isLoading, error, reset };
}
