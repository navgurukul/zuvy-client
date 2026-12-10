import { useCallback, useMemo } from 'react'
import { TEST_FILE_KINDS } from '@/utils/adminConstants'
import {
    getPrefillSources,
    getTestFileName,
    isReplacementSession,
    splitInputFileText,
} from '@/utils/codingQuestion'
import { useActiveTestSet } from './useActiveTestSet'
import {
    TestFieldNote,
    TestUploadSession,
    UseReplacementPrefillReturn,
} from './hookType'

/**
 * Prefills the test-case page when a session replaces the live test cases with
 * new inputs or types (started from the edit dialog's setup editor).
 *
 * How it works:
 * - The live test cases stay live until the session is published, so their
 *   files can still be read here.
 * - A field keeps its old value when an input with the same name and type
 *   existed before (or, for the output, when its type did not change). It is
 *   shown as "prefilled" and can still be edited.
 * - A new input, or one whose type changed, starts empty and is shown as "new".
 * - Test cases beyond the old count have no old values, so they start empty.
 *
 * The live test cases are only loaded for a session that started from them
 * (its `baseVersion` is not null), so a brand-new question costs no request.
 */
export const useReplacementPrefill = (
    questionId: number,
    session: TestUploadSession | null
): UseReplacementPrefillReturn => {
    const startedFromLiveTests = session !== null && session.baseVersion !== null
    const {
        activeSet,
        loading: activeSetLoading,
        readActiveFile,
    } = useActiveTestSet(questionId, startedFromLiveTests)
    // Wait for the live test cases before the first test case is shown, so it can be prefilled.
    const ready = !startedFromLiveTests || !activeSetLoading

    const isReplacement = Boolean(
        session && activeSet && isReplacementSession(session, activeSet)
    )
    const sources = useMemo(
        () =>
            isReplacement && session && activeSet
                ? getPrefillSources(session, activeSet)
                : [],
        [isReplacement, session, activeSet]
    )
    const liveTestCount = activeSet?.testCount ?? 0

    const getFieldNotes = useCallback(
        (testNumber: number): TestFieldNote[] =>
            sources.map((source) =>
                testNumber > liveTestCount
                    ? null
                    : source === null
                      ? 'new'
                      : 'prefilled'
            ),
        [sources, liveTestCount]
    )

    const getPrefill = useCallback(
        async (testNumber: number) => {
            if (!isReplacement || testNumber > liveTestCount) return null
            const [inputFile, outputFile] = await Promise.all([
                readActiveFile(getTestFileName(testNumber, TEST_FILE_KINDS.INPUT)),
                readActiveFile(getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT)),
            ])
            // If the old values cannot be read, the fields simply start empty.
            if (inputFile.text === undefined || outputFile.text === undefined) {
                return null
            }
            const oldInputs = splitInputFileText(inputFile.text)
            return sources.map((source) =>
                source === null
                    ? ''
                    : source === 'output'
                      ? outputFile.text
                      : (oldInputs[source] ?? '')
            )
        },
        [isReplacement, liveTestCount, readActiveFile, sources]
    )

    return { ready, isReplacement, getFieldNotes, getPrefill }
}
