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
import { TestUploadLauncherProps } from './adminResourceComponentType'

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
 */
export default function TestUploadLauncher({
    questionId,
    getTestPlan,
    onSessionStarted,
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

    const { postMessage } = useTestCasesChannel(questionId, (message) => {
        if (message.type === TEST_CASES_MESSAGE_TYPES.TESTS_COMMITTED) {
            setIsPublished(true)
            setExistingSession(null)
            // The form shows the examples section once the test cases are live.
            onPublished?.()
        } else if (message.type === TEST_CASES_MESSAGE_TYPES.TAB_CLOSED) {
            setIsTabClosed(true)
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
        <div
            role="status"
            className="space-y-3 rounded-lg border border-border bg-card p-4"
        >
            <div className="flex items-start gap-3">
                <CheckCircle2
                    size={20}
                    className="mt-0.5 shrink-0 text-primary"
                />
                <div>
                    <p className="font-semibold text-foreground">
                        Question saved
                    </p>
                    <p className="text-sm text-muted-foreground">
                        {isPublished
                            ? 'Its test cases are published and live. You can add examples for students below, or close this dialog.'
                            : session && isTabClosed
                              ? `The test-case tab was closed. Saved test cases are kept until ${formatTestUploadExpiry(session.expiresAt)}. Open the tab again to continue.`
                              : session
                                ? `Add the ${session.testCount} test cases in the test-case tab. Nothing goes live until you publish them there. The session stays open until ${formatTestUploadExpiry(session.expiresAt)}.`
                                : 'Check the setup above, then add its test cases one at a time. They open in a new tab. The setup is locked once you start.'}
                    </p>
                </div>
            </div>

            {existingSession && (
                <div className="flex items-start gap-3 rounded-md border border-border bg-muted p-3">
                    <AlertTriangle
                        size={18}
                        className="mt-0.5 shrink-0 text-warning"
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
                                className="text-destructive hover:text-destructive"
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
                <p className="text-sm text-muted-foreground">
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

            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                    Close
                </Button>
                {!existingSession && !isPublished && (
                    <Button
                        type="button"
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
            </div>

            <AlertDialog
                open={isReplaceConfirmOpen}
                onOpenChange={setIsReplaceConfirmOpen}
            >
                <AlertDialogContent>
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
        </div>
    )
}
