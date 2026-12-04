import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AdaptiveAssessment, ChangeScheduleBody } from "./types";


interface UseChangeAssessmentScheduleEvalReturn {
    changeSchedule: (assessmentId: number, body: ChangeScheduleBody) => Promise<EvalResult<AdaptiveAssessment>>;
    data: AdaptiveAssessment | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * PATCH /adaptive-assessment/assessments/:id/schedule: "Change schedule" (p9).
 * Errors: NOT_SCHEDULED (a draft), ASSESSMENT_LIVE_LOCKED (once live), and the SCHEDULE_* codes.
 */
export function useChangeAssessmentScheduleEval(orgId?: number): UseChangeAssessmentScheduleEvalReturn {
    const [data, setData] = useState<AdaptiveAssessment | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const changeSchedule = useCallback(
        async (assessmentId: number, body: ChangeScheduleBody): Promise<EvalResult<AdaptiveAssessment>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.patch<AdaptiveAssessment>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/schedule`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to change the schedule");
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

    return { changeSchedule, data, isLoading, error, reset };
}
