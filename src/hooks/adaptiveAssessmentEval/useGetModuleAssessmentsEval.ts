import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, ModuleAssessmentList } from "./types";


interface UseGetModuleAssessmentsEvalReturn {
    data: ModuleAssessmentList | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/modules/:moduleId/assessments: the module's list, newest save first (p10).
 */
export function useGetModuleAssessmentsEval(moduleId: number | null | undefined, orgId?: number): UseGetModuleAssessmentsEvalReturn {
    const [data, setData] = useState<ModuleAssessmentList | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(Boolean(moduleId));
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    const fetchData = useCallback(async () => {
        if (!(moduleId)) {
            setIsLoading(false);
            return;
        }
        const callId = ++latestRequest.current;
        setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<ModuleAssessmentList>(buildEvalUrl(`/adaptive-assessment/modules/${moduleId}/assessments`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the module's adaptive assessments"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [moduleId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
