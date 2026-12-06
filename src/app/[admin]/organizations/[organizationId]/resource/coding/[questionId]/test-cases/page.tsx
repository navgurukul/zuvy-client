'use client'

import { useEffect } from 'react'
import { useParams } from 'next/navigation'
import { AlertTriangle } from 'lucide-react'
import MaxWidthWrapper from '@/components/MaxWidthWrapper'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { useOpenTestUploadSession } from '@/app/[admin]/hooks/useOpenTestUploadSession'
import { useTestCasesChannel } from '@/app/[admin]/hooks/useTestCasesChannel'
import { TEST_CASES_MESSAGE_TYPES } from '@/utils/adminConstants'
import { formatTestUploadExpiry } from '@/utils/codingQuestion'

/**
 * The separate page (opened in its own tab) where an admin adds a coding
 * question's test cases. It always loads the open session from the server, so
 * it works after a refresh or when the tab is reopened.
 */
export default function CodingTestCasesPage() {
    const { questionId: questionIdParam } = useParams()
    const questionId = Number(questionIdParam)
    const { session, loading, error, refetch } =
        useOpenTestUploadSession(questionId)

    // Another tab opened or replaced this question's session: reload it.
    const { postMessage } = useTestCasesChannel(questionId, (message) => {
        if (
            message.type === TEST_CASES_MESSAGE_TYPES.SESSION_OPENED ||
            message.type === TEST_CASES_MESSAGE_TYPES.SESSION_REPLACED
        ) {
            refetch()
        }
    })

    // Tell the coding question tab that this tab closed. This is a best-effort
    // hint: `beforeunload` does not always run, so the other tab still checks the server.
    useEffect(() => {
        const handleTabClose = () =>
            postMessage(TEST_CASES_MESSAGE_TYPES.TAB_CLOSED, session?.uploadId)
        window.addEventListener('beforeunload', handleTabClose)
        return () => window.removeEventListener('beforeunload', handleTabClose)
    }, [postMessage, session?.uploadId])

    const savedCount = session?.testsUploaded ?? 0

    return (
        <MaxWidthWrapper className="py-6">
            <div className="text-left space-y-1 mb-6">
                <h1 className="font-heading font-bold text-3xl text-foreground">
                    Add test cases
                </h1>
                <p className="text-sm text-muted-foreground">
                    Add test cases one at a time. Nothing goes live until every
                    test case is saved and you publish them together.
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
                        <Button type="button" variant="outline" onClick={refetch}>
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
                <div className="space-y-4 rounded-lg border border-border bg-card p-4 text-left">
                    <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                            <span className="font-semibold text-foreground">
                                Test cases saved
                            </span>
                            <span className="text-muted-foreground">
                                {savedCount} of {session.testCount}
                            </span>
                        </div>
                        <Progress
                            value={(savedCount / session.testCount) * 100}
                        />
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                        <div>
                            <dt className="text-muted-foreground">Inputs</dt>
                            <dd className="text-foreground">
                                {session.signature.inputs
                                    .map((input) => `${input.name}: ${input.type}`)
                                    .join(', ')}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">Output</dt>
                            <dd className="text-foreground">
                                {session.signature.output}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-muted-foreground">
                                Session open until
                            </dt>
                            <dd className="text-foreground">
                                {formatTestUploadExpiry(session.expiresAt)}
                            </dd>
                        </div>
                    </dl>
                </div>
            )}
        </MaxWidthWrapper>
    )
}
