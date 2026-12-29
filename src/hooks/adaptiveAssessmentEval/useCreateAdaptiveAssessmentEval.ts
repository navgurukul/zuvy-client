import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, AdaptiveAssessment, CreateAdaptiveAssessmentBody } from "./types";


interface UseCreateAdaptiveAssessmentEvalReturn {
    createAssessment: (body: CreateAdaptiveAssessmentBody) => Promise<EvalResult<AdaptiveAssessment>>;
    data: AdaptiveAssessment | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/assessments: step 1, create the draft (p2). Always creates a new assessment; keep the returned id.
 * Errors: VALIDATION_FAILED, CHAPTER_NOT_IN_MODULE, MODULE_NOT_ELIGIBLE, MODULE_NOT_FOUND.
 */
export function useCreateAdaptiveAssessmentEval(orgId?: number): UseCreateAdaptiveAssessmentEvalReturn {
    const [data, setData] = useState<AdaptiveAssessment | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const createAssessment = useCallback(
        async (body: CreateAdaptiveAssessmentBody): Promise<EvalResult<AdaptiveAssessment>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<AdaptiveAssessment>(
                    buildEvalUrl("/adaptive-assessment/assessments", { orgId }),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to create the assessment");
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

    return { createAssessment, data, isLoading, error, reset };
}
