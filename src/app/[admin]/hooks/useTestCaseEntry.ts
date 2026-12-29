import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
    TEST_FILE_KINDS,
    TEST_UPLOAD_ERROR_CODES,
} from '@/utils/adminConstants'
import {
    areSameTestValues,
    buildInputFileText,
    countSavedTestCases,
    getFirstUnsavedTestNumber,
    getLiveValueError,
    getOtherTestFilesBytes,
    getTestCaseName,
    getTestCaseSizeError,
    getTestCaseValueErrors,
    getTestFileName,
    getUploadErrorFieldIndex,
    isTestCaseSaved,
    splitInputFileText,
    toTestFileValue,
    withFieldError,
} from '@/utils/codingQuestion'
import { useTestUploadFiles } from './useTestUploadFiles'
import { useTestCaseSizes } from './useTestCaseSizes'
import {
    TestCaseStatus,
    TestUploadApiError,
    TestUploadSession,
    UseTestCaseEntryReturn,
} from './hookType'

/** Errors that mean the session no longer accepts files (expired, committed, replaced or abandoned). */
const SESSION_ENDED_CODES: ReadonlyArray<string> = [
    TEST_UPLOAD_ERROR_CODES.UPLOAD_CLOSED,
    TEST_UPLOAD_ERROR_CODES.UPLOAD_NOT_FOUND,
]

interface UseTestCaseEntryOptions {
    questionId: number
    session: TestUploadSession | null
    refetchSession: (options?: {
        silent?: boolean
    }) => Promise<TestUploadSession | null>
    /** When true (the session expired), nothing can be saved. */
    isExpired: boolean
    /** Called when the server says the session no longer accepts files. */
    onSessionEnded: (error: TestUploadApiError) => void
    /**
     * Optional starting values for a test case with nothing saved yet. Used
     * when a session replaces the live test cases: values whose type did not
     * change are filled in from the live test case (see useReplacementPrefill).
     */
    getPrefill?: (testNumber: number) => Promise<string[] | null>
}

/**
 * Runs the "one test case at a time" page.
 *
 * How it works:
 * - The admin edits one test case at a time. "Save" uploads its `.in` file and
 *   then its `.out` file to the open session, then moves to the next test case
 *   that still needs saving.
 * - Values typed on this page are kept per test case (`drafts`), so moving back
 *   and forth never loses them. Opening a saved test case loads its files.
 * - A saved test case that is edited again becomes 'changed' and must be saved
 *   again before the admin can move past it.
 * - Saved files stay in the session (not live) until the session is committed.
 * - On load (or after a refresh, or reopening the tab) it starts at the first
 *   test case missing a file, and fills in any file of it that is already saved.
 */
export const useTestCaseEntry = ({
    questionId,
    session,
    refetchSession,
    isExpired,
    onSessionEnded,
    getPrefill,
}: UseTestCaseEntryOptions): UseTestCaseEntryReturn => {
    const { uploadTestFile, readTestFile } = useTestUploadFiles(questionId)

    const uploadId = session?.uploadId ?? null
    const files = useMemo(() => session?.files ?? {}, [session])
    const testCount = session?.testCount ?? 0
    const inputCount = session?.signature.inputs.length ?? 0
    // One field per input, then the expected output.
    const fieldTypes = useMemo(
        () =>
            session
                ? [
                      ...session.signature.inputs.map((input) => input.type),
                      session.signature.output,
                  ]
                : [],
        [session]
    )

    const [currentTest, setCurrentTest] = useState<number | null>(null)
    // Values typed on this page, by test number.
    const [drafts, setDrafts] = useState<Record<number, string[]>>({})
    // Values known to be saved in the session, by test number.
    const [savedValues, setSavedValues] = useState<Record<number, string[]>>({})
    // Starting values filled in for the admin (see `getPrefill`), by test number.
    // Kept apart from `drafts`, so they don't count as typed and unsaved.
    const [prefills, setPrefills] = useState<Record<number, string[]>>({})
    const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({})
    const [saveError, setSaveError] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const [loadingTest, setLoadingTest] = useState(false)
    // The text of each file last uploaded from this tab. On a retry, a file that
    // is already saved with the same text is not sent again.
    const uploadedTextRef = useRef<Record<string, string>>({})
    // Values kept from the previous session (see keepValuesForNextSession).
    const carryOverRef = useRef<Record<number, string[]> | null>(null)

    const emptyValues = useCallback(
        () => Array<string>(fieldTypes.length).fill(''),
        [fieldTypes.length]
    )

    const valuesOf = useCallback(
        (testNumber: number) =>
            drafts[testNumber] ??
            savedValues[testNumber] ??
            prefills[testNumber] ??
            emptyValues(),
        [drafts, savedValues, prefills, emptyValues]
    )

    const currentValues = useMemo(
        () => (currentTest === null ? [] : valuesOf(currentTest)),
        [currentTest, valuesOf]
    )
    // Sizes for the meters and the limit check: this test case as typed, plus
    // every other test case saved in the session.
    const otherBytes = useMemo(
        () => getOtherTestFilesBytes(files, currentTest),
        [files, currentTest]
    )
    const sizes = useTestCaseSizes(currentValues, fieldTypes, otherBytes)

    const isChanged = useCallback(
        (testNumber: number) => {
            const draft = drafts[testNumber]
            const saved = savedValues[testNumber]
            return Boolean(draft && saved && !areSameTestValues(draft, saved))
        },
        [drafts, savedValues]
    )

    const getStatus = useCallback(
        (testNumber: number): TestCaseStatus => {
            if (!isTestCaseSaved(files, testNumber)) return 'unsaved'
            return isChanged(testNumber) ? 'changed' : 'saved'
        },
        [files, isChanged]
    )

    const canOpen = useCallback(
        (testNumber: number) => {
            if (currentTest !== null && testNumber <= currentTest) return true
            for (let earlier = 1; earlier < testNumber; earlier++) {
                if (getStatus(earlier) !== 'saved') return false
            }
            return true
        },
        [currentTest, getStatus]
    )

    /**
     * Shows a test case, loading whatever files of it are saved in the session.
     * A test case with only one of its two files saved (for example if the tab
     * closed between the two uploads) is filled in with that file's values.
     */
    const loadTest = useCallback(
        async (
            testNumber: number,
            sessionUploadId: string,
            sessionFiles: Record<string, unknown>
        ) => {
            const inName = getTestFileName(testNumber, TEST_FILE_KINDS.INPUT)
            const outName = getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT)
            const hasIn = Boolean(sessionFiles[inName])
            const hasOut = Boolean(sessionFiles[outName])
            if (!hasIn && !hasOut) {
                // Nothing saved yet: start from the prefilled values, if any.
                if (getPrefill) {
                    setLoadingTest(true)
                    const prefill = await getPrefill(testNumber)
                    setLoadingTest(false)
                    if (prefill) {
                        setPrefills((previous) => ({ ...previous, [testNumber]: prefill }))
                    }
                }
                setCurrentTest(testNumber)
                return
            }

            setLoadingTest(true)
            const [inFile, outFile] = await Promise.all([
                hasIn ? readTestFile(sessionUploadId, inName) : null,
                hasOut ? readTestFile(sessionUploadId, outName) : null,
            ])
            setLoadingTest(false)

            const error = inFile?.error ?? outFile?.error
            if (error) {
                if (error.errorCode && SESSION_ENDED_CODES.includes(error.errorCode)) {
                    onSessionEnded(error)
                    return
                }
                setSaveError(
                    `Could not load test case ${getTestCaseName(testNumber)}: ${error.message}`
                )
                return
            }

            const inputValues = inFile?.text
                ? splitInputFileText(inFile.text)
                : []
            const values = [
                ...Array.from(
                    { length: inputCount },
                    (_, index) => inputValues[index] ?? ''
                ),
                outFile?.text ?? '',
            ]
            if (inFile?.text !== undefined) uploadedTextRef.current[inName] = inFile.text
            if (outFile?.text !== undefined) uploadedTextRef.current[outName] = outFile.text
            // Only a complete test case counts as saved; a half-saved one stays 'unsaved'.
            if (hasIn && hasOut) {
                setSavedValues((previous) => ({ ...previous, [testNumber]: values }))
            }
            setDrafts((previous) => ({ ...previous, [testNumber]: values }))
            setCurrentTest(testNumber)
        },
        [readTestFile, inputCount, onSessionEnded, getPrefill]
    )

    // A new session (first load, replaced from another tab, or started again
    // after expiry): start at the first test case that is not saved yet.
    useEffect(() => {
        // The session ended: keep the values in memory, so they can be carried
        // into a new session if the admin starts one (keepValuesForNextSession).
        if (!session) {
            setCurrentTest(null)
            return
        }

        setSavedValues({})
        setPrefills({})
        setFieldErrors({})
        setSaveError(null)
        uploadedTextRef.current = {}
        // Values kept from the previous session become unsaved drafts in this one.
        setDrafts(carryOverRef.current ?? {})
        const keptValues = carryOverRef.current
        carryOverRef.current = null

        const firstUnsaved = getFirstUnsavedTestNumber(
            session.files,
            session.testCount
        )
        if (firstUnsaved === null) {
            setCurrentTest(null)
        } else if (keptValues?.[firstUnsaved]) {
            setCurrentTest(firstUnsaved)
        } else {
            loadTest(firstUnsaved, session.uploadId, session.files)
        }
        // Only a different session should reset the page, not every refresh of it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uploadId])

    const openTest = useCallback(
        async (testNumber: number) => {
            if (saving || loadingTest || !uploadId || !canOpen(testNumber)) return
            setFieldErrors({})
            setSaveError(null)

            // Values are already on this page: just show them.
            if (drafts[testNumber] || prefills[testNumber]) {
                setCurrentTest(testNumber)
                return
            }
            await loadTest(testNumber, uploadId, files)
        },
        [saving, loadingTest, uploadId, canOpen, drafts, prefills, files, loadTest]
    )

    const keepValuesForNextSession = useCallback(async () => {
        const kept: Record<number, string[]> = { ...savedValues, ...drafts }
        // Saved test cases never opened on this page are read from the old
        // session. The server still serves its files for a while after it
        // expires; any that can no longer be read are skipped.
        if (uploadId) {
            for (let testNumber = 1; testNumber <= testCount; testNumber++) {
                if (kept[testNumber] || !isTestCaseSaved(files, testNumber)) continue
                const [inFile, outFile] = await Promise.all([
                    readTestFile(uploadId, getTestFileName(testNumber, TEST_FILE_KINDS.INPUT)),
                    readTestFile(uploadId, getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT)),
                ])
                if (inFile.text === undefined || outFile.text === undefined) continue
                const inputValues = splitInputFileText(inFile.text)
                kept[testNumber] = [
                    ...Array.from(
                        { length: inputCount },
                        (_, index) => inputValues[index] ?? ''
                    ),
                    outFile.text,
                ]
            }
        }
        carryOverRef.current = kept
    }, [savedValues, drafts, uploadId, testCount, files, readTestFile, inputCount])

    const updateValue = useCallback(
        (fieldIndex: number, value: string) => {
            if (currentTest === null) return
            setDrafts((previous) => {
                const values = [
                    ...(previous[currentTest] ??
                        savedValues[currentTest] ??
                        prefills[currentTest] ??
                        emptyValues()),
                ]
                values[fieldIndex] = value
                return { ...previous, [currentTest]: values }
            })
            // Typing in a field clears its error message (it is checked again shortly after).
            setFieldErrors((previous) => withFieldError(previous, fieldIndex, null))
        },
        [currentTest, savedValues, prefills, emptyValues]
    )

    const checkValue = useCallback(
        (fieldIndex: number, value: string) => {
            const error = getLiveValueError(fieldTypes, fieldIndex, value)
            setFieldErrors((previous) => withFieldError(previous, fieldIndex, error))
        },
        [fieldTypes]
    )

    /** Turns a failed upload into a message under the right field, when the server says which one. */
    const showUploadError = useCallback(
        (error: TestUploadApiError, kind: 'in' | 'out', testNumber: number) => {
            const fieldIndex = session
                ? getUploadErrorFieldIndex(error, kind, session.signature.inputs)
                : -1
            if (fieldIndex >= 0) {
                setFieldErrors({ [fieldIndex]: error.message })
            }
            setSaveError(
                `Could not save test case ${getTestCaseName(testNumber)}: ${error.message} Your values are still here. Fix them and try again.`
            )
        },
        [session]
    )

    const saveCurrentTest = useCallback(async () => {
        if (currentTest === null || !uploadId || saving || isExpired) return
        const testNumber = currentTest
        const values = valuesOf(testNumber)

        // Every value must be filled in and match its type, and the test case
        // must fit the size limits. Nothing is uploaded until it does.
        const invalid = getTestCaseValueErrors(fieldTypes, values)
        if (Object.keys(invalid).length > 0) {
            setFieldErrors(invalid)
            setSaveError('Fix the highlighted values before saving.')
            return
        }
        const sizeError = getTestCaseSizeError(sizes)
        if (sizeError) {
            setFieldErrors({})
            setSaveError(sizeError)
            return
        }

        setFieldErrors({})
        setSaveError(null)
        setSaving(true)

        // Each test case is two separate uploads: first the inputs, then the expected output.
        const uploads: Array<{ kind: 'in' | 'out'; fileName: string; text: string }> = [
            {
                kind: TEST_FILE_KINDS.INPUT,
                fileName: getTestFileName(testNumber, TEST_FILE_KINDS.INPUT),
                text: buildInputFileText(
                    values.slice(0, inputCount),
                    fieldTypes.slice(0, inputCount)
                ),
            },
            {
                kind: TEST_FILE_KINDS.OUTPUT,
                fileName: getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT),
                text: toTestFileValue(fieldTypes[inputCount], values[inputCount]),
            },
        ]

        for (const upload of uploads) {
            const alreadySaved =
                Boolean(files[upload.fileName]) &&
                uploadedTextRef.current[upload.fileName] === upload.text
            if (alreadySaved) continue

            const error = await uploadTestFile(uploadId, upload.fileName, upload.text)
            if (error) {
                setSaving(false)
                if (error.errorCode && SESSION_ENDED_CODES.includes(error.errorCode)) {
                    onSessionEnded(error)
                } else {
                    showUploadError(error, upload.kind, testNumber)
                }
                return
            }
            uploadedTextRef.current[upload.fileName] = upload.text
        }

        setSavedValues((previous) => ({ ...previous, [testNumber]: values }))
        setDrafts((previous) => ({ ...previous, [testNumber]: values }))

        // Reload the session so progress comes from the server, then move on.
        const freshSession = await refetchSession({ silent: true })
        setSaving(false)
        if (!freshSession) return

        let nextTest: number | null = null
        for (let candidate = 1; candidate <= freshSession.testCount; candidate++) {
            if (candidate === testNumber) continue
            if (!isTestCaseSaved(freshSession.files, candidate) || isChanged(candidate)) {
                nextTest = candidate
                break
            }
        }
        if (nextTest !== null && !drafts[nextTest] && !prefills[nextTest]) {
            // It may have one file saved already (or prefilled values); load it.
            await loadTest(nextTest, uploadId, freshSession.files)
        } else {
            setCurrentTest(nextTest)
        }
    }, [
        currentTest,
        uploadId,
        saving,
        isExpired,
        valuesOf,
        fieldTypes,
        sizes,
        inputCount,
        files,
        uploadTestFile,
        onSessionEnded,
        showUploadError,
        refetchSession,
        isChanged,
        drafts,
        prefills,
        loadTest,
    ])

    // Typed values that are not saved yet: an edited saved test case, or values
    // entered in a test case that was never saved.
    const hasUnsavedChanges = Object.entries(drafts).some(
        ([testNumber, values]) => {
            const status = getStatus(Number(testNumber))
            return (
                status === 'changed' ||
                (status === 'unsaved' && values.some((value) => value !== ''))
            )
        }
    )

    return {
        currentTest,
        sizes,
        currentValues,
        fieldTypes,
        fieldErrors,
        saveError,
        savedCount: countSavedTestCases(files, testCount),
        saving,
        loadingTest,
        hasUnsavedChanges,
        hasChangedTests: Object.keys(drafts).some((testNumber) =>
            isChanged(Number(testNumber))
        ),
        keepValuesForNextSession,
        getStatus,
        canOpen,
        openTest,
        updateValue,
        checkValue,
        saveCurrentTest,
    }
}
