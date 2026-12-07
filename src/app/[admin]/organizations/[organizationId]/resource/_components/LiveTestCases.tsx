'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import {
    AlertTriangle,
    ExternalLink,
    Loader2,
    Lock,
    Pencil,
    Trash2,
    Unlock,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
    TestUploadApiError,
    TestUploadCommitResult,
} from '@/app/[admin]/hooks/hookType'
import {
    MIN_TEST_CASES,
    RENUMBER_HIGHLIGHT_MS,
    TEST_CASES_MESSAGE_TYPES,
} from '@/utils/adminConstants'
import {
    countSavedTestCases,
    formatTestUploadExpiry,
    getLiveTestChangeErrorMessage,
    getTestCasesPagePath,
    getTestCasesWindowName,
    isLiveTestsOutOfDate,
    reserveTestCasesTab,
    showTestCasesTab,
} from '@/utils/codingQuestion'
import { formatBytes } from '@/utils/common'
import CodingExamples from './CodingExamples'
import LiveTestCaseEditor from './LiveTestCaseEditor'
import TestSetupEditor from './TestSetupEditor'
import { LiveTestCasesProps } from './adminResourceComponentType'

/** Rows to highlight after a change: an edited row, or every row that moved up after a delete. */
type HighlightRange = { from: number; to: number }

/**
 * The Test Cases tab of the edit dialog, for questions whose test cases are
 * uploaded as files ("live test cases").
 *
 * - Lists the live test cases with short previews of their values.
 * - Edit: opens one test case with its full values. Saving makes the change
 *   live straight away (see useLiveTestCaseEdit).
 * - Delete: asks first, then deletes straight away. The test cases after it
 *   move up one number, so the list is reloaded and the moved rows flash.
 * - While a test session is open (adding test cases), edit and delete are
 *   blocked. The admin can resume that session in its tab, or discard it.
 * - Below the list: the examples students see (see CodingExamples). They
 *   follow the live inputs, so they are locked while those may change.
 */
export default function LiveTestCases({
    questionId,
    activeTestSet,
    openTestSession,
    examples,
    isInUse,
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

    // The examples use the live inputs and types, so they wait while a session
    // or a change could still replace those.
    const examplesLockedReason = isBlockedBySession
        ? 'A test session is open for this question. Examples can be changed once it is published or discarded.'
        : isBusy || Boolean(edit.editingTest) || isSetupOpen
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
            isInUse={isInUse}
            onCancel={() => setIsSetupOpen(false)}
            onApplied={handleSetupApplied}
            onOutOfDate={reloadAll}
            postMessage={postMessage}
        />
    )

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
        await refetchActiveSet({ silent: true })
        setDeletingTest(null)
        if (index >= 0 && index < result.testCount) {
            setHighlight({ from: index, to: result.testCount - 1 })
        }
        toast.success({
            title: `Test case ${testName} deleted`,
            description: `${result.testCount} test cases are live (version ${result.version}).`,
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
    const deleteIndex =
        activeSet && testToDelete
            ? activeSet.tests.findIndex((test) => test.name === testToDelete)
            : -1
    const laterTests = activeSet && deleteIndex >= 0 ? activeSet.tests.slice(deleteIndex + 1) : []
    const isTooFewToDelete = (activeSet?.testCount ?? 0) <= MIN_TEST_CASES

    return (
        <div className="space-y-4 text-left">
            {session && (
                <div
                    role="status"
                    className="flex items-start gap-3 rounded-lg border border-border bg-muted p-3"
                >
                    <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
                    <div className="space-y-2">
                        <p className="text-sm text-foreground">
                            A test session is open for this question:{' '}
                            {countSavedTestCases(session.files, session.testCount)} of{' '}
                            {session.testCount} test cases saved. It stays open until{' '}
                            {formatTestUploadExpiry(session.expiresAt)}.
                        </p>
                        <p className="text-sm text-muted-foreground">
                            Live test cases cannot be edited or deleted until this
                            session is published or discarded.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button type="button" size="sm" onClick={handleResume}>
                                Resume in test-case tab
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="text-destructive hover:text-destructive"
                                disabled={abandoning}
                                onClick={() => setIsDiscardConfirmOpen(true)}
                            >
                                {abandoning ? 'Discarding...' : 'Discard session'}
                            </Button>
                        </div>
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
                    </div>
                </div>
            )}

            {activeSetError && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/50 p-3 text-sm text-destructive"
                >
                    Could not load the live test cases: {activeSetError.message}
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => refetchActiveSet()}
                    >
                        Try again
                    </Button>
                </div>
            )}

            {!activeSet && !activeSetError && (
                <>
                    <p className="text-sm text-muted-foreground">
                        This question has no live test cases yet.
                        {session &&
                            ' They are being added in the open test session above.'}
                    </p>
                    {/* With no session open, the admin sets up the inputs and starts one here. */}
                    {!session &&
                        (isSetupOpen ? (
                            setupEditor
                        ) : (
                            <Button type="button" onClick={() => setIsSetupOpen(true)}>
                                Set up test cases
                            </Button>
                        ))}
                </>
            )}

            {activeSet && (
                <>
                    <div className="space-y-2">
                        <div>
                            <h3 className="text-lg font-semibold text-foreground">
                                Live test cases
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                {activeSet.testCount} test cases · version{' '}
                                {activeSet.version} ·{' '}
                                {formatBytes(activeSet.totalBytes)}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <Lock size={14} aria-hidden="true" />
                            <span>Inputs:</span>
                            {activeSet.signature.inputs.map((input) => (
                                <Badge
                                    key={input.name}
                                    variant="outline"
                                    className="font-mono text-xs"
                                >
                                    {input.name}: {input.type}
                                </Badge>
                            ))}
                            <span>Output:</span>
                            <Badge variant="outline" className="font-mono text-xs">
                                {activeSet.signature.output}
                            </Badge>
                            {!isSetupOpen && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="ml-auto"
                                    disabled={actionsDisabled}
                                    onClick={() => setIsSetupOpen(true)}
                                >
                                    <Unlock size={14} className="mr-1.5" />
                                    Change inputs
                                </Button>
                            )}
                        </div>
                    </div>

                    {isSetupOpen ? (
                        setupEditor
                    ) : edit.editingTest ? (
                        <LiveTestCaseEditor
                            inputs={activeSet.signature.inputs}
                            outputType={activeSet.signature.output}
                            edit={edit}
                        />
                    ) : (
                        <ul className="space-y-2" aria-label="Live test cases">
                            {activeSet.tests.map((test, index) => {
                                const isDeleting = deletingTest === test.name
                                const isHighlighted =
                                    highlight !== null &&
                                    index >= highlight.from &&
                                    index <= highlight.to
                                return (
                                    <li
                                        key={test.name}
                                        className={cn(
                                            'flex items-start gap-3 rounded-lg border border-border bg-card p-3 transition-all duration-500',
                                            isDeleting &&
                                                'scale-[0.98] animate-pulse opacity-40',
                                            isHighlighted &&
                                                'border-primary bg-primary/10'
                                        )}
                                    >
                                        <span className="w-8 shrink-0 pt-0.5 font-mono font-semibold text-foreground">
                                            {test.name}
                                        </span>
                                        {/* Long values wrap and scroll up and down inside their own small
                                            box, so the dialog never gets wider than it is. */}
                                        <div className="min-w-0 flex-1 space-y-1 text-sm">
                                            <span className="block font-medium text-foreground">
                                                Input
                                            </span>
                                            <p className="max-h-20 overflow-y-auto whitespace-pre-wrap break-all rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
                                                {test.in.preview}
                                            </p>
                                            <span className="block font-medium text-foreground">
                                                Output
                                            </span>
                                            <p className="max-h-20 overflow-y-auto whitespace-pre-wrap break-all rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
                                                {test.out.preview}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatBytes(test.in.bytes + test.out.bytes)}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Edit test case ${test.name}`}
                                                disabled={actionsDisabled}
                                                onClick={() => edit.startEdit(test.name)}
                                            >
                                                <Pencil size={16} />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                aria-label={`Delete test case ${test.name}`}
                                                className="text-destructive hover:text-destructive"
                                                disabled={actionsDisabled}
                                                onClick={() => setTestToDelete(test.name)}
                                            >
                                                {isDeleting ? (
                                                    <Loader2 size={16} className="animate-spin" />
                                                ) : (
                                                    <Trash2 size={16} />
                                                )}
                                            </Button>
                                        </div>
                                    </li>
                                )
                            })}
                        </ul>
                    )}

                    {/* A new key when the inputs or types change, so an open example form starts over. */}
                    <CodingExamples
                        key={JSON.stringify(activeSet.signature)}
                        signature={activeSet.signature}
                        examples={examples}
                        lockedReason={examplesLockedReason}
                        isInUse={isInUse}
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
                <AlertDialogContent>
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
                                <AlertDialogDescription>
                                    It is removed from the live test cases straight
                                    away.
                                    {laterTests.length > 0 &&
                                        ` The test cases after it (${laterTests[0].name} to ${laterTests[laterTests.length - 1].name}) move up one number, so ${laterTests[0].name} becomes ${testToDelete}.`}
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
                <AlertDialogContent>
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
