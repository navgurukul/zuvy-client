import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { CurrentGenerationRequestResponse, EvalApiError, GenerationRequestSummary } from "./types";


interface UseGetCurrentGenerationRequestEvalReturn {
    /** The request to show in the badge, or null when there is nothing to show */
    request: GenerationRequestSummary | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

interface UseGetCurrentGenerationRequestEvalOptions {
    orgId?: number;
    /** How often to refetch while status is "generating". 0 turns polling off. Default 5000 ms */
    pollIntervalMs?: number;
}

/**
 * GET /questions/generation-requests/current: the AI generation badge on every admin page (p15, p16). Never for students.
 * Refetches every few seconds while the request is generating. Also call refetch() when the
 * socket event "generation:updated" arrives.
 */
export function useGetCurrentGenerationRequestEval(
    options: UseGetCurrentGenerationRequestEvalOptions = {}
): UseGetCurrentGenerationRequestEvalReturn {
    const { orgId, pollIntervalMs = 5000 } = options;
    const [request, setRequest] = useState<GenerationRequestSummary | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<EvalApiError | null>(null);
    const latestRequest = useRef(0);

    // silent: a background poll, which leaves isLoading alone so the badge doesn't flicker
    const fetchData = useCallback(async (silent: boolean = false) => {
        const callId = ++latestRequest.current;
        if (!silent) setIsLoading(true);
        setError(null);
        try {
            const response = await api.get<CurrentGenerationRequestResponse>(
                buildEvalUrl("/questions/generation-requests/current", { orgId })
            );
            if (callId !== latestRequest.current) return;
            setRequest(response.data?.request ?? null);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch the generation status"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [orgId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const isGenerating = request?.status === "generating";

    useEffect(() => {
        if (!isGenerating || pollIntervalMs <= 0) return;
        const timer = setInterval(() => fetchData(true), pollIntervalMs);
        return () => clearInterval(timer);
    }, [isGenerating, pollIntervalMs, fetchData]);

    return { request, isLoading, error, refetch: () => fetchData() };
}
