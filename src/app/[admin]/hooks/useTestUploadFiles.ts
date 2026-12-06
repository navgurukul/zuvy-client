import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import { ReadTestFileResult, UseTestUploadFilesReturn } from './hookType'

/**
 * Saves and reads the files of a test upload session. Each test case has two
 * files (`01.in` and `01.out`), and each file is sent in its own request.
 * Saving a file with the same name again replaces it, so a retry never creates
 * a duplicate. Files stay in the session until it is committed.
 */
export const useTestUploadFiles = (
    questionId: number
): UseTestUploadFilesReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)

    const fileUrl = useCallback(
        (uploadId: string, fileName: string) =>
            `codingPlatform/${orgId}/questions/${questionId}/test-uploads/${uploadId}/files/${fileName}`,
        [orgId, questionId]
    )

    const uploadTestFile = useCallback(
        async (uploadId: string, fileName: string, text: string) => {
            try {
                // The server expects the raw UTF-8 bytes of the file, not JSON or FormData.
                await api.put(
                    fileUrl(uploadId, fileName),
                    new TextEncoder().encode(text),
                    { headers: { 'Content-Type': 'application/octet-stream' } }
                )
                return null
            } catch (err) {
                return getTestUploadApiError(err)
            }
        },
        [fileUrl]
    )

    const readTestFile = useCallback(
        async (uploadId: string, fileName: string): Promise<ReadTestFileResult> => {
            try {
                const response = await api.get(fileUrl(uploadId, fileName))
                return { text: String(response.data?.data?.text ?? '') }
            } catch (err) {
                return { error: getTestUploadApiError(err) }
            }
        },
        [fileUrl]
    )

    return { uploadTestFile, readTestFile }
}
