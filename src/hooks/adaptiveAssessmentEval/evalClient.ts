import axios from "axios";
import { EvalApiError } from "./types";

type QueryValue = string | number | boolean | null | undefined;

/** Every eval API call uses NEXT_PUBLIC_EVAL_URL as its base URL. */
export function getEvalBaseUrl(): string {
    const baseUrl = process.env.NEXT_PUBLIC_EVAL_URL?.trim();
    if (!baseUrl) {
        console.error("NEXT_PUBLIC_EVAL_URL is not set, so eval API calls will fail.");
        return "";
    }
    return baseUrl.replace(/\/$/, "");
}

/**
 * Builds a full eval-server URL. Empty query values are left out, so `{ orgId: undefined }`
 * adds nothing. Staff calls only need orgId for a super admin, whose token has no organisation.
 */
export function buildEvalUrl(path: string, query: Record<string, QueryValue> = {}): string {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
            params.set(key, String(value));
        }
    });
    const queryString = params.toString();
    return `${getEvalBaseUrl()}${path}${queryString ? `?${queryString}` : ""}`;
}

/** Turns any thrown value into the server's error shape: { statusCode, code, message, details }. */
export function toEvalApiError(err: unknown, fallbackMessage: string): EvalApiError {
    if (axios.isAxiosError(err)) {
        const body = err.response?.data as Partial<EvalApiError> | undefined;
        return {
            statusCode: body?.statusCode ?? err.response?.status ?? null,
            code: body?.code ?? null,
            message: body?.message || err.message || fallbackMessage,
            details: body?.details ?? null,
        };
    }
    return {
        statusCode: null,
        code: null,
        message: err instanceof Error ? err.message : fallbackMessage,
        details: null,
    };
}
