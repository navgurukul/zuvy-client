import { useCallback, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import {
    DeleteActiveTestResult,
    TestUploadCommitResult,
    UseDeleteActiveTestReturn,
} from './hookType'

/**
 * Deletes one live test case straight away (no session needed). The server
 * publishes the rest as a new version and renumbers the test cases after the
 * deleted one, so the caller must reload the list afterwards.
 *
 * `baseVersion` is the version the admin is looking at. If the live test cases
 * changed meanwhile, the server refuses with VERSION_CONFLICT instead of
 * deleting the wrong test case. The caller shows the result, so this hook does
 * not show toasts.
 */
export const useDeleteActiveTest = (
    questionId: number
): UseDeleteActiveTestReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [deleting, setDeleting] = useState(false)

    const deleteActiveTest = useCallback(
        async (
            testName: string,
            baseVersion: number
        ): Promise<DeleteActiveTestResult> => {
            try {
                setDeleting(true)
                const response = await api.delete(
                    `codingPlatform/${orgId}/questions/${questionId}/test-sets/active/tests/${testName}`,
                    { params: { baseVersion } }
                )
                return { result: response.data?.data as TestUploadCommitResult }
            } catch (err) {
                return { error: getTestUploadApiError(err) }
            } finally {
                setDeleting(false)
            }
        },
        [orgId, questionId]
    )

    return { deleteActiveTest, deleting }
}
