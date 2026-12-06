'use client'

import { useEffect } from 'react'
import { useParams } from 'next/navigation'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import MaxWidthWrapper from '@/components/MaxWidthWrapper'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { useOpenTestUploadSession } from '@/app/[admin]/hooks/useOpenTestUploadSession'
import { useTestCaseEntry } from '@/app/[admin]/hooks/useTestCaseEntry'
import { useTestCasesChannel } from '@/app/[admin]/hooks/useTestCasesChannel'
import TestCaseEntryForm from '../../../_components/TestCaseEntryForm'
import TestCaseNavigator from '../../../_components/TestCaseNavigator'
import { TEST_CASES_MESSAGE_TYPES } from '@/utils/adminConstants'
import {
    formatTestUploadExpiry,
    getTestCaseName,
} from '@/utils/codingQuestion'

/**
 * The separate page (opened in its own tab) where an admin adds a coding
 * question's test cases, one at a time. It always loads the open session from
 * the server, so it works after a refresh or when the tab is reopened.
 */
export default function CodingTestCasesPage() {
    const { questionId: questionIdParam } = useParams()
    const questionId = Number(questionIdParam)
    const { session, loading, error, refetch } =
        useOpenTestUploadSession(questionId)
    const entry = useTestCaseEntry({
        questionId,
        session,
        refetchSession: refetch,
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

    // When the tab closes: warn if typed values are not saved yet, and tell the
    // coding question tab (best effort; `beforeunload` does not always run).
    const { hasUnsavedChanges, saving } = entry
    useEffect(() => {
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (hasUnsavedChanges || saving) {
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
    }, [postMessage, session?.uploadId, hasUnsavedChanges, saving])

    const renderSession = () => {
        if (!session) return null
        const { currentTest } = entry
        const inputs = session.signature.inputs

        // "Save" on the last test case still to be saved; otherwise "Save and Proceed".
        const isLastToSave =
            currentTest !== null &&
            Array.from({ length: session.testCount }, (_, index) => index + 1)
                .filter((testNumber) => testNumber !== currentTest)
                .every((testNumber) => entry.getStatus(testNumber) === 'saved')

        return (
            <div className="space-y-6 rounded-lg border border-border bg-card p-4 text-left sm:p-6">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="text-xl font-semibold text-foreground">
                            {currentTest === null
                                ? 'All test cases are saved'
                                : `Test case ${getTestCaseName(currentTest)} of ${session.testCount}`}
                        </h2>
                        <span className="text-sm text-muted-foreground">
                            {entry.savedCount} of {session.testCount} saved
                        </span>
                    </div>
                    <Progress
                        value={(entry.savedCount / session.testCount) * 100}
                    />
                    <p className="text-xs text-muted-foreground">
                        Session open until{' '}
                        {formatTestUploadExpiry(session.expiresAt)}.
                    </p>
                </div>

                <TestCaseNavigator
                    testCount={session.testCount}
                    currentTest={currentTest}
                    getStatus={entry.getStatus}
                    canOpen={entry.canOpen}
                    onOpen={entry.openTest}
                    disabled={entry.saving || entry.loadingTest}
                />

                {entry.saveError && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-md border border-destructive p-3 text-sm text-destructive"
                    >
                        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                        <span>{entry.saveError}</span>
                    </div>
                )}

                {entry.loadingTest ? (
                    <Spinner className="text-primary" />
                ) : currentTest === null ? (
                    <div className="flex items-start gap-3">
                        <CheckCircle2
                            size={20}
                            className="mt-0.5 shrink-0 text-success"
                        />
                        <p className="text-sm text-muted-foreground">
                            All {session.testCount} test cases are saved in this
                            session. They are not live yet. You can open any test
                            case above to check or correct it.
                        </p>
                    </div>
                ) : (
                    <>
                        <p className="text-sm text-muted-foreground">
                            Enter one value per box. Simple values go on one
                            line; lists and objects are written as JSON.
                        </p>
                        <TestCaseEntryForm
                            inputs={inputs}
                            outputType={session.signature.output}
                            values={entry.currentValues}
                            fieldErrors={entry.fieldErrors}
                            onChange={entry.updateValue}
                            disabled={entry.saving}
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
                                disabled={entry.saving}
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
            </div>
        )
    }

    return (
        <MaxWidthWrapper className="py-6">
            <div className="mb-6 space-y-1 text-left">
                <h1 className="font-heading text-3xl font-bold text-foreground">
                    Add test cases
                </h1>
                <p className="text-sm text-muted-foreground">
                    {session
                        ? `${session.signature.inputs.length} input${session.signature.inputs.length > 1 ? 's' : ''} · output: ${session.signature.output} · ${session.testCount} test cases. `
                        : ''}
                    Nothing goes live until every test case is saved and you
                    publish them together.
                </p>
            </div>

            {loading ? (
                <Spinner className="text-primary" />
            ) : error ? (
                <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-left">
                    <AlertTriangle
                        size={20}
                        className="mt-0.5 shrink-0 text-destructive"
                    />
                    <div className="space-y-3">
                        <p className="text-sm text-foreground">
                            {error.message}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => refetch()}
                        >
                            Try again
                        </Button>
                    </div>
                </div>
            ) : !session ? (
                <div className="rounded-lg border border-border bg-card p-4 text-left">
                    <p className="font-semibold text-foreground">
                        No open test session
                    </p>
                    <p className="text-sm text-muted-foreground">
                        This question has no open session. It may have been
                        published, discarded or expired after 24 hours. Start a
                        new one from the coding question.
                    </p>
                </div>
            ) : (
                renderSession()
            )}
        </MaxWidthWrapper>
    )
}
