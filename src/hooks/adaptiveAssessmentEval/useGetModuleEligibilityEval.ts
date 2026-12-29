import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, ModuleEligibility } from "./types";


interface UseGetModuleEligibilityEvalReturn {
    data: ModuleEligibility | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/modules/:moduleId/eligibility: can one be created here, and will it be the Baseline (p1, p2).
 */
export function useGetModuleEligibilityEval(moduleId: number | null | undefined, orgId?: number): UseGetModuleEligibilityEvalReturn {
    const [data, setData] = useState<ModuleEligibility | null>(null);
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
            const response = await api.get<ModuleEligibility>(buildEvalUrl(`/adaptive-assessment/modules/${moduleId}/eligibility`, { orgId }));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to check whether this module can have an adaptive assessment"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [moduleId, orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
