import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/utils/axios.config";
import { buildEvalUrl, toEvalApiError } from "./evalClient";
import { EvalApiError, StudentModuleGrade } from "./types";


interface UseGetStudentModuleGradeEvalReturn {
    data: StudentModuleGrade | null;
    isLoading: boolean;
    error: EvalApiError | null;
    refetch: () => Promise<void>;
}

/**
 * GET /adaptive-assessment/student/modules/:moduleId/grade: the student's module grade (p28).
 */
export function useGetStudentModuleGradeEval(moduleId: number | null | undefined): UseGetStudentModuleGradeEvalReturn {
    const [data, setData] = useState<StudentModuleGrade | null>(null);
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
            const response = await api.get<StudentModuleGrade>(buildEvalUrl(`/adaptive-assessment/student/modules/${moduleId}/grade`));
            if (callId !== latestRequest.current) return;
            setData(response.data);
        } catch (err) {
            if (callId !== latestRequest.current) return;
            setError(toEvalApiError(err, "Failed to fetch your module grade"));
        } finally {
            if (callId === latestRequest.current) setIsLoading(false);
        }
    }, [moduleId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, isLoading, error, refetch: fetchData };
}
