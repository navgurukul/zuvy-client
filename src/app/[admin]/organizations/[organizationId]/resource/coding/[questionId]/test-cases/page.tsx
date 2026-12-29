'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    Info,
    MinusCircle,
    XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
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
import TestTypePills from '../../../_components/TestTypePills'
import { TEST_CARD_CLASS } from '../../../_components/testCaseStyles'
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
    getChangedTypeNotes,
    getTestCaseName,
} from '@/utils/codingQuestion'

/** Background of each kind of notice, like the design's banners. */
const NOTICE_TONE_CLASSES = {
    error: 'bg-destructive-light',
    warning: 'border border-warning bg-warning-light',
    success: 'bg-primary-light',
    info: 'bg-card',
} as const

/** A filled box with an icon and a message, used for the page's notices. */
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
            className={cn(
                'flex items-start gap-3 rounded-[10px] px-3.5 py-2.5 text-left text-sm',
                NOTICE_TONE_CLASSES[tone]
            )}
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
 * The centred end screen of the page, like the design: a big mark (✓ when
 * done, ✕ when the session ended, – when it was discarded), a heading, some
 * text and buttons.
 */
function EndScreen({
    mark,
    title,
    children,
    actions,
}: {
    mark: 'done' | 'ended' | 'cancelled'
    title: string
    children: React.ReactNode
    actions: React.ReactNode
}) {
    return (
        <div className="flex flex-col items-center gap-3 px-2.5 py-8 text-center">
            {mark === 'done' && (
                <CheckCircle2 className="h-11 w-11 text-primary" aria-hidden="true" />
            )}
            {mark === 'ended' && (
                <XCircle className="h-11 w-11 text-destructive" aria-hidden="true" />
            )}
            {mark === 'cancelled' && (
                <MinusCircle className="h-11 w-11 text-muted-foreground" aria-hidden="true" />
            )}
            <h2 className="text-[17px] font-bold text-foreground">{title}</h2>
            <div className="max-w-xl space-y-2 text-sm text-muted-foreground">
                {children}
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-1">{actions}</div>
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
            () =>
                setCloseTabMessage(
                    'Your browser did not close this tab. You can close it yourself now.'
                ),
            300
        )
    }

    /** "Close this tab", plus the message shown if the browser refuses to close it. */
    const closeTabActions = (label = 'Close this tab') => (
        <>
            <Button type="button" onClick={closeTab}>
                {label}
            </Button>
            {closeTabMessage && (
                <p className="basis-full text-xs text-muted-foreground">
                    {closeTabMessage}
                </p>
            )}
        </>
    )

    const renderPublished = (result: TestUploadCommitResult) => (
        <section className={TEST_CARD_CLASS}>
            <EndScreen
                mark="done"
                title={`All ${result.testCount} test cases published`}
                actions={closeTabActions('Close')}
            >
                <p>
                    You now have {result.testCount} test cases in total, live
                    now (version {result.version}).
                </p>
                <p className="text-xs">
                    The session has ended. You can close this tab and go back to
                    the coding question, which refreshes by itself.
                </p>
            </EndScreen>
            <ul className="mx-auto grid max-w-3xl grid-cols-2 gap-2 text-left text-sm sm:grid-cols-4">
                {result.tests.map((test) => (
                    <li key={test.name} className="rounded-xl bg-card px-3 py-2">
                        <span className="font-semibold text-foreground">
                            Test case {test.name}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                            in {formatBytes(test.inBytes)} · out{' '}
                            {formatBytes(test.outBytes)}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    )

    const renderDiscarded = () => (
        <section className={TEST_CARD_CLASS}>
            <EndScreen
                mark="cancelled"
                title="Test session discarded"
                actions={closeTabActions('Close')}
            >
                <p>
                    The test cases saved in it were deleted. The live test cases
                    are as they were.
                </p>
            </EndScreen>
        </section>
    )

    const renderEnded = () => (
        <section className={TEST_CARD_CLASS}>
            <EndScreen
                mark="ended"
                title={
                    lastSessionRef.current
                        ? 'This test session has ended'
                        : 'No open test session'
                }
                actions={
                    <>
                        {lastSessionRef.current && (
                            <Button
                                type="button"
                                variant="outline"
                                className="bg-card"
                                onClick={startNewSession}
                                disabled={startingSession}
                            >
                                {startingSession ? 'Starting...' : 'Start a new session'}
                            </Button>
                        )}
                        {closeTabActions()}
                    </>
                }
            >
                <p>
                    {lastSessionRef.current
                        ? 'It was published, discarded or replaced somewhere else, or it expired. Nothing from it is live unless it was published.'
                        : 'This question has no open session. It may have been published, discarded or expired after 24 hours. Start a new one from the coding question.'}
                </p>
            </EndScreen>
        </section>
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
            <section className={cn(TEST_CARD_CLASS, 'space-y-4 text-left')}>
                {/* Like the design, the three size meters stay at the top while scrolling
                    (below the fixed navigation bar). */}
                {currentTest !== null && !entry.loadingTest && (
                    <div className="sticky top-16 z-10 -mx-5 -mt-5 rounded-t-2xl border-b border-border bg-muted-light px-5 pb-2.5 pt-3 sm:-mx-6 sm:-mt-6 sm:px-6">
                        <TestSizeMeters sizes={entry.sizes} />
                    </div>
                )}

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

                <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2.5">
                        <h2 className="text-[17px] font-bold text-foreground">
                            {currentTest === null
                                ? 'All test cases are saved'
                                : `Test case ${getTestCaseName(currentTest)} of ${openSession.testCount}`}
                        </h2>
                        <span className="text-xs text-muted-foreground">
                            {entry.savedCount} already saved
                        </span>
                    </div>
                    {/* Progress of the session: how many test cases are saved. */}
                    <div
                        role="progressbar"
                        aria-label="Test cases saved"
                        aria-valuemin={0}
                        aria-valuemax={openSession.testCount}
                        aria-valuenow={entry.savedCount}
                        className="mb-1.5 mt-2.5 h-2 overflow-hidden rounded-full bg-card"
                    >
                        <div
                            className="h-full rounded-full bg-primary transition-all duration-200"
                            style={{
                                width: `${(entry.savedCount / openSession.testCount) * 100}%`,
                            }}
                        />
                    </div>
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
                    <div>
                        <TestTypePills
                            inputs={openSession.signature.inputs}
                            outputType={openSession.signature.output}
                            // When replacing, a field needing a new value has a new or changed
                            // type. Test case 1 always exists live, so its notes show the change.
                            changedNotes={
                                prefill.isReplacement
                                    ? getChangedTypeNotes(prefill.getFieldNotes(1))
                                    : undefined
                            }
                        />
                        <p className="text-xs text-muted-foreground">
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
                        {/* Like the design: the main button first, then Previous. */}
                        <div className="mt-6 flex flex-wrap items-center gap-2.5">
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
                            <Button
                                type="button"
                                variant="outline"
                                className="bg-card"
                                onClick={() => entry.openTest(currentTest - 1)}
                                disabled={
                                    currentTest <= 1 ||
                                    entry.saving ||
                                    entry.loadingTest
                                }
                            >
                                Previous
                            </Button>
                        </div>
                    </div>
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
                        className="mr-auto bg-card text-destructive hover:border-destructive hover:bg-destructive-light hover:text-destructive"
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
                    <AlertDialogContent className="rounded-2xl">
                        <AlertDialogHeader>
                            <AlertDialogTitle>Discard this test session?</AlertDialogTitle>
                            <AlertDialogDescription asChild>
                                <div className="space-y-2.5">
                                    <p>
                                        The test cases saved in this session will
                                        be deleted. The live test cases stay
                                        exactly as they are.
                                    </p>
                                    <p>
                                        To continue later instead, just close this
                                        tab. The session stays open until{' '}
                                        {formatTestUploadExpiry(openSession.expiresAt)}
                                        , its saved test cases are kept, and you can
                                        resume it from the coding question.
                                    </p>
                                </div>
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
            </section>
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
                <h1 className="font-heading text-[26px] font-bold text-foreground">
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
