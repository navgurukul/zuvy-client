'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { ExternalLink, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/use-toast'
import { cn } from '@/lib/utils'
import { useOpenTestUpload } from '@/app/[admin]/hooks/useOpenTestUpload'
import {
    MAX_TEST_CASES,
    TEST_CASES_MESSAGE_TYPES,
    TEST_UPLOAD_START_FROM,
} from '@/utils/adminConstants'
import {
    getLiveTestChangeErrorMessage,
    getMoreTestsError,
    getTestCasesPagePath,
    getTestCasesWindowName,
    isLiveTestsOutOfDate,
    releaseTestCasesTab,
    reserveTestCasesTab,
    sanitizeMoreTestsInput,
    showTestCasesTab,
} from '@/utils/codingQuestion'
import { AddMoreTestCasesProps } from './adminResourceComponentType'
import { TEST_FIELD_LABEL_CLASS } from './testCaseStyles'

/**
 * "How many more test cases?" in the Saved test cases card of the edit dialog.
 *
 * The admin types a number and clicks "Add N more test cases". A test session
 * opens with the live test cases already in it (same inputs and types), and
 * the test-case tab opens on the first new one. The live test cases do not
 * change until that session is published.
 *
 * Hidden once all MAX_TEST_CASES test cases are saved.
 */
export default function AddMoreTestCases({
    questionId,
    activeSet,
    blockedReason,
    onOpened,
    onOutOfDate,
    postMessage,
}: AddMoreTestCasesProps) {
    // `admin` is the role segment of the URL ([admin] folder), e.g. "admin".
    const { admin: roleSegment, organizationId } = useParams()
    const testCasesUrl = getTestCasesPagePath(
        String(roleSegment),
        Number(organizationId),
        questionId
    )
    const { openTestUpload, loading: opening } = useOpenTestUpload()

    const [moreCount, setMoreCount] = useState('')
    // True when the browser blocked the new tab; a plain link is shown.
    const [isTabBlocked, setIsTabBlocked] = useState(false)

    const savedCount = activeSet.testCount
    const maxMore = MAX_TEST_CASES - savedCount

    if (maxMore <= 0) {
        return (
            <p className="mt-4 text-xs text-muted-foreground">
                All {MAX_TEST_CASES} test cases are added.
            </p>
        )
    }

    const error = getMoreTestsError(moreCount, savedCount)
    const count = Number(moreCount)
    const isValid = moreCount !== '' && !error
    const isDisabled = Boolean(blockedReason) || opening

    const handleAdd = async () => {
        if (!isValid || isDisabled) return
        // Reserve the tab now, while this still counts as a click (see reserveTestCasesTab).
        const tab = reserveTestCasesTab(questionId)

        const result = await openTestUpload(questionId, {
            inputs: activeSet.signature.inputs,
            output: activeSet.signature.output,
            testCount: savedCount + count,
            baseVersion: activeSet.version,
            // Start from a copy of the live test cases, so only the new ones are entered.
            startFrom: TEST_UPLOAD_START_FROM.ACTIVE,
        })

        if (result.status === 'opened') {
            postMessage(TEST_CASES_MESSAGE_TYPES.SESSION_OPENED, result.session.uploadId)
            if (tab) {
                showTestCasesTab(tab, testCasesUrl)
                setIsTabBlocked(false)
            } else {
                setIsTabBlocked(true)
            }
            toast.success({
                title: 'Test session opened',
                description: tab
                    ? `Add the ${count} new test case${count > 1 ? 's' : ''} in the test-case tab and publish. The current test cases stay live until then.`
                    : 'Your browser blocked the new tab. Use "Resume in new tab" to open it.',
            })
            setMoreCount('')
            onOpened()
            return
        }

        releaseTestCasesTab(tab)
        if (result.status === 'in-progress') {
            toast.error({
                title: 'A test session is already open',
                description: 'Publish or discard it first, then try again.',
            })
            onOutOfDate()
            return
        }
        toast.error({
            title: 'Could not start adding test cases',
            description: getLiveTestChangeErrorMessage(result.error),
        })
        if (isLiveTestsOutOfDate(result.error)) onOutOfDate()
    }

    return (
        <div className="mt-5">
            <div className="flex flex-wrap items-end gap-3">
                <div className="w-full sm:w-[220px]">
                    <label
                        htmlFor="more-test-count"
                        className={cn(TEST_FIELD_LABEL_CLASS, 'block')}
                    >
                        How many more test cases?
                    </label>
                    <Input
                        id="more-test-count"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={2}
                        placeholder="e.g. 5"
                        className="h-11 rounded-[10px] bg-card"
                        value={moreCount}
                        disabled={isDisabled}
                        aria-invalid={Boolean(error)}
                        aria-describedby="more-test-count-help"
                        onChange={(event) =>
                            setMoreCount(sanitizeMoreTestsInput(event.target.value))
                        }
                        onKeyDown={(event) => {
                            // Enter adds them, but must not submit the dialog's form.
                            if (event.key === 'Enter') {
                                event.preventDefault()
                                handleAdd()
                            }
                        }}
                    />
                </div>
                <Button
                    type="button"
                    className="h-11 gap-2 rounded-[10px] px-[18px] font-semibold"
                    disabled={isDisabled || !isValid}
                    onClick={handleAdd}
                >
                    <Plus size={16} aria-hidden="true" />
                    {opening
                        ? 'Opening...'
                        : isValid
                          ? `Add ${count} more test case${count > 1 ? 's' : ''}`
                          : 'Add more test cases'}
                </Button>
            </div>

            <div id="more-test-count-help" className="mt-2 space-y-1">
                {error && <p className="text-xs text-destructive">{error}</p>}
                <p className="text-xs text-muted-foreground">
                    {blockedReason ??
                        `${savedCount} saved so far. You can add up to ${maxMore} more. Opens a new tab where you add one test case at a time.`}
                </p>
            </div>

            {isTabBlocked && (
                <p className="mt-2 text-sm text-muted-foreground">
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
    )
}
