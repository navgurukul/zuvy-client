'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { AlertTriangle, CheckCircle2, Clock, Info } from 'lucide-react'
import MaxWidthWrapper from '@/components/MaxWidthWrapper'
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
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/use-toast'
import { useOpenTestUploadSession } from '@/app/[admin]/hooks/useOpenTestUploadSession'
import { useOpenTestUpload } from '@/app/[admin]/hooks/useOpenTestUpload'
import { useCommitTestUpload } from '@/app/[admin]/hooks/useCommitTestUpload'
import { useTestUploadExpiry } from '@/app/[admin]/hooks/useTestUploadExpiry'
import { useTestCaseEntry } from '@/app/[admin]/hooks/useTestCaseEntry'
import { useTestCasesChannel } from '@/app/[admin]/hooks/useTestCasesChannel'
import { useAbandonTestUpload } from '@/app/[admin]/hooks/useAbandonTestUpload'
import { useReplacementPrefill } from '@/app/[admin]/hooks/useReplacementPrefill'
import {
    TestUploadApiError,
    TestUploadCommitResult,
    TestUploadSession,
} from '@/app/[admin]/hooks/hookType'
import TestCaseEntryForm from '../../../_components/TestCaseEntryForm'
import TestCaseNavigator from '../../../_components/TestCaseNavigator'
import TestSizeMeters from '../../../_components/TestSizeMeters'
import {
    LARGE_VALUE_PREVIEW_CHARS,
    TEST_CASES_MESSAGE_TYPES,
    TEST_FIELD_NOTE_LABELS,
    TEST_UPLOAD_ERROR_CODES,
    TEST_UPLOAD_START_FROM,
} from '@/utils/adminConstants'
import { formatBytes } from '@/utils/common'
import {
    formatTestUploadExpiry,
    getTestCaseName,
} from '@/utils/codingQuestion'

/** A box with an icon and a message, used for the page's notices. */
function Notice({
    tone,
    children,
}: {
    tone: 'error' | 'warning' | 'success' | 'info'
    children: React.ReactNode
}) {
    const Icon =
        tone === 'success'
            ? CheckCircle2
            : tone === 'warning'
              ? Clock
              : tone === 'info'
                ? Info
                : AlertTriangle
    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className="flex items-start gap-3 rounded-md border border-border p-3 text-left text-sm"
        >
            <Icon
                size={18}
                className={
                    tone === 'success'
                        ? 'mt-0.5 shrink-0 text-success'
                        : tone === 'warning'
                          ? 'mt-0.5 shrink-0 text-warning'
                          : tone === 'info'
                            ? 'mt-0.5 shrink-0 text-primary'
                            : 'mt-0.5 shrink-0 text-destructive'
                }
            />
            <div className="space-y-2 text-foreground">{children}</div>
        </div>
    )
}

/**
 * The separate page (opened in its own tab) where an admin adds a coding
 * question's test cases, one at a time, and then publishes them together.
 *
 * The server is the source of truth: the page loads the open session when it
 * opens, after each save, and when another tab says the session changed. So it
 * can always be refreshed or reopened.
 */
export default function CodingTestCasesPage() {
    const { questionId: questionIdParam } = useParams()
    const questionId = Number(questionIdParam)
    const { session, loading, error, refetch } =
        useOpenTestUploadSession(questionId)
    const { isExpired, isExpiringSoon } = useTestUploadExpiry(session?.expiresAt)
    const { openTestUpload, loading: startingSession } = useOpenTestUpload()
    const { commitTestUpload, committing } = useCommitTestUpload(questionId)

    const { abandonTestUpload, abandoning } = useAbandonTestUpload(questionId)

    // The last session seen on this page. If it ends, its setup is used to start a new one.
    const lastSessionRef = useRef<TestUploadSession | null>(null)
    if (session) lastSessionRef.current = session

    // When the session replaces the live test cases with new inputs or types,
    // values whose type did not change are prefilled from the live test cases.
    const prefill = useReplacementPrefill(
        questionId,
        session ?? lastSessionRef.current
    )

    const [publishResult, setPublishResult] =
        useState<TestUploadCommitResult | null>(null)
    const [publishError, setPublishError] = useState<string | null>(null)
    const [closeTabMessage, setCloseTabMessage] = useState<string | null>(null)
    const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false)
    // True once the admin discarded the session from this page.
    const [isDiscarded, setIsDiscarded] = useState(false)

    // The server says the session no longer accepts files.
    const handleSessionEnded = useCallback(
        (endedError: TestUploadApiError) => {
            // After expiry, keep the session on screen so the admin can start again with its values.
            if (isExpired) return
            toast.error({
                title: 'This test session has ended',
                description: endedError.message,
            })
            refetch()
        },
        [isExpired, refetch]
    )

    const entry = useTestCaseEntry({
        questionId,
        // Wait until the prefill is ready, so the first test case can be prefilled.
        session: prefill.ready ? session : null,
        refetchSession: refetch,
        isExpired,
        onSessionEnded: handleSessionEnded,
        getPrefill: prefill.isReplacement ? prefill.getPrefill : undefined,
    })

    // Another tab opened or replaced this question's session: reload it.
    const { postMessage } = useTestCasesChannel(questionId, (message) => {
        if (
            message.type === TEST_CASES_MESSAGE_TYPES.SESSION_OPENED ||
            message.type === TEST_CASES_MESSAGE_TYPES.SESSION_REPLACED
        ) {
            refetch()
        }
    })

    // A session changed from another device is not checked for here. If it was
    // discarded or replaced, the server rejects the next save, and the page then
    // shows that the session ended. This avoids extra requests.

    // When the tab closes: warn if typed values are not saved yet; otherwise tell
    // the coding question tab (best effort; `beforeunload` does not always run).
    const { hasUnsavedChanges, saving } = entry
    useEffect(() => {
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (
                !publishResult &&
                !isDiscarded &&
                (hasUnsavedChanges || saving || committing)
            ) {
                // Ask the browser to confirm; the admin may still stay on the page.
                event.preventDefault()
                event.returnValue = ''
                return
            }
            postMessage(TEST_CASES_MESSAGE_TYPES.TAB_CLOSED, session?.uploadId)
        }
        window.addEventListener('beforeunload', handleBeforeUnload)
        return () =>
            window.removeEventListener('beforeunload', handleBeforeUnload)
    }, [postMessage, session?.uploadId, hasUnsavedChanges, saving, committing, publishResult, isDiscarded])

    /** Starts a new session with the same setup, keeping the values on this page. */
    const startNewSession = async () => {
        const previous = lastSessionRef.current
        if (!previous) return
        await entry.keepValuesForNextSession()
        const result = await openTestUpload(questionId, {
            inputs: previous.signature.inputs,
            output: previous.signature.output,
            testCount: previous.testCount,
            baseVersion: previous.baseVersion,
            // A replacement starts empty again. Otherwise the server's default
            // applies: a copy of the live test cases, if there are any.
            ...(prefill.isReplacement
                ? { startFrom: TEST_UPLOAD_START_FROM.EMPTY }
                : {}),
        })
        if (result.status === 'opened') {
            postMessage(
                TEST_CASES_MESSAGE_TYPES.SESSION_OPENED,
                result.session.uploadId
            )
            toast.success({
                title: 'New session started',
                description:
                    'The values from this page are filled in. Save each test case again.',
            })
        } else if (result.status === 'in-progress') {
            toast.info({
                title: 'Another session is already open',
                description: 'Showing that session instead.',
            })
        } else {
            toast.error({
                title: 'Could not start a new session',
                description: result.error.message,
            })
            return
        }
        refetch()
    }

    const handlePublish = async () => {
        if (!session) return
        setPublishError(null)
        const { result, error: commitError } = await commitTestUpload(
            session.uploadId,
            session.baseVersion
        )
        if (result) {
            setPublishResult(result)
            postMessage(TEST_CASES_MESSAGE_TYPES.TESTS_COMMITTED, session.uploadId)
            return
        }
        if (!commitError) return

        switch (commitError.errorCode) {
            case TEST_UPLOAD_ERROR_CODES.UPLOAD_CLOSED:
            case TEST_UPLOAD_ERROR_CODES.UPLOAD_NOT_FOUND:
                handleSessionEnded(commitError)
                return
            case TEST_UPLOAD_ERROR_CODES.VERSION_CONFLICT:
                setPublishError(
                    `The live test cases changed after this session started. ${commitError.message} Discard this session, then start again from the coding question.`
                )
                return
            default:
                // Nothing was published. Reload in case the saved files changed.
                setPublishError(
                    `Could not publish: ${commitError.message} Nothing was published, and your saved test cases are kept. Try again.`
                )
                refetch({ silent: true })
        }
    }

    /** Discards the session: its saved test cases are deleted, live ones stay as they are. */
    const handleDiscard = async () => {
        if (!session) return
        const { uploadId } = session
        const discardError = await abandonTestUpload(uploadId)
        if (discardError) {
            toast.error({
                title: 'Could not discard the test session',
                description: discardError.message,
            })
            return
        }
        setIsDiscarded(true)
        // The coding question tab reloads, so editing live test cases is unblocked.
        postMessage(TEST_CASES_MESSAGE_TYPES.SESSION_REPLACED, uploadId)
    }

    const closeTab = () => {
        window.close()
        // Browsers only let a page close tabs it opened itself.
        window.setTimeout(
            () => setCloseTabMessage('You can close this tab now.'),
            300
        )
    }

    const renderPublished = (result: TestUploadCommitResult) => (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-left sm:p-6">
            <Notice tone="success">
                <p className="font-semibold">Test cases published</p>
                <p className="text-muted-foreground">
                    All {result.testCount} test cases are live now (version{' '}
                    {result.version}). The coding question page refreshes by
                    itself.
                </p>
            </Notice>
            <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                {result.tests.map((test) => (
                    <li
                        key={test.name}
                        className="rounded-md border border-border px-3 py-2"
                    >
                        <span className="font-semibold text-foreground">
                            {test.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                            in {formatBytes(test.inBytes)} · out{' '}
                            {formatBytes(test.outBytes)}
                        </span>
                    </li>
                ))}
            </ul>
            <div className="flex items-center gap-3">
                <Button type="button" onClick={closeTab}>
                    Close this tab
                </Button>
                {closeTabMessage && (
                    <span className="text-sm text-muted-foreground">
                        {closeTabMessage}
                    </span>
                )}
            </div>
        </div>
    )

    const renderDiscarded = () => (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-left sm:p-6">
            <Notice tone="success">
                <p className="font-semibold">Test session discarded</p>
                <p className="text-muted-foreground">
                    The test cases saved in it were deleted. The live test cases
                    were not changed.
                </p>
            </Notice>
            <div className="flex items-center gap-3">
                <Button type="button" onClick={closeTab}>
                    Close this tab
                </Button>
                {closeTabMessage && (
                    <span className="text-sm text-muted-foreground">
                        {closeTabMessage}
                    </span>
                )}
            </div>
        </div>
    )

    const renderEnded = () => (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4 text-left">
            <p className="font-semibold text-foreground">
                {lastSessionRef.current
                    ? 'This test session has ended'
                    : 'No open test session'}
            </p>
            <p className="text-sm text-muted-foreground">
                {lastSessionRef.current
                    ? 'It was published, discarded or replaced somewhere else, or it expired. Nothing from it is live unless it was published.'
                    : 'This question has no open session. It may have been published, discarded or expired after 24 hours. Start a new one from the coding question.'}
            </p>
            {lastSessionRef.current && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={startNewSession}
                    disabled={startingSession}
                >
                    {startingSession ? 'Starting...' : 'Start a new session'}
                </Button>
            )}
        </div>
    )

    const renderSession = (openSession: TestUploadSession) => {
        const { currentTest } = entry
        const allSaved = entry.savedCount === openSession.testCount
        const canPublish =
            allSaved &&
            !entry.hasChangedTests &&
            !entry.saving &&
            !entry.loadingTest &&
            !isExpired &&
            !committing

        // "Save" on the last test case still to be saved; otherwise "Save and Proceed".
        const isLastToSave =
            currentTest !== null &&
            Array.from({ length: openSession.testCount }, (_, index) => index + 1)
                .filter((testNumber) => testNumber !== currentTest)
                .every((testNumber) => entry.getStatus(testNumber) === 'saved')

        return (
            <div className="space-y-6 rounded-lg border border-border bg-card p-4 text-left sm:p-6">
                {isExpired ? (
                    <Notice tone="error">
                        <p>
                            This session expired at{' '}
                            {formatTestUploadExpiry(openSession.expiresAt)}. Its
                            test cases can no longer be saved or published.
                            Start a new session to save them again. The values on
                            this page are filled in for you.
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            onClick={startNewSession}
                            disabled={startingSession}
                        >
                            {startingSession ? 'Starting...' : 'Start a new session'}
                        </Button>
                    </Notice>
                ) : isExpiringSoon ? (
                    <Notice tone="warning">
                        <p>
                            This session closes at{' '}
                            {formatTestUploadExpiry(openSession.expiresAt)}. Save
                            and publish before then, or the saved test cases are
                            discarded.
                        </p>
                    </Notice>
                ) : null}

                {prefill.isReplacement && (
                    <Notice tone="info">
                        <p>
                            These test cases replace the live ones, which use
                            different inputs or types. The live test cases stay
                            as they are until you publish. Fields marked “
                            {TEST_FIELD_NOTE_LABELS.PREFILLED}” are filled in from
                            the live test case; highlighted fields need a new
                            value.
                        </p>
                    </Notice>
                )}

                <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-xl font-semibold text-foreground">
                            {currentTest === null
                                ? 'All test cases are saved'
                                : `Test case ${getTestCaseName(currentTest)} of ${openSession.testCount}`}
                        </h2>
                        <span className="text-sm text-muted-foreground">
                            {entry.savedCount} of {openSession.testCount} saved
                        </span>
                    </div>
                    <Progress
                        value={(entry.savedCount / openSession.testCount) * 100}
                    />
                    <p className="text-xs text-muted-foreground">
                        Session open until{' '}
                        {formatTestUploadExpiry(openSession.expiresAt)}.
                    </p>
                </div>

                <TestCaseNavigator
                    testCount={openSession.testCount}
                    currentTest={currentTest}
                    getStatus={entry.getStatus}
                    canOpen={entry.canOpen}
                    onOpen={entry.openTest}
                    disabled={entry.saving || entry.loadingTest || committing}
                />

                {entry.saveError && (
                    <Notice tone="error">
                        <p>{entry.saveError}</p>
                    </Notice>
                )}

                {entry.loadingTest ? (
                    <Spinner className="text-primary" />
                ) : currentTest === null ? (
                    <p className="text-sm text-muted-foreground">
                        All {openSession.testCount} test cases are saved in this
                        session, but they are not live yet. Publish them to make
                        them live together, or open any test case above to check
                        or correct it first.
                    </p>
                ) : (
                    <>
                        <TestSizeMeters sizes={entry.sizes} />
                        <p className="text-sm text-muted-foreground">
                            Enter one value per box. Simple values go on one
                            line; lists and objects are written as JSON. Long
                            values show only the first{' '}
                            {LARGE_VALUE_PREVIEW_CHARS.toLocaleString()}{' '}
                            characters.
                        </p>
                        <TestCaseEntryForm
                            inputs={openSession.signature.inputs}
                            outputType={openSession.signature.output}
                            values={entry.currentValues}
                            fieldErrors={entry.fieldErrors}
                            onChange={entry.updateValue}
                            onCheck={entry.checkValue}
                            disabled={entry.saving || isExpired || committing}
                            fieldNotes={
                                prefill.isReplacement
                                    ? prefill.getFieldNotes(currentTest)
                                    : undefined
                            }
                        />
                        <div className="flex flex-wrap justify-between gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => entry.openTest(currentTest - 1)}
                                disabled={
                                    currentTest <= 1 ||
                                    entry.saving ||
                                    entry.loadingTest
                                }
                            >
                                Previous
                            </Button>
                            <Button
                                type="button"
                                onClick={entry.saveCurrentTest}
                                disabled={entry.saving || isExpired || committing}
                            >
                                {entry.saving
                                    ? 'Saving...'
                                    : isLastToSave
                                      ? 'Save'
                                      : 'Save and Proceed'}
                            </Button>
                        </div>
                    </>
                )}

                {publishError && (
                    <Notice tone="error">
                        <p>{publishError}</p>
                    </Notice>
                )}

                {/* Publishing is allowed only when every test case is saved and none was edited since. */}
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
                    {/* Discarding keeps the live test cases as they are. */}
                    <Button
                        type="button"
                        variant="outline"
                        className="mr-auto text-destructive hover:text-destructive"
                        onClick={() => setIsDiscardConfirmOpen(true)}
                        disabled={entry.saving || committing || abandoning}
                    >
                        {abandoning ? 'Discarding...' : 'Discard session'}
                    </Button>
                    {!canPublish && !isExpired && (
                        <span className="text-sm text-muted-foreground">
                            {entry.hasChangedTests
                                ? 'Save the changed test cases before publishing.'
                                : `Save all ${openSession.testCount} test cases to publish them.`}
                        </span>
                    )}
                    <Button
                        type="button"
                        onClick={handlePublish}
                        disabled={!canPublish}
                    >
                        {committing ? 'Publishing...' : 'Publish test cases'}
                    </Button>
                </div>

                <AlertDialog
                    open={isDiscardConfirmOpen}
                    onOpenChange={setIsDiscardConfirmOpen}
                >
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Discard this test session?</AlertDialogTitle>
                            <AlertDialogDescription>
                                The test cases saved in this session will be
                                deleted. The live test cases are not changed.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Keep it</AlertDialogCancel>
                            <AlertDialogAction
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={handleDiscard}
                            >
                                Discard session
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        )
    }

    const renderContent = () => {
        if (publishResult) return renderPublished(publishResult)
        if (isDiscarded) return renderDiscarded()
        if (loading || (session && !prefill.ready)) {
            return <Spinner className="text-primary" />
        }
        if (error) {
            return (
                <Notice tone="error">
                    <p>{error.message}</p>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => refetch()}
                    >
                        Try again
                    </Button>
                </Notice>
            )
        }
        if (!session) return renderEnded()
        return renderSession(session)
    }

    const shownSession = session ?? lastSessionRef.current

    return (
        <MaxWidthWrapper className="py-6">
            <div className="mb-6 space-y-1 text-left">
                <h1 className="font-heading text-3xl font-bold text-foreground">
                    {prefill.isReplacement ? 'Replace test cases' : 'Add test cases'}
                </h1>
                <p className="text-sm text-muted-foreground">
                    {shownSession
                        ? `${shownSession.signature.inputs.length} input${shownSession.signature.inputs.length > 1 ? 's' : ''} · output: ${shownSession.signature.output} · ${shownSession.testCount} test cases. `
                        : ''}
                    Nothing goes live until every test case is saved and you
                    publish them together.
                </p>
            </div>
            {renderContent()}
        </MaxWidthWrapper>
    )
}
