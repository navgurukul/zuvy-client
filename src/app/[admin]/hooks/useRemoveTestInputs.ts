import { useCallback, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import {
    RemoveTestInputsResult,
    TestUploadCommitResult,
    UseRemoveTestInputsReturn,
} from './hookType'

/**
 * Removes inputs from every live test case in one request, with no session
 * and no new tab. The server drops those values from each `.in` file and
 * publishes the result as a new version. Only for removing inputs: any type
 * change needs a new session, because the values must be entered again.
 *
 * `keep` lists the inputs to keep, in their current order, each with `from` =
 * its current position (0, 1, ...). The caller shows the result, so this hook
 * does not show toasts.
 */
export const useRemoveTestInputs = (
    questionId: number
): UseRemoveTestInputsReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [removing, setRemoving] = useState(false)

    const removeTestInputs = useCallback(
        async (
            keep: Array<{ name: string; from: number }>,
            baseVersion: number
        ): Promise<RemoveTestInputsResult> => {
            try {
                setRemoving(true)
                const response = await api.post(
                    `codingPlatform/${orgId}/questions/${questionId}/test-sets/active/remove-inputs`,
                    { inputs: keep, baseVersion }
                )
                return { result: response.data?.data as TestUploadCommitResult }
            } catch (err) {
                return { error: getTestUploadApiError(err) }
            } finally {
                setRemoving(false)
            }
        },
        [orgId, questionId]
    )

    return { removeTestInputs, removing }
}
