import { useState, useCallback } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, EvalResult, ReportViolationBody, ReportViolationResponse } from "./types";


interface UseReportViolationEvalReturn {
    reportViolation: (assessmentId: number, body: ReportViolationBody) => Promise<EvalResult<ReportViolationResponse>>;
    data: ReportViolationResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    reset: () => void;
}

/**
 * POST /adaptive-assessment/student/assessments/:id/violations: a tab switch or copy-paste (p25).
 * When autoSubmitted is true, stop the attempt and show the completed card.
 */
export function useReportViolationEval(): UseReportViolationEvalReturn {
    const [data, setData] = useState<ReportViolationResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<EvalApiError | null>(null);

    const reportViolation = useCallback(
        async (assessmentId: number, body: ReportViolationBody): Promise<EvalResult<ReportViolationResponse>> => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await api.post<ReportViolationResponse>(
                    buildEvalUrl(`/adaptive-assessment/student/assessments/${assessmentId}/violations`),
                    body
                );
                setData(response.data);
                return { data: response.data, error: null };
            } catch (err) {
                const apiError = toEvalApiError(err, "Failed to report the violation");
                setError(apiError);
                return { data: null, error: apiError };
            } finally {
                setIsLoading(false);
            }
        },
        []
    );

    const reset = useCallback(() => {
        setData(null);
        setError(null);
    }, []);

    return { reportViolation, data, isLoading, error, reset };
}
