import { useCallback } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { getTestUploadApiError } from '@/utils/codingQuestion'
import { gzipBytes, sha256Hex } from '@/utils/common'
import { TEST_UPLOAD_GZIP_MIN_BYTES } from '@/utils/adminConstants'
import { ReadTestFileResult, UseTestUploadFilesReturn } from './hookType'

/**
 * Saves and reads the files of a test upload session. Each test case has two
 * files (`01.in` and `01.out`), and each file is sent in its own request.
 * Saving a file with the same name again replaces it, so a retry never creates
 * a duplicate. Files stay in the session until it is committed.
 *
 * How a file is sent (what the server accepts):
 * - The raw UTF-8 bytes of the file, with Content-Type application/octet-stream.
 * - Files of TEST_UPLOAD_GZIP_MIN_BYTES or more are gzipped first and sent with
 *   `Content-Encoding: gzip`. The server unzips them before checking them, so
 *   large test cases upload much less data.
 * - `X-Content-SHA256` is the checksum of the file before gzip. The server
 *   compares it with what it received, so a damaged upload is refused instead
 *   of saved. It is left out if the browser cannot work it out.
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
                const bytes = new TextEncoder().encode(text)
                const [checksum, gzipped] = await Promise.all([
                    sha256Hex(bytes),
                    bytes.length >= TEST_UPLOAD_GZIP_MIN_BYTES
                        ? gzipBytes(bytes)
                        : Promise.resolve(null),
                ])
                // Use the gzipped bytes only when they are actually smaller.
                const useGzip = gzipped !== null && gzipped.length < bytes.length

                const headers: Record<string, string> = {
                    'Content-Type': 'application/octet-stream',
                }
                if (useGzip) headers['Content-Encoding'] = 'gzip'
                if (checksum) headers['X-Content-SHA256'] = checksum

                await api.put(fileUrl(uploadId, fileName), useGzip ? gzipped : bytes, {
                    headers,
                })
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
