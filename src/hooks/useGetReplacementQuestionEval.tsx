import { useState, useCallback } from "react";
import axios from "axios";
import {
    GetReplacementQuestionsApiResponse,
    GetReplacementQuestionsParams,
} from "./hookType";
import { api } from "@/utils/axios.config";

interface UseGetReplacementQuestionsResult {
    getReplacementQuestions: (
        params: GetReplacementQuestionsParams
    ) => Promise<GetReplacementQuestionsApiResponse | null>;
    isFetching: boolean;
    fetchError: string | null;
    fetchErrorCode: string | null;
    replacementQuestions: GetReplacementQuestionsApiResponse | null;
}

export function useGetReplacementQuestions(): UseGetReplacementQuestionsResult {
    const [replacementQuestions, setReplacementQuestions] =
        useState<GetReplacementQuestionsApiResponse | null>(null);
    const [isFetching, setIsFetching] = useState<boolean>(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [fetchErrorCode, setFetchErrorCode] = useState<string | null>(null);

    const getReplacementQuestions = useCallback(
        async (
            params: GetReplacementQuestionsParams
        ): Promise<GetReplacementQuestionsApiResponse | null> => {
            setIsFetching(true);
            setFetchError(null);
            setFetchErrorCode(null);
            try {
                const response = await api.get<GetReplacementQuestionsApiResponse>(
                    `${process.env.NEXT_PUBLIC_EVAL_URL}/questions/replace`,
                    { params }
                );
                setReplacementQuestions(response.data);
                return response.data;
            } catch (err) {
                // Extract the server's human-readable message and error code when available
                if (axios.isAxiosError(err)) {
                    const body = err.response?.data as { message?: string; code?: string } | undefined;
                    setFetchError(body?.message || err.message || "Failed to fetch replacement questions");
                    setFetchErrorCode(body?.code ?? null);
                } else {
                    setFetchError(
                        err instanceof Error ? err.message : "Failed to fetch replacement questions"
                    );
                }
                return null;
            } finally {
                setIsFetching(false);
            }
        },
        []
    );

    return {
        getReplacementQuestions,
        isFetching,
        fetchError,
        fetchErrorCode,
        replacementQuestions,
    };
}
