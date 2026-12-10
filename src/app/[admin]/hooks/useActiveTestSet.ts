import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import {
    ActiveTestSet,
    ReadTestFileResult,
    TestUploadApiError,
    UseActiveTestSetReturn,
} from './hookType'

/**
 * Loads a question's live (published) test cases: their names, sizes and short
 * previews, plus the version number that every change must send back.
 * It also reads the full text of one live file when a test case is edited.
 *
 * The list is loaded once when the hook mounts. Call `refetch` after a change
 * (an edit or a delete), because the server renumbers the test cases.
 *
 * @param enabled Pass false to skip loading until it is needed (the test-case
 *   page only needs the live test cases for a session that started from them).
 *   `loading` stays true until the first load has finished.
 */
export const useActiveTestSet = (
    questionId: number,
    enabled = true
): UseActiveTestSetReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const baseUrl = `codingPlatform/${orgId}/questions/${questionId}/test-sets/active`
    const [activeSet, setActiveSet] = useState<ActiveTestSet | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<TestUploadApiError | null>(null)

    const refetch = useCallback(
        async (options?: { silent?: boolean }) => {
            if (!orgId || !questionId) {
                setLoading(false)
                return null
            }
            try {
                if (!options?.silent) setLoading(true)
                setError(null)
                const response = await api.get(baseUrl)
                // `data` is null when the question has no uploaded test cases.
                const set: ActiveTestSet | null = response.data?.data ?? null
                setActiveSet(set)
                return set
            } catch (err) {
                setError(getTestUploadApiError(err))
                return null
            } finally {
                setLoading(false)
            }
        },
        [baseUrl, orgId, questionId]
    )

    const readActiveFile = useCallback(
        async (fileName: string): Promise<ReadTestFileResult> => {
            try {
                const response = await api.get(`${baseUrl}/files/${fileName}`)
                return { text: String(response.data?.data?.text ?? '') }
            } catch (err) {
                return { error: getTestUploadApiError(err) }
            }
        },
        [baseUrl]
    )

    // While disabled nothing is loaded, and `loading` stays true until the first load.
    useEffect(() => {
        if (enabled) refetch()
    }, [refetch, enabled])

    return { activeSet, loading, error, refetch, readActiveFile }
}
