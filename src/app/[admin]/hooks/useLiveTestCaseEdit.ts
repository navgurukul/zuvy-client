import { useCallback, useMemo, useRef, useState } from 'react'
import {
    TEST_FILE_KINDS,
    TEST_UPLOAD_ERROR_CODES,
    TEST_UPLOAD_START_FROM,
} from '@/utils/adminConstants'
import {
    buildInputFileText,
    getLiveValueError,
    getTestCaseSizeError,
    getTestCaseValueErrors,
    getUploadErrorFieldIndex,
    isLiveTestsOutOfDate,
    splitInputFileText,
    toTestFileValue,
    withFieldError,
} from '@/utils/codingQuestion'
import { useOpenTestUpload } from './useOpenTestUpload'
import { useTestCaseSizes } from './useTestCaseSizes'
import { useTestUploadFiles } from './useTestUploadFiles'
import { useCommitTestUpload } from './useCommitTestUpload'
import { useAbandonTestUpload } from './useAbandonTestUpload'
import {
    ActiveTestSet,
    ReadTestFileResult,
    TestUploadApiError,
    TestUploadCommitResult,
    UseLiveTestCaseEditReturn,
} from './hookType'

interface UseLiveTestCaseEditOptions {
    questionId: number
    /** The live test set the admin is looking at. */
    activeSet: ActiveTestSet | null
    readActiveFile: (fileName: string) => Promise<ReadTestFileResult>
    /** Called once the edited test case is live, with the new version. */
    onPublished: (result: TestUploadCommitResult, testName: string) => void
    /**
     * Called when the edit was refused because the live test cases or the open
     * session changed meanwhile. The caller reloads them and tells the admin.
     */
    onOutOfDate: (error: TestUploadApiError, testName: string) => void
    /** Called when a session we opened could not be discarded, so the caller reloads it. */
    onSessionLeftOpen: () => void
}

/**
 * Edits one live test case from the edit dialog.
 *
 * How it works:
 * 1. "Edit" loads the full text of the test case's two live files
 *    (`03.in` and `03.out`) and fills in the fields.
 * 2. "Save and publish" opens a session that starts as a copy of the live test
 *    cases (`startFrom: "active"`), with the same inputs, output and count.
 * 3. Only the files that changed are uploaded, under the same names, so the
 *    test case keeps its number and every other test case stays the same.
 * 4. The session is committed, which makes the change live as a new version.
 *
 * If any step fails after the session was opened, the session is discarded,
 * so nothing changes and the question is not left blocked. The typed values
 * stay on screen so the admin can fix them and try again.
 */
export const useLiveTestCaseEdit = ({
    questionId,
    activeSet,
    readActiveFile,
    onPublished,
    onOutOfDate,
    onSessionLeftOpen,
}: UseLiveTestCaseEditOptions): UseLiveTestCaseEditReturn => {
    const { openTestUpload } = useOpenTestUpload()
    const { uploadTestFile } = useTestUploadFiles(questionId)
    const { commitTestUpload } = useCommitTestUpload(questionId)
    const { abandonTestUpload } = useAbandonTestUpload(questionId)

    const [editingTest, setEditingTest] = useState<string | null>(null)
    const [values, setValues] = useState<string[]>([])
    const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({})
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)

    // The live text of the two files, so only the files that changed are uploaded.
    const liveTextRef = useRef<Record<'in' | 'out', string> | null>(null)
    // Goes up each time an edit starts or ends, so a late answer for an
    // edit the admin already left is ignored.
    const editRunRef = useRef(0)

    const inputs = useMemo(
        () => activeSet?.signature.inputs ?? [],
        [activeSet]
    )
    const outputType = activeSet?.signature.output ?? ''
    // One type per field: the inputs in order, then the expected output.
    const fieldTypes = useMemo(
        () => [...inputs.map((input) => input.type), outputType],
        [inputs, outputType]
    )

    // Sizes for the meters and the limit check: the edited test case as typed,
    // plus every other live test case.
    const otherBytes = useMemo(() => {
        if (!activeSet) return 0
        const test = activeSet.tests.find((item) => item.name === editingTest)
        return activeSet.totalBytes - (test ? test.in.bytes + test.out.bytes : 0)
    }, [activeSet, editingTest])
    const sizes = useTestCaseSizes(values, fieldTypes, otherBytes)

    const resetEdit = useCallback(() => {
        editRunRef.current++
        liveTextRef.current = null
        setEditingTest(null)
        setValues([])
        setFieldErrors({})
        setError(null)
        setLoading(false)
    }, [])

    const startEdit = useCallback(
        async (testName: string) => {
            const run = ++editRunRef.current
            liveTextRef.current = null
            setEditingTest(testName)
            setValues([])
            setFieldErrors({})
            setError(null)
            setLoading(true)

            const [inputFile, outputFile] = await Promise.all([
                readActiveFile(`${testName}.${TEST_FILE_KINDS.INPUT}`),
                readActiveFile(`${testName}.${TEST_FILE_KINDS.OUTPUT}`),
            ])
            if (run !== editRunRef.current) return
            setLoading(false)

            if (inputFile.text === undefined || outputFile.text === undefined) {
                const loadError = inputFile.error ?? outputFile.error
                setError(
                    `Could not load test case ${testName}: ${loadError?.message ?? 'please try again.'}`
                )
                return
            }
            liveTextRef.current = { in: inputFile.text, out: outputFile.text }
            // An `.in` file has exactly one line per input.
            setValues([...splitInputFileText(inputFile.text), outputFile.text])
        },
        [readActiveFile]
    )

    const updateValue = useCallback((fieldIndex: number, value: string) => {
        setValues((previous) => {
            const next = [...previous]
            next[fieldIndex] = value
            return next
        })
        // Typing in a field clears its error message (it is checked again shortly after).
        setFieldErrors((previous) => withFieldError(previous, fieldIndex, null))
    }, [])

    const checkValue = useCallback(
        (fieldIndex: number, value: string) => {
            const fieldError = getLiveValueError(fieldTypes, fieldIndex, value)
            setFieldErrors((previous) => withFieldError(previous, fieldIndex, fieldError))
        },
        [fieldTypes]
    )

    /** Discards a session we opened for this edit. If that fails, the caller shows the open session. */
    const discardSession = useCallback(
        async (uploadId: string) => {
            const abandonError = await abandonTestUpload(uploadId)
            if (abandonError) onSessionLeftOpen()
        },
        [abandonTestUpload, onSessionLeftOpen]
    )

    /** Shows why the edit failed. An out-of-date edit is closed, because the list is reloaded. */
    const showSaveError = useCallback(
        (saveError: TestUploadApiError, testName: string) => {
            if (isLiveTestsOutOfDate(saveError)) {
                resetEdit()
                onOutOfDate(saveError, testName)
                return
            }
            setError(
                `Could not save test case ${testName}: ${saveError.message} Nothing was changed. Your values are still here.`
            )
        },
        [onOutOfDate, resetEdit]
    )

    const saveEdit = useCallback(async () => {
        const liveText = liveTextRef.current
        if (!editingTest || !activeSet || !liveText || saving || loading) return
        const testName = editingTest

        // Every value must be filled in and match its type, and the test case
        // must fit the size limits. Nothing is sent until it does.
        const invalid = getTestCaseValueErrors(fieldTypes, values)
        if (Object.keys(invalid).length > 0) {
            setFieldErrors(invalid)
            setError('Fix the highlighted values before saving.')
            return
        }
        const sizeError = getTestCaseSizeError(sizes)
        if (sizeError) {
            setFieldErrors({})
            setError(sizeError)
            return
        }

        // Upload only the files whose text changed.
        const files = [
            {
                kind: TEST_FILE_KINDS.INPUT,
                text: buildInputFileText(values.slice(0, inputs.length), fieldTypes),
            },
            {
                kind: TEST_FILE_KINDS.OUTPUT,
                text: toTestFileValue(outputType, values[inputs.length] ?? ''),
            },
        ].filter((file) => file.text !== liveText[file.kind])
        if (files.length === 0) {
            setFieldErrors({})
            setError('Nothing has changed in this test case.')
            return
        }

        setFieldErrors({})
        setError(null)
        setSaving(true)
        try {
            // 1. A session that starts as a copy of the live test cases.
            const opened = await openTestUpload(questionId, {
                inputs: inputs.map(({ name, type }) => ({ name, type })),
                output: outputType,
                testCount: activeSet.testCount,
                baseVersion: activeSet.version,
                startFrom: TEST_UPLOAD_START_FROM.ACTIVE,
            })
            if (opened.status === 'in-progress') {
                // Someone opened a session meanwhile; it is not ours to discard.
                showSaveError(
                    {
                        message: 'A test session is open for this question.',
                        errorCode: TEST_UPLOAD_ERROR_CODES.UPLOAD_IN_PROGRESS,
                    },
                    testName
                )
                return
            }
            if (opened.status === 'failed') {
                showSaveError(opened.error, testName)
                return
            }
            const { uploadId } = opened.session

            // 2. Replace the changed files under the same names (e.g. 03.in).
            for (const file of files) {
                const uploadError = await uploadTestFile(
                    uploadId,
                    `${testName}.${file.kind}`,
                    file.text
                )
                if (uploadError) {
                    await discardSession(uploadId)
                    const fieldIndex = getUploadErrorFieldIndex(
                        uploadError,
                        file.kind,
                        inputs
                    )
                    if (fieldIndex >= 0) {
                        setFieldErrors({ [fieldIndex]: uploadError.message })
                    }
                    showSaveError(uploadError, testName)
                    return
                }
            }

            // 3. Publish: the change goes live as a new version.
            const committed = await commitTestUpload(uploadId, activeSet.version)
            if (committed.error) {
                await discardSession(uploadId)
                showSaveError(committed.error, testName)
                return
            }
            resetEdit()
            onPublished(committed.result, testName)
        } finally {
            setSaving(false)
        }
    }, [
        activeSet,
        commitTestUpload,
        discardSession,
        editingTest,
        fieldTypes,
        inputs,
        loading,
        onPublished,
        openTestUpload,
        outputType,
        questionId,
        resetEdit,
        saving,
        showSaveError,
        sizes,
        uploadTestFile,
        values,
    ])

    return {
        editingTest,
        values,
        sizes,
        fieldErrors,
        error,
        loading,
        saving,
        startEdit,
        cancelEdit: resetEdit,
        updateValue,
        checkValue,
        saveEdit,
    }
}
