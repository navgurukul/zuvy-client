import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, ModuleGradesResponse } from "./types";


interface UseGetModuleGradesEvalReturn {
    data: ModuleGradesResponse | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/modules/:moduleId/grades: module grades (p12).
 */
export function useGetModuleGradesEval(moduleId: number | null | undefined, orgId?: number): UseGetModuleGradesEvalReturn {
    const [data, setData] = useState<ModuleGradesResponse | null>(null);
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
            const response = await api.get<ModuleGradesResponse>(buildEvalUrl(`/adaptive-assessment/modules/${moduleId}/grades`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch module grades"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [moduleId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
