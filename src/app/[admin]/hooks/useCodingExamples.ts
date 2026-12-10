import { useCallback, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { api } from '@/utils/axios.config'
import { toExampleErrorMessage, toInlineTestCases } from '@/utils/codingQuestion'
import {
    CodingQuestionDetails,
    InlineTestCase,
    UseCodingExamplesReturn,
} from './hookType'

/**
 * The examples students see for one coding question: short test cases shown
 * in full under the problem. Run and Submit check them too, next to the hidden
 * (uploaded) test cases.
 *
 * They are saved as the question's inline test cases with the update-question
 * request:
 * - Every save sends the whole list. Saved examples keep their id, so the
 *   server keeps (and updates) those rows. New examples have no id and are
 *   added. A saved example left out is deleted. So a save only touches what
 *   changed.
 * - Students' results are safe either way: each result stores the input and
 *   expected output it was judged with, and is kept when its example is
 *   edited or deleted.
 * - The request also needs the question details, so the details as last saved
 *   are sent with it, unchanged. Unsaved edits on the Details tab are not sent.
 * - The server accepts any number of examples (even none) once the question
 *   has published test cases, and refuses examples whose inputs or output
 *   type differ from them.
 *
 * The caller shows the result, so this hook does not show toasts.
 *
 * @param questionId The saved question (0 while there is none).
 * @param initialExamples The question's saved inline test cases, read once.
 * @param getDetails The question details as last saved, or null before the first save.
 * @param onSaved Called after every successful save (to refresh the question list).
 */
export const useCodingExamples = ({
    questionId,
    initialExamples,
    getDetails,
    onSaved,
}: {
    questionId: number
    initialExamples: unknown
    getDetails: () => CodingQuestionDetails | null
    onSaved?: () => void
}): UseCodingExamplesReturn => {
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [examples, setExamples] = useState<InlineTestCase[]>(() =>
        toInlineTestCases(initialExamples)
    )
    const [saving, setSaving] = useState(false)
    // Blocks a second save while one is running (a quick double click).
    const savingRef = useRef(false)

    // Kept in refs so the latest functions are used without re-creating saveExamples.
    const getDetailsRef = useRef(getDetails)
    getDetailsRef.current = getDetails
    const onSavedRef = useRef(onSaved)
    onSavedRef.current = onSaved

    const saveExamples = useCallback(
        async (next: InlineTestCase[]): Promise<string | null> => {
            const details = getDetailsRef.current()
            if (!orgId || !questionId || !details) {
                return 'Save the question details first.'
            }
            if (savingRef.current) return 'Another change is still being saved. Try again in a moment.'
            savingRef.current = true
            setSaving(true)
            try {
                const response = await api.put(
                    `codingPlatform/${orgId}/update-question/${questionId}`,
                    {
                        ...details,
                        content: {},
                        updatedAt: new Date().toISOString(),
                        testCases: next,
                    }
                )
                // The server returns the saved examples, new ones with their
                // ids. Keep those, so the next save keeps these rows too.
                const saved = response.data?.data?.testCases
                setExamples(Array.isArray(saved) ? toInlineTestCases(saved) : next)
                onSavedRef.current?.()
                return null
            } catch (err: any) {
                // 400: a value does not fit its type. 409: an example does not
                // use the published inputs and types. The server's message
                // names the example and the value, so show it, in our words.
                const message: string =
                    err?.response?.data?.message ||
                    err?.message ||
                    'Something went wrong. Please try again.'
                return toExampleErrorMessage(message)
            } finally {
                savingRef.current = false
                setSaving(false)
            }
        },
        [orgId, questionId]
    )

    return { examples, saving, saveExamples }
}
