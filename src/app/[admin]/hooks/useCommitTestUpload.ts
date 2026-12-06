import { useCallback, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import {
    CommitTestUploadResult,
    TestUploadCommitResult,
    UseCommitTestUploadReturn,
} from './hookType'

/**
 * Publishes a test upload session: every saved test case goes live together as
 * a new version. Send the same `baseVersion` the session was opened with.
 * The caller shows the result, so this hook does not show toasts.
 */
export const useCommitTestUpload = (
    questionId: number
): UseCommitTestUploadReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [committing, setCommitting] = useState(false)

    const commitTestUpload = useCallback(
        async (
            uploadId: string,
            baseVersion: number | null
        ): Promise<CommitTestUploadResult> => {
            try {
                setCommitting(true)
                const response = await api.post(
                    `codingPlatform/${orgId}/questions/${questionId}/test-uploads/${uploadId}/commit`,
                    { baseVersion }
                )
                return { result: response.data?.data as TestUploadCommitResult }
            } catch (err) {
                return { error: getTestUploadApiError(err) }
            } finally {
                setCommitting(false)
            }
        },
        [orgId, questionId]
    )

    return { commitTestUpload, committing }
}
