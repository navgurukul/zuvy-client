import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, SaveBlueprintBody, SaveBlueprintResponse } from "./types";


interface UseSaveBlueprintEvalReturn {
    saveBlueprint: (assessmentId: number, body: SaveBlueprintBody) => Promise<EvalResult<SaveBlueprintResponse>>;
    data: SaveBlueprintResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * PUT /adaptive-assessment/assessments/:id/blueprint: save the table and level signal (p3).
 * Call on Generate Assessment, on Generate missing questions, and on Back. Leave levelSignal out for a Baseline.
 * Errors: LEVEL_SIGNAL_INVALID (message is ready to show), TOPIC_NOT_FOUND, TOPIC_REPEATED, ASSESSMENT_LIVE_LOCKED.
 */
export function useSaveBlueprintEval(orgId?: number): UseSaveBlueprintEvalReturn {
    const [data, setData] = useState<SaveBlueprintResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const saveBlueprint = useCallback(
        async (assessmentId: number, body: SaveBlueprintBody): Promise<EvalResult<SaveBlueprintResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.put<SaveBlueprintResponse>(
                    buildEvalUrl(`/adaptive-assessment/assessments/${assessmentId}/blueprint`, { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to save the table");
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

    return { saveBlueprint, data, isLoading, error, reset };
}
