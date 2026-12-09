'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import {
    ChevronRight,
    Download,
    ExternalLink,
    Loader2,
    Lock,
    Pencil,
    Trash2,
    Unlock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from '@/components/ui/use-toast'
import { cn } from '@/lib/utils'
import { useDeleteActiveTest } from '@/app/[admin]/hooks/useDeleteActiveTest'
import { useAbandonTestUpload } from '@/app/[admin]/hooks/useAbandonTestUpload'
import { useLiveTestCaseEdit } from '@/app/[admin]/hooks/useLiveTestCaseEdit'
import { useTestCasesChannel } from '@/app/[admin]/hooks/useTestCasesChannel'
import {
    ActiveTestCase,
    TestSignature,
    TestUploadApiError,
    TestUploadCommitResult,
} from '@/app/[admin]/hooks/hookType'
import {
    LIVE_TEST_PREVIEW_CHARS,
    MAX_TEST_CASES,
    MIN_TEST_CASES,
    RENUMBER_HIGHLIGHT_MS,
    TEST_CASE_SIZE_LIMITS,
    TEST_CASES_MESSAGE_TYPES,
    TEST_FILE_KINDS,
} from '@/utils/adminConstants'
import {
    buildFullTestCaseText,
    countSavedTestCases,
    describeRenumbering,
    formatTestUploadExpiry,
    getFullTestCaseFileName,
    getLiveTestChangeErrorMessage,
    getTestCasesPagePath,
    getTestCasesWindowName,
    isLiveTestsOutOfDate,
    isPreviewCut,
    reserveTestCasesTab,
    showTestCasesTab,
    splitInputPreview,
} from '@/utils/codingQuestion'
import { downloadTextFile, formatBytes } from '@/utils/common'
import AddMoreTestCases from './AddMoreTestCases'
import CodingExamples from './CodingExamples'
import LiveTestCaseEditor from './LiveTestCaseEditor'
import TestSetupEditor from './TestSetupEditor'
import { SizeMeter } from './TestSizeMeters'
import { LiveTestCasesProps } from './adminResourceComponentType'
import {
    TEST_CARD_CLASS,
    TEST_CARD_HEAD_CLASS,
    TEST_CARD_SUB_CLASS,
    TEST_CARD_TITLE_CLASS,
    TEST_CODE_CLASS,
    TEST_ERROR_BANNER_CLASS,
    TEST_FIELD_LABEL_CLASS,
    TEST_LOCK_BOX_CLASS,
    TEST_LOCKED_VALUE_CLASS,
    TEST_NOTE_CLASS,
    TEST_PREVIEW_BOX_CLASS,
    TEST_SECTION_TITLE_CLASS,
    TEST_SESSION_BANNER_CLASS,
    TEST_SIZE_CHIP_CLASS,
} from './testCaseStyles'

/** Rows to highlight after a change: an edited row, or every row that moved up after a delete. */
type HighlightRange = { from: number; to: number }

/** A small pulsing green dot, shown while a test session is open. */
function LiveDot() {
    return (
        <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
        </span>
    )
}

/** One read-only preview of a saved value, with its label and size. */
function PreviewBox({
    label,
    size,
    text,
    isCut,
}: {
    label: string
    size?: number
    text: string
    isCut: boolean
}) {
    return (
        <div>
            <div className="mb-1.5 mt-3 flex items-baseline gap-2.5 text-[13px]">
                <b className="font-semibold text-foreground">{label}</b>
                {size !== undefined && (
                    <span className="text-xs text-muted-foreground">
                        Size: {formatBytes(size)}
                    </span>
                )}
            </div>
            <p className={TEST_PREVIEW_BOX_CLASS}>{text}</p>
            {isCut && (
                <span className={cn(TEST_NOTE_CLASS, 'mt-1.5')}>
                    Showing the first {LIVE_TEST_PREVIEW_CHARS} characters. Use
                    Download full test case to see all of it.
                </span>
            )}
        </div>
    )
}

/**
 * The open part of a saved test case row: a preview of each input and of the
 * expected output (the first characters the server keeps), and a button to
 * download the whole test case.
 */
function TestCasePreview({
    test,
    signature,
    downloading,
    onDownload,
}: {
    test: ActiveTestCase
    signature: TestSignature
    downloading: boolean
    onDownload: () => void
}) {
    const { inputs, output } = signature
    const inputParts = splitInputPreview(test.in.preview, inputs.length)
    const isInputCut = isPreviewCut(test.in.preview, test.in.bytes)

    return (
        <div>
            {inputParts ? (
                <>
                    {/* Sizes are known per file, so several inputs share one size line. */}
                    {inputs.length > 1 && (
                        <p className="mt-2 text-xs text-muted-foreground">
                            All {inputs.length} inputs: {formatBytes(test.in.bytes)}
                        </p>
                    )}
                    {inputParts.map((part, index) => (
                        <PreviewBox
                            key={inputs[index].name}
                            label={`Input ${index + 1} (${inputs[index].type})`}
                            size={inputs.length === 1 ? test.in.bytes : undefined}
                            text={part}
                            isCut={isInputCut && index === inputParts.length - 1}
                        />
                    ))}
                </>
            ) : (
                <PreviewBox
                    label="Inputs (one value per line)"
                    size={test.in.bytes}
                    text={test.in.preview}
                    isCut={isInputCut}
                />
            )}
            <PreviewBox
                label={`Expected output (${output})`}
                size={test.out.bytes}
                text={test.out.preview}
                isCut={isPreviewCut(test.out.preview, test.out.bytes)}
            />
            <div className="mt-3.5">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 gap-2 bg-card"
                    disabled={downloading}
                    onClick={onDownload}
                >
                    {downloading ? (
                        <Loader2 size={16} className="animate-spin" />
                    ) : (
                        <Download size={16} />
                    )}
                    Download full test case
                </Button>
            </div>
        </div>
    )
}

/**
 * The Test Cases tab of the edit dialog, for questions whose test cases are
 * uploaded as files ("live test cases"). Laid out like the agreed design:
 *
 * - "Inputs and output" card: the saved inputs and output, locked, with
 *   "Change inputs" (opens TestSetupEditor inside the card).
 * - "Saved test cases" card: how many are saved and the space used, the open
 *   session (if any), "How many more test cases?" (AddMoreTestCases), and
 *   the list. Each row opens to show previews and a "Download full test
 *   case" button.
 * - Edit: opens one test case with its full values. Saving makes the change
 *   live straight away (see useLiveTestCaseEdit).
 * - Delete: asks first, then deletes straight away. The test cases after it
 *   move up one number, so the list is reloaded and the moved rows flash.
 * - While a test session is open (adding test cases), edit and delete are
 *   blocked. The admin can resume that session in its tab, or discard it.
 * - Below: the examples students see (see CodingExamples). They follow the
 *   live inputs, so they are locked while those may change.
 */
export default function LiveTestCases({
    questionId,
    activeTestSet,
    openTestSession,
    examples,
}: LiveTestCasesProps) {
    // `admin` is the role segment of the URL ([admin] folder), e.g. "admin".
    const { admin: roleSegment, organizationId } = useParams()
    const testCasesUrl = getTestCasesPagePath(
        String(roleSegment),
        Number(organizationId),
        questionId
    )

    const {
        activeSet,
        loading: activeSetLoading,
        error: activeSetError,
        refetch: refetchActiveSet,
        readActiveFile,
    } = activeTestSet
    const {
        session,
        loading: sessionLoading,
        refetch: refetchSession,
    } = openTestSession

    const { deleteActiveTest, deleting } = useDeleteActiveTest(questionId)
    const { abandonTestUpload, abandoning } = useAbandonTestUpload(questionId)

    // The test case waiting for the admin to confirm its deletion.
    const [testToDelete, setTestToDelete] = useState<string | null>(null)
    // The test case being deleted right now (shown fading out).
    const [deletingTest, setDeletingTest] = useState<string | null>(null)
    const [highlight, setHighlight] = useState<HighlightRange | null>(null)
    const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false)
    // True while the inputs and types are being changed (TestSetupEditor).
    const [isSetupOpen, setIsSetupOpen] = useState(false)
    // True when the browser blocked the test-case tab; a plain link is shown.
    const [isTabBlocked, setIsTabBlocked] = useState(false)
    // Rows opened to show their previews, by test case name.
    const [openTests, setOpenTests] = useState<Set<string>>(() => new Set())
    // The test case being downloaded right now.
    const [downloadingTest, setDownloadingTest] = useState<string | null>(null)

    /** Reloads the live test cases and the open session in the background. */
    const reloadAll = useCallback(() => {
        refetchActiveSet({ silent: true })
        refetchSession({ silent: true })
    }, [refetchActiveSet, refetchSession])

    // Another tab changed something for this question: reload what it changed.
    const { postMessage } = useTestCasesChannel(questionId, (message) => {
        refetchSession({ silent: true })
        if (message.type === TEST_CASES_MESSAGE_TYPES.TESTS_COMMITTED) {
            refetchActiveSet({ silent: true })
        }
    })

    const handleEditPublished = useCallback(
        async (result: TestUploadCommitResult, testName: string) => {
            toast.success({
                title: `Test case ${testName} updated`,
                description: `The change is live (version ${result.version}).`,
            })
            const set = await refetchActiveSet({ silent: true })
            const index = set?.tests.findIndex((test) => test.name === testName) ?? -1
            if (index >= 0) setHighlight({ from: index, to: index })
        },
        [refetchActiveSet]
    )

    const handleOutOfDate = useCallback(
        (error: TestUploadApiError, testName: string) => {
            toast.error({
                title: `Test case ${testName} was not changed`,
                description: getLiveTestChangeErrorMessage(error),
            })
            reloadAll()
        },
        [reloadAll]
    )

    const handleSessionLeftOpen = useCallback(() => {
        refetchSession({ silent: true })
    }, [refetchSession])

    const edit = useLiveTestCaseEdit({
        questionId,
        activeSet,
        readActiveFile,
        onPublished: handleEditPublished,
        onOutOfDate: handleOutOfDate,
        onSessionLeftOpen: handleSessionLeftOpen,
    })

    // The highlight fades out by itself after a moment.
    useEffect(() => {
        if (!highlight) return
        const timer = setTimeout(() => setHighlight(null), RENUMBER_HIGHLIGHT_MS)
        return () => clearTimeout(timer)
    }, [highlight])

    // Only one session can be open per question, and changes to the live test
    // cases are refused while one is open, so the buttons are blocked too.
    const isBlockedBySession = Boolean(session)
    const isBusy = deleting || abandoning || edit.saving
    const actionsDisabled =
        isBlockedBySession ||
        isBusy ||
        Boolean(edit.editingTest) ||
        isSetupOpen ||
        examples.saving
    const blockedTitle = isBlockedBySession
        ? 'A test session is open. Publish or discard it first.'
        : undefined

    // The examples use the live inputs and types, so they wait while a session
    // or a change could still replace those.
    const examplesLockedReason = isBlockedBySession
        ? 'A test session is open for this question. Examples can be changed once it is published or discarded.'
        : isBusy || Boolean(edit.editingTest) || isSetupOpen
          ? 'Finish the change to the test cases above first.'
          : null

    // Adding more test cases opens a session, so it waits for the same things.
    const addMoreBlockedReason = isBlockedBySession
        ? 'A test session is open. Publish or discard it first.'
        : actionsDisabled
          ? 'Finish the change to the test cases above first.'
          : null

    /** After the setup changed (inputs removed, or a session opened for it). */
    const handleSetupApplied = useCallback(() => {
        setIsSetupOpen(false)
        reloadAll()
    }, [reloadAll])

    const setupEditor = (
        <TestSetupEditor
            questionId={questionId}
            activeSet={activeSet}
            examples={examples}
            onCancel={() => setIsSetupOpen(false)}
            onApplied={handleSetupApplied}
            onOutOfDate={reloadAll}
            postMessage={postMessage}
        />
    )

    const toggleTest = (testName: string) => {
        setOpenTests((previous) => {
            const next = new Set(previous)
            if (next.has(testName)) next.delete(testName)
            else next.add(testName)
            return next
        })
    }

    /** Reads both files of a test case in full and saves them as one .txt file. */
    const handleDownload = async (testName: string) => {
        if (!activeSet || downloadingTest) return
        setDownloadingTest(testName)
        const [inFile, outFile] = await Promise.all([
            readActiveFile(`${testName}.${TEST_FILE_KINDS.INPUT}`),
            readActiveFile(`${testName}.${TEST_FILE_KINDS.OUTPUT}`),
        ])
        setDownloadingTest(null)

        const error = inFile.error ?? outFile.error
        if (error || inFile.text === undefined || outFile.text === undefined) {
            toast.error({
                title: `Could not download test case ${testName}`,
                description: error?.message ?? 'Please try again.',
            })
            if (error && isLiveTestsOutOfDate(error)) reloadAll()
            return
        }
        downloadTextFile(
            buildFullTestCaseText(testName, activeSet.signature, inFile.text, outFile.text),
            getFullTestCaseFileName(testName)
        )
    }

    const confirmDelete = async () => {
        if (!activeSet || !testToDelete) return
        const testName = testToDelete
        const index = activeSet.tests.findIndex((test) => test.name === testName)
        setTestToDelete(null)
        setDeletingTest(testName)

        const { result, error } = await deleteActiveTest(testName, activeSet.version)
        if (error) {
            setDeletingTest(null)
            toast.error({
                title: `Could not delete test case ${testName}`,
                description: getLiveTestChangeErrorMessage(error),
            })
            if (isLiveTestsOutOfDate(error)) reloadAll()
            return
        }

        // The server renumbered the test cases after it, so load the new list.
        // Open rows are closed, because their numbers changed.
        await refetchActiveSet({ silent: true })
        setDeletingTest(null)
        setOpenTests(new Set())
        if (index >= 0 && index < result.testCount) {
            setHighlight({ from: index, to: result.testCount - 1 })
        }
        toast.success({
            title: `Test case ${testName} deleted`,
            description:
                index < result.testCount
                    ? `Remaining test cases renumbered. ${result.testCount} test cases are live (version ${result.version}).`
                    : `${result.testCount} test cases are live (version ${result.version}).`,
        })
    }

    const handleResume = () => {
        // Called straight from the click, so the browser allows the tab.
        const tab = reserveTestCasesTab(questionId)
        if (tab) {
            showTestCasesTab(tab, testCasesUrl)
            setIsTabBlocked(false)
        } else {
            setIsTabBlocked(true)
        }
    }

    const confirmDiscard = async () => {
        if (!session) return
        const { uploadId } = session
        const error = await abandonTestUpload(uploadId)
        if (error) {
            toast.error({
                title: 'Could not discard the test session',
                description: error.message,
            })
        } else {
            toast.success({
                title: 'Test session discarded',
                description: 'The live test cases were not changed.',
            })
            // The test-case tab, if open, shows that its session has ended.
            postMessage(TEST_CASES_MESSAGE_TYPES.SESSION_REPLACED, uploadId)
        }
        refetchSession({ silent: true })
    }

    if (activeSetLoading || sessionLoading) {
        return (
            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 size={16} className="animate-spin" />
                Loading test cases...
            </p>
        )
    }

    // Details of the test case waiting for confirmation, for the dialog text.
    const testNames = activeSet?.tests.map((test) => test.name) ?? []
    const deleteIndex = testToDelete ? testNames.indexOf(testToDelete) : -1
    const renumberText = describeRenumbering(testNames, deleteIndex)
    const isTooFewToDelete = (activeSet?.testCount ?? 0) <= MIN_TEST_CASES

    // The open session, shown as a green banner with a pulsing dot.
    const sessionBanner = session && (
        <div role="status" className={cn(TEST_SESSION_BANNER_CLASS, 'mt-4')}>
            <LiveDot />
            <span className="min-w-0 flex-1">
                A test session is open. Test cases are being added in another tab
                ({countSavedTestCases(session.files, session.testCount)} of{' '}
                {session.testCount} saved). It stays open until{' '}
                {formatTestUploadExpiry(session.expiresAt)}. Live test cases
                cannot be edited or deleted until it is published or discarded.
            </span>
            <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={handleResume}>
                    Resume in new tab
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="bg-card text-destructive hover:border-destructive hover:bg-destructive-light hover:text-destructive"
                    disabled={abandoning}
                    onClick={() => setIsDiscardConfirmOpen(true)}
                >
                    {abandoning ? 'Discarding...' : 'Discard session'}
                </Button>
            </div>
            {isTabBlocked && (
                <p className="basis-full text-[13px] font-normal">
                    Your browser blocked the new tab.{' '}
                    <a
                        href={testCasesUrl}
                        target={getTestCasesWindowName(questionId)}
                        className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
                    >
                        Open the test-case page
                        <ExternalLink size={14} />
                    </a>
                </p>
            )}
        </div>
    )

    return (
        <div className="space-y-4 text-left">
            <h2 className={TEST_SECTION_TITLE_CLASS}>Test Cases</h2>

            {activeSetError && (
                <div
                    role="alert"
                    className={cn(TEST_ERROR_BANNER_CLASS, 'flex flex-wrap items-center gap-2')}
                >
                    Could not load the live test cases: {activeSetError.message}
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="bg-card"
                        onClick={() => refetchActiveSet()}
                    >
                        Try again
                    </Button>
                </div>
            )}

            {/* No live test cases yet: set up the inputs and start a session here. */}
            {!activeSet && !activeSetError && (
                <section className={TEST_CARD_CLASS} aria-labelledby="test-setup-title">
                    <div className={TEST_CARD_HEAD_CLASS}>
                        <div>
                            <h3 id="test-setup-title" className={TEST_CARD_TITLE_CLASS}>
                                Inputs and output
                            </h3>
                            <p className={TEST_CARD_SUB_CLASS}>
                                This question has no live test cases yet.
                                {session &&
                                    ' They are being added in the open test session below.'}
                            </p>
                        </div>
                    </div>
                    {!session &&
                        (isSetupOpen ? (
                            setupEditor
                        ) : (
                            <Button type="button" onClick={() => setIsSetupOpen(true)}>
                                Set up test cases
                            </Button>
                        ))}
                    {sessionBanner}
                </section>
            )}

            {activeSet && (
                <>
                    {/* Inputs and output: locked once test cases exist. */}
                    <section className={TEST_CARD_CLASS} aria-labelledby="test-setup-title">
                        <div className={TEST_CARD_HEAD_CLASS}>
                            <div>
                                <h3 id="test-setup-title" className={TEST_CARD_TITLE_CLASS}>
                                    Inputs and output
                                </h3>
                                <p className={TEST_CARD_SUB_CLASS}>
                                    The name and data type of each input and of the
                                    output. Every test case follows this.
                                </p>
                            </div>
                        </div>

                        {isSetupOpen ? (
                            setupEditor
                        ) : (
                            <>
                                <div className={cn(TEST_LOCK_BOX_CLASS, 'mb-4')}>
                                    <Lock size={14} aria-hidden="true" className="shrink-0" />
                                    <span className="min-w-0 flex-1">
                                        Test cases are already added, so the inputs,
                                        types and output are locked.
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 bg-card text-foreground"
                                        disabled={actionsDisabled}
                                        title={blockedTitle}
                                        onClick={() => setIsSetupOpen(true)}
                                    >
                                        <Unlock size={14} className="mr-1.5" />
                                        Change inputs
                                    </Button>
                                </div>

                                <div className="grid grid-cols-1 gap-x-[18px] gap-y-4 sm:grid-cols-2 md:grid-cols-3">
                                    {activeSet.signature.inputs.map((input, index) => (
                                        <div key={input.name}>
                                            <div className={TEST_FIELD_LABEL_CLASS}>
                                                <span>
                                                    Input {index + 1}
                                                    <span className="ml-1.5 font-mono text-xs font-normal text-muted-foreground">
                                                        {input.name}
                                                    </span>
                                                </span>
                                            </div>
                                            <div className={TEST_LOCKED_VALUE_CLASS}>
                                                {input.type}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <p className="mt-4 text-xs text-muted-foreground">
                                    {activeSet.signature.inputs.length} input
                                    {activeSet.signature.inputs.length === 1 ? '' : 's'}
                                </p>

                                <div className="my-5 h-px bg-border" />

                                <div className="grid grid-cols-1 items-start gap-[18px] sm:grid-cols-2">
                                    <div>
                                        <div className={TEST_FIELD_LABEL_CLASS}>Output type</div>
                                        <div className={TEST_LOCKED_VALUE_CLASS}>
                                            {activeSet.signature.output}
                                        </div>
                                    </div>
                                    <div>
                                        <div className={TEST_FIELD_LABEL_CLASS}>
                                            Number of test cases
                                        </div>
                                        <div className={TEST_LOCKED_VALUE_CLASS}>
                                            {activeSet.testCount}
                                        </div>
                                        <p className="mt-1.5 text-xs text-muted-foreground">
                                            Locked after the first test case is saved.
                                        </p>
                                    </div>
                                </div>
                            </>
                        )}
                    </section>

                    {/* Saved test cases: meters, the open session, and the list. */}
                    <section className={TEST_CARD_CLASS} aria-labelledby="saved-tests-title">
                        <div className={TEST_CARD_HEAD_CLASS}>
                            <div>
                                <h3 id="saved-tests-title" className={TEST_CARD_TITLE_CLASS}>
                                    Saved test cases
                                </h3>
                                <p className={TEST_CARD_SUB_CLASS}>
                                    Added one by one on a separate page. Live
                                    version {activeSet.version}. Click a test
                                    case to see its values or download it in
                                    full.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-7">
                            <SizeMeter
                                label="Test cases saved"
                                used={activeSet.testCount}
                                limit={MAX_TEST_CASES}
                                valueText={`${activeSet.testCount} of ${MAX_TEST_CASES} allowed`}
                                showLevels={false}
                            />
                            <SizeMeter
                                label="Space used by all test cases"
                                used={activeSet.totalBytes}
                                limit={TEST_CASE_SIZE_LIMITS.TOTAL_BYTES}
                            />
                        </div>

                        {sessionBanner}

                        {/* "How many more test cases?", like the design. Hidden while one test case is edited. */}
                        {!edit.editingTest && (
                            <AddMoreTestCases
                                questionId={questionId}
                                activeSet={activeSet}
                                blockedReason={addMoreBlockedReason}
                                onOpened={reloadAll}
                                onOutOfDate={reloadAll}
                                postMessage={postMessage}
                            />
                        )}

                        {edit.editingTest ? (
                            <div className="mt-5">
                                <LiveTestCaseEditor
                                    inputs={activeSet.signature.inputs}
                                    outputType={activeSet.signature.output}
                                    edit={edit}
                                />
                            </div>
                        ) : (
                            <ul className="mt-5 grid gap-2" aria-label="Saved test cases">
                                {activeSet.tests.map((test, index) => {
                                    const isOpen = openTests.has(test.name)
                                    const isDeleting = deletingTest === test.name
                                    const isHighlighted =
                                        highlight !== null &&
                                        index >= highlight.from &&
                                        index <= highlight.to
                                    const bodyId = `test-case-${test.name}-body`
                                    return (
                                        <li
                                            key={test.name}
                                            className={cn(
                                                'overflow-hidden rounded-xl bg-card transition-all duration-500',
                                                isDeleting &&
                                                    'scale-[0.98] animate-pulse opacity-40',
                                                isHighlighted && 'bg-primary-light'
                                            )}
                                        >
                                            <div className="flex items-stretch">
                                                {/* The row header opens and closes the previews. */}
                                                <button
                                                    type="button"
                                                    aria-expanded={isOpen}
                                                    aria-controls={bodyId}
                                                    onClick={() => toggleTest(test.name)}
                                                    className="grid min-w-0 flex-1 grid-cols-[20px_auto_1fr] items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/40 sm:grid-cols-[20px_120px_110px_1fr]"
                                                >
                                                    <ChevronRight
                                                        size={16}
                                                        aria-hidden="true"
                                                        className={cn(
                                                            'text-muted-foreground transition-transform duration-150',
                                                            isOpen && 'rotate-90'
                                                        )}
                                                    />
                                                    <b className="text-sm font-semibold text-foreground">
                                                        Test case {test.name}
                                                    </b>
                                                    <span className={TEST_SIZE_CHIP_CLASS}>
                                                        Size:{' '}
                                                        {formatBytes(test.in.bytes + test.out.bytes)}
                                                    </span>
                                                    <span className="hidden truncate font-mono text-xs text-muted-foreground sm:block">
                                                        {test.in.preview}
                                                    </span>
                                                </button>
                                                <div className="flex shrink-0 items-center gap-1.5 pr-3">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 gap-1.5 px-2.5"
                                                        aria-label={`Edit test case ${test.name}`}
                                                        title={blockedTitle}
                                                        disabled={actionsDisabled}
                                                        onClick={() => edit.startEdit(test.name)}
                                                    >
                                                        <Pencil size={14} />
                                                        <span className="hidden sm:inline">Edit</span>
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 gap-1.5 px-2.5 text-destructive hover:border-destructive hover:bg-destructive-light hover:text-destructive"
                                                        aria-label={`Delete test case ${test.name}`}
                                                        title={blockedTitle}
                                                        disabled={actionsDisabled}
                                                        onClick={() => setTestToDelete(test.name)}
                                                    >
                                                        {isDeleting ? (
                                                            <Loader2 size={14} className="animate-spin" />
                                                        ) : (
                                                            <Trash2 size={14} />
                                                        )}
                                                        <span className="hidden sm:inline">Delete</span>
                                                    </Button>
                                                </div>
                                            </div>
                                            {isOpen && (
                                                <div
                                                    id={bodyId}
                                                    className="px-4 pb-4 pt-0.5 sm:pl-12 sm:pr-[18px]"
                                                >
                                                    <TestCasePreview
                                                        test={test}
                                                        signature={activeSet.signature}
                                                        downloading={downloadingTest === test.name}
                                                        onDownload={() => handleDownload(test.name)}
                                                    />
                                                </div>
                                            )}
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </section>

                    {/* A new key when the inputs or types change, so an open example form starts over. */}
                    <CodingExamples
                        key={JSON.stringify(activeSet.signature)}
                        signature={activeSet.signature}
                        examples={examples}
                        lockedReason={examplesLockedReason}
                    />
                </>
            )}

            {/* Confirm before deleting, or explain why it cannot be deleted. */}
            <AlertDialog
                open={testToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) setTestToDelete(null)
                }}
            >
                <AlertDialogContent className="rounded-2xl">
                    {isTooFewToDelete ? (
                        <>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    At least {MIN_TEST_CASES} test cases are needed
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    This question has only {activeSet?.testCount}{' '}
                                    live test cases, and every question needs at
                                    least {MIN_TEST_CASES}. Test case {testToDelete}{' '}
                                    cannot be deleted, but you can edit it instead.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>OK</AlertDialogCancel>
                            </AlertDialogFooter>
                        </>
                    ) : (
                        <>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    Delete test case {testToDelete}?
                                </AlertDialogTitle>
                                <AlertDialogDescription asChild>
                                    <div className="space-y-2.5">
                                        <p>
                                            This permanently deletes test case{' '}
                                            {testToDelete} with its{' '}
                                            <code className={TEST_CODE_CLASS}>
                                                {testToDelete}.in
                                            </code>{' '}
                                            and{' '}
                                            <code className={TEST_CODE_CLASS}>
                                                {testToDelete}.out
                                            </code>{' '}
                                            files. The data types are not changed,
                                            and the change is live straight away.
                                        </p>
                                        {renumberText ? (
                                            <p>
                                                The test cases after it are
                                                renumbered so the list has no gap:{' '}
                                                <b className="text-foreground">
                                                    {renumberText}
                                                </b>
                                                .
                                            </p>
                                        ) : (
                                            <p>The other test cases are not changed.</p>
                                        )}
                                        <p>This cannot be undone.</p>
                                    </div>
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Keep it</AlertDialogCancel>
                                <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={confirmDelete}
                                >
                                    Delete test case
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </>
                    )}
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
                open={isDiscardConfirmOpen}
                onOpenChange={setIsDiscardConfirmOpen}
            >
                <AlertDialogContent className="rounded-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Discard the open test session?</AlertDialogTitle>
                        <AlertDialogDescription>
                            The test cases saved in that session will be deleted.
                            Live test cases are not changed. If the session is open
                            in another tab, that tab will stop working.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={confirmDiscard}
                        >
                            Discard session
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}
