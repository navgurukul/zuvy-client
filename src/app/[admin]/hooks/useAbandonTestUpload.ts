import { useCallback, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import { UseAbandonTestUploadReturn } from './hookType'

/**
 * Discards an open test upload session. Everything saved in it is deleted and
 * the live test cases stay exactly as they are. Only one session can be open
 * per question, so this also unblocks editing and deleting live test cases.
 * The caller shows the result, so this hook does not show toasts.
 */
export const useAbandonTestUpload = (
    questionId: number
): UseAbandonTestUploadReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [abandoning, setAbandoning] = useState(false)

    const abandonTestUpload = useCallback(
        async (uploadId: string) => {
            try {
                setAbandoning(true)
                await api.delete(
                    `codingPlatform/${orgId}/questions/${questionId}/test-uploads/${uploadId}`
                )
                return null
            } catch (err) {
                return getTestUploadApiError(err)
            } finally {
                setAbandoning(false)
            }
        },
        [orgId, questionId]
    )

    return { abandonTestUpload, abandoning }
}
