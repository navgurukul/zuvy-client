'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react'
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
import { useOpenTestUpload } from '@/app/[admin]/hooks/useOpenTestUpload'
import { useTestCasesChannel } from '@/app/[admin]/hooks/useTestCasesChannel'
import { TestUploadSession } from '@/app/[admin]/hooks/hookType'
import {
    TEST_CASES_MESSAGE_TYPES,
    TEST_UPLOAD_ERROR_CODES,
} from '@/utils/adminConstants'
import {
    formatTestUploadExpiry,
    getLiveTestChangeErrorMessage,
    getTestCasesPagePath,
    getTestCasesWindowName,
    releaseTestCasesTab,
    reserveTestCasesTab,
    showTestCasesTab,
} from '@/utils/codingQuestion'
import { cn } from '@/lib/utils'
import { TestUploadLauncherProps } from './adminResourceComponentType'
import {
    TEST_CARD_CLASS,
    TEST_CARD_HEAD_CLASS,
    TEST_CARD_SUB_CLASS,
    TEST_CARD_TITLE_CLASS,
    TEST_SESSION_BANNER_CLASS,
} from './testCaseStyles'

/**
 * Shown on the create dialog's Test Cases tab once the question details are
 * saved. It opens a test upload session for the question, then opens the
 * test-case page in a new tab.
 *
 * Flow:
 * 1. "Add Test Cases" checks the test setup in the form, then opens a session
 *    with those inputs, output and number of test cases.
 * 2. If another session is already open, the admin can resume it, or discard it
 *    and start again (after confirming).
 * 3. Once a session is open, the button just brings the test-case tab back.
 * 4. If that session is discarded (in the test-case tab), the setup unlocks
 *    and "Add Test Cases" starts a new session.
 */
export default function TestUploadLauncher({
    questionId,
    getTestPlan,
    onSessionStarted,
    onSessionEnded,
    onPublished,
    onClose,
}: TestUploadLauncherProps) {
    // `admin` is the role segment of the URL ([admin] folder), e.g. "admin" or "instructor".
    const { admin: roleSegment, organizationId } = useParams()
    const orgId = Number(organizationId)
    const testCasesUrl = getTestCasesPagePath(
        String(roleSegment),
        orgId,
        questionId
    )

    const { openTestUpload, loading } = useOpenTestUpload()

    // The session test cases are being added to, once one is open.
    const [session, setSession] = useState<TestUploadSession | null>(null)
    // A session that was already open when we tried to start a new one.
    const [existingSession, setExistingSession] =
        useState<TestUploadSession | null>(null)
    const [isReplaceConfirmOpen, setIsReplaceConfirmOpen] = useState(false)
    // True when the browser blocked the new tab; we then show a plain link.
    const [isTabBlocked, setIsTabBlocked] = useState(false)
    // Updates from the test-case tab.
    const [isTabClosed, setIsTabClosed] = useState(false)
    const [isPublished, setIsPublished] = useState(false)
    // True after the open session was discarded; the setup can be changed again.
    const [isDiscarded, setIsDiscarded] = useState(false)

    const { postMessage } = useTestCasesChannel(questionId, (message) => {
        if (message.type === TEST_CASES_MESSAGE_TYPES.TESTS_COMMITTED) {
            setIsPublished(true)
            setExistingSession(null)
            // The form shows the examples section once the test cases are live.
            onPublished?.()
        } else if (message.type === TEST_CASES_MESSAGE_TYPES.TAB_CLOSED) {
            setIsTabClosed(true)
        } else if (message.type === TEST_CASES_MESSAGE_TYPES.SESSION_REPLACED) {
            // The session shown here was discarded (in the test-case tab, or
            // replaced from another dialog). Forget it, so "Add Test Cases"
            // starts a new one instead of reopening a tab with no session.
            if (session && message.uploadId === session.uploadId) {
                setSession(null)
                setIsTabClosed(false)
                setIsTabBlocked(false)
                setIsDiscarded(true)
                onSessionEnded()
            }
            if (existingSession && message.uploadId === existingSession.uploadId) {
                setExistingSession(null)
            }
        }
    })

    const goToTestCasesTab = (tab: Window | null) => {
        if (tab) {
            showTestCasesTab(tab, testCasesUrl)
            setIsTabBlocked(false)
            setIsTabClosed(false)
        } else {
            setIsTabBlocked(true)
        }
    }

    const startSession = async (replaceOpen: boolean) => {
        // Check the setup first. This does not wait, so the tab below still
        // opens as part of the click.
        const testPlan = getTestPlan()
        if (!testPlan) return

        // Reserve the tab before the API call, while this still counts as a click.
        const tab = reserveTestCasesTab(questionId)

        const result = await openTestUpload(questionId, {
            ...testPlan,
            // A new question has no live tests yet, so there is no version.
            baseVersion: null,
            ...(replaceOpen ? { replaceOpen: true } : {}),
        })

        if (result.status === 'opened') {
            setSession(result.session)
            setExistingSession(null)
            setIsDiscarded(false)
            onSessionStarted()
            postMessage(
                replaceOpen
                    ? TEST_CASES_MESSAGE_TYPES.SESSION_REPLACED
                    : TEST_CASES_MESSAGE_TYPES.SESSION_OPENED,
                result.session.uploadId
            )
            goToTestCasesTab(tab)
            return
        }

        releaseTestCasesTab(tab)
        if (result.status === 'in-progress') {
            setExistingSession(result.openSession)
            return
        }
        toast.error({
            title: 'Could not start adding test cases',
            // An example that uses other inputs or types gets a plain message;
            // other errors show the server's message as it is.
            description:
                result.error.errorCode === TEST_UPLOAD_ERROR_CODES.SIGNATURE_MISMATCH
                    ? getLiveTestChangeErrorMessage(result.error)
                    : result.error.message,
        })
    }

    // Opens the page for a session that is already open; no new session is created.
    const handleResume = () => {
        goToTestCasesTab(reserveTestCasesTab(questionId))
        if (existingSession) {
            setSession(existingSession)
            setExistingSession(null)
            // The open session has its own setup, so the form's setup is locked too.
            onSessionStarted()
        }
    }

    return (
        // The "Saved test cases" card of the design, for a question just created.
        <section role="status" className={TEST_CARD_CLASS}>
            <div className={TEST_CARD_HEAD_CLASS}>
                <div>
                    <h3 className={cn(TEST_CARD_TITLE_CLASS, 'flex items-center gap-2')}>
                        <CheckCircle2 size={18} className="shrink-0 text-primary" aria-hidden="true" />
                        Saved test cases
                    </h3>
                    <p className={TEST_CARD_SUB_CLASS}>
                        Question saved. Test cases are added one by one on a
                        separate page.
                    </p>
                </div>
            </div>

            {/* What happens next, or the open session (green banner with a pulsing dot). */}
            {session && !isPublished ? (
                <div className={TEST_SESSION_BANNER_CLASS}>
                    <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
                    </span>
                    <span className="min-w-0 flex-1">
                        {isTabClosed
                            ? `The test-case tab was closed. Saved test cases are kept until ${formatTestUploadExpiry(session.expiresAt)}. Open the tab again to continue.`
                            : `A test session is open. Add the ${session.testCount} test cases in the test-case tab. Nothing goes live until you publish them there. The session stays open until ${formatTestUploadExpiry(session.expiresAt)}.`}
                    </span>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">
                    {isPublished
                        ? 'Its test cases are published and live. You can add examples for students below, or close this dialog.'
                        : isDiscarded
                          ? 'The test session was discarded and nothing was saved. Change the setup above if needed, then add the test cases again.'
                          : 'Check the setup above, then add its test cases one at a time. The setup is locked once you start.'}
                </p>
            )}

            {existingSession && (
                <div className="mt-3 flex items-start gap-3 rounded-[10px] border border-warning bg-warning-light px-3.5 py-2.5">
                    <AlertTriangle
                        size={18}
                        className="mt-0.5 shrink-0 text-warning-foreground"
                    />
                    <div className="space-y-2">
                        <p className="text-sm text-foreground">
                            A test session is already open for this question:{' '}
                            {existingSession.testsUploaded ?? 0} of{' '}
                            {existingSession.testCount} test cases saved. It
                            stays open until{' '}
                            {formatTestUploadExpiry(existingSession.expiresAt)}.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" size="sm" onClick={handleResume}>
                                Resume
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="bg-card text-destructive hover:border-destructive hover:bg-destructive-light hover:text-destructive"
                                onClick={() => setIsReplaceConfirmOpen(true)}
                                disabled={loading}
                            >
                                Discard and start again
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {isTabBlocked && (
                <p className="mt-3 text-sm text-muted-foreground">
                    Your browser blocked the new tab.{' '}
                    <a
                        href={testCasesUrl}
                        target={getTestCasesWindowName(questionId)}
                        className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                    >
                        Open the test-case page
                        <ExternalLink size={14} />
                    </a>
                </p>
            )}

            {/* Like the design: the main button first (on the left), then Close. */}
            <div className="mt-[18px] flex flex-wrap items-center gap-2.5">
                {!existingSession && !isPublished && (
                    <Button
                        type="button"
                        className="h-11 rounded-[10px] px-[18px] font-semibold"
                        disabled={loading}
                        onClick={() =>
                            session ? handleResume() : startSession(false)
                        }
                    >
                        {loading
                            ? 'Opening...'
                            : session
                              ? 'Open Test Cases Tab'
                              : 'Add Test Cases'}
                    </Button>
                )}
                <Button
                    type="button"
                    variant="outline"
                    className="h-11 rounded-[10px] bg-card px-[18px]"
                    onClick={onClose}
                >
                    Close
                </Button>
            </div>
            {!session && !existingSession && !isPublished && (
                <span className="mt-2.5 block text-xs text-muted-foreground">
                    Opens a new tab where you add one test case at a time.
                </span>
            )}

            <AlertDialog
                open={isReplaceConfirmOpen}
                onOpenChange={setIsReplaceConfirmOpen}
            >
                <AlertDialogContent className="rounded-2xl">
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Discard the open test session?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            The test cases saved in that session will be deleted
                            and a new session will start. Live test cases are not
                            changed. If the session is open in another tab, that
                            tab will stop working.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() => startSession(true)}
                        >
                            Discard and start again
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    )
}
