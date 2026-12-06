import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/components/ui/use-toast'
import {
    TEST_FILE_KINDS,
    TEST_UPLOAD_ERROR_CODES,
} from '@/utils/adminConstants'
import {
    areSameTestValues,
    buildInputFileText,
    countSavedTestCases,
    getFirstUnsavedTestNumber,
    getTestCaseName,
    getTestFileName,
    isTestCaseSaved,
    isTestValueEmpty,
    splitInputFileText,
    toTestFileValue,
} from '@/utils/codingQuestion'
import { useTestUploadFiles } from './useTestUploadFiles'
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
 */
export const useTestCaseEntry = ({
    questionId,
    session,
    refetchSession,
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
    const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({})
    const [saveError, setSaveError] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const [loadingTest, setLoadingTest] = useState(false)
    // The text of each file last uploaded from this tab. On a retry, a file that
    // is already saved with the same text is not sent again.
    const uploadedTextRef = useRef<Record<string, string>>({})

    // A new session (first load, or replaced from another tab): start again at
    // the first test case that is not saved yet.
    useEffect(() => {
        setDrafts({})
        setSavedValues({})
        setFieldErrors({})
        setSaveError(null)
        uploadedTextRef.current = {}
        setCurrentTest(
            session
                ? getFirstUnsavedTestNumber(session.files, session.testCount)
                : null
        )
        // Only a different session should reset the page, not every refresh of it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uploadId])

    const emptyValues = useCallback(
        () => Array<string>(fieldTypes.length).fill(''),
        [fieldTypes.length]
    )

    const valuesOf = useCallback(
        (testNumber: number) =>
            drafts[testNumber] ?? savedValues[testNumber] ?? emptyValues(),
        [drafts, savedValues, emptyValues]
    )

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

    /** Shows the message for a session that ended, and reloads it from the server. */
    const handleSessionEnded = useCallback(
        (error: TestUploadApiError) => {
            toast.error({
                title: 'This test session has ended',
                description: error.message,
            })
            refetchSession()
        },
        [refetchSession]
    )

    const openTest = useCallback(
        async (testNumber: number) => {
            if (saving || loadingTest || !uploadId || !canOpen(testNumber)) return
            setFieldErrors({})
            setSaveError(null)

            // Values are already on this page, or there is nothing saved to load.
            if (drafts[testNumber] || !isTestCaseSaved(files, testNumber)) {
                setCurrentTest(testNumber)
                return
            }

            // Load the saved files so the admin can check or correct them.
            setLoadingTest(true)
            const inName = getTestFileName(testNumber, TEST_FILE_KINDS.INPUT)
            const outName = getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT)
            const [inFile, outFile] = await Promise.all([
                readTestFile(uploadId, inName),
                readTestFile(uploadId, outName),
            ])
            setLoadingTest(false)

            const error = inFile.error ?? outFile.error
            if (error) {
                if (error.errorCode && SESSION_ENDED_CODES.includes(error.errorCode)) {
                    handleSessionEnded(error)
                    return
                }
                setSaveError(
                    `Could not load test case ${getTestCaseName(testNumber)}: ${error.message}`
                )
                return
            }

            const inputValues = splitInputFileText(inFile.text ?? '')
            const values = [
                ...Array.from(
                    { length: inputCount },
                    (_, index) => inputValues[index] ?? ''
                ),
                outFile.text ?? '',
            ]
            uploadedTextRef.current[inName] = inFile.text ?? ''
            uploadedTextRef.current[outName] = outFile.text ?? ''
            setSavedValues((previous) => ({ ...previous, [testNumber]: values }))
            setDrafts((previous) => ({ ...previous, [testNumber]: values }))
            setCurrentTest(testNumber)
        },
        [
            saving,
            loadingTest,
            uploadId,
            canOpen,
            drafts,
            files,
            readTestFile,
            inputCount,
            handleSessionEnded,
        ]
    )

    const updateValue = useCallback(
        (fieldIndex: number, value: string) => {
            if (currentTest === null) return
            setDrafts((previous) => {
                const values = [
                    ...(previous[currentTest] ??
                        savedValues[currentTest] ??
                        emptyValues()),
                ]
                values[fieldIndex] = value
                return { ...previous, [currentTest]: values }
            })
            // Typing in a field clears its error message.
            setFieldErrors((previous) => {
                if (!(fieldIndex in previous)) return previous
                const remaining = { ...previous }
                delete remaining[fieldIndex]
                return remaining
            })
        },
        [currentTest, savedValues, emptyValues]
    )

    /** Turns a failed upload into a message under the right field, when the server says which one. */
    const showUploadError = useCallback(
        (error: TestUploadApiError, kind: 'in' | 'out', testNumber: number) => {
            // For an `.in` file the server names the input (details.parameter); an `.out` error is always the output.
            const fieldIndex =
                kind === TEST_FILE_KINDS.OUTPUT
                    ? fieldTypes.length - 1
                    : (session?.signature.inputs.findIndex(
                          (input) => input.name === error.details?.parameter
                      ) ?? -1)
            if (fieldIndex >= 0) {
                setFieldErrors({ [fieldIndex]: error.message })
            }
            setSaveError(
                `Could not save test case ${getTestCaseName(testNumber)}: ${error.message} Your values are still here. Fix them and try again.`
            )
        },
        [fieldTypes.length, session]
    )

    const saveCurrentTest = useCallback(async () => {
        if (currentTest === null || !uploadId || saving) return
        const testNumber = currentTest
        const values = valuesOf(testNumber)

        // Every input and the expected output need a value.
        const missing: Record<number, string> = {}
        values.forEach((value, index) => {
            if (isTestValueEmpty(fieldTypes[index], value)) {
                missing[index] = 'Enter a value.'
            }
        })
        if (Object.keys(missing).length > 0) {
            setFieldErrors(missing)
            setSaveError('Fill in every value before saving.')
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
                    handleSessionEnded(error)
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
        setCurrentTest(nextTest)
    }, [
        currentTest,
        uploadId,
        saving,
        valuesOf,
        fieldTypes,
        inputCount,
        files,
        uploadTestFile,
        handleSessionEnded,
        showUploadError,
        refetchSession,
        isChanged,
    ])

    const currentValues = currentTest === null ? [] : valuesOf(currentTest)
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
        currentValues,
        fieldTypes,
        fieldErrors,
        saveError,
        savedCount: countSavedTestCases(files, testCount),
        saving,
        loadingTest,
        hasUnsavedChanges,
        getStatus,
        canOpen,
        openTest,
        updateValue,
        saveCurrentTest,
    }
}
