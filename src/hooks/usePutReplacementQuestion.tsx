import { useState, useCallback } from "react";
import axios from "axios";
import {
    ReplaceQuestionApiResponse,
    ReplaceQuestionRequestBody,
    ReplaceQuestionResult,
} from "./hookType";
import { api } from "@/utils/axios.config";

interface UseReplaceQuestionResult {
    replaceQuestion: (
        questionId: string | number,
        body: ReplaceQuestionRequestBody,
        orgId?: number
    ) => Promise<ReplaceQuestionResult | null>;
    isReplacing: boolean;
    replaceError: string | null;
    replaceErrorCode: string | null;
    replacedResult: ReplaceQuestionResult | null;
}

export function useReplaceQuestion(): UseReplaceQuestionResult {
    const [replacedResult, setReplacedResult] =
        useState<ReplaceQuestionResult | null>(null);
    const [isReplacing, setIsReplacing] = useState<boolean>(false);
    const [replaceError, setReplaceError] = useState<string | null>(null);
    const [replaceErrorCode, setReplaceErrorCode] = useState<string | null>(null);

    const replaceQuestion = useCallback(
        async (
            questionId: string | number,
            body: ReplaceQuestionRequestBody,
            orgId?: number
        ): Promise<ReplaceQuestionResult | null> => {
            setIsReplacing(true);
            setReplaceError(null);
            setReplaceErrorCode(null);
            try {
                const response = await api.put<ReplaceQuestionApiResponse>(
                    `${process.env.NEXT_PUBLIC_EVAL_URL}/questions/${questionId}/replace`,
                    body,
                    // orgId is a query param (required for super admin, ignored otherwise)
                    orgId !== undefined ? { params: { orgId } } : undefined
                );
                const result = { data: response.data, status: response.status };
                setReplacedResult(result);
                return result;
            } catch (err) {
                // Extract the server's human-readable message and error code when available
                if (axios.isAxiosError(err)) {
                    const body = err.response?.data as { message?: string; code?: string } | undefined;
                    setReplaceError(body?.message || err.message || "Failed to replace question");
                    setReplaceErrorCode(body?.code ?? null);
                } else {
                    setReplaceError(
                        err instanceof Error ? err.message : "Failed to replace question"
                    );
                }
                return null;
            } finally {
                setIsReplacing(false);
            }
        },
        []
    );

    return { replaceQuestion, isReplacing, replaceError, replaceErrorCode, replacedResult };
}
