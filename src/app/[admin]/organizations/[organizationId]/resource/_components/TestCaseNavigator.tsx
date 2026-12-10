'use client'

import { Check, Circle, PenLine } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getTestCaseName } from '@/utils/codingQuestion'
import { TestCaseNavigatorProps } from './adminResourceComponentType'

const STATUS_LABELS = {
    saved: 'Saved',
    changed: 'Changed since it was saved. Save it again.',
    unsaved: 'Not saved yet',
} as const

/**
 * A row of numbered buttons, one per test case, showing which are saved.
 * The admin can go back to any test case, but can only go ahead once every
 * earlier test case is saved.
 */
export default function TestCaseNavigator({
    testCount,
    currentTest,
    getStatus,
    canOpen,
    onOpen,
    disabled,
}: TestCaseNavigatorProps) {
    return (
        <nav aria-label="Test cases" className="flex flex-wrap gap-1.5">
            {Array.from({ length: testCount }, (_, index) => {
                const testNumber = index + 1
                const status = getStatus(testNumber)
                const isCurrent = testNumber === currentTest
                const isOpenable = canOpen(testNumber)
                const StatusIcon =
                    status === 'saved'
                        ? Check
                        : status === 'changed'
                          ? PenLine
                          : Circle

                return (
                    <button
                        key={testNumber}
                        type="button"
                        onClick={() => onOpen(testNumber)}
                        disabled={disabled || !isOpenable}
                        aria-current={isCurrent ? 'step' : undefined}
                        title={
                            isOpenable
                                ? STATUS_LABELS[status]
                                : 'Save the earlier test cases first'
                        }
                        // Round chips like the design: green when saved, yellow
                        // otherwise, and an outline around the one being edited.
                        className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs transition-colors',
                            'disabled:cursor-not-allowed disabled:opacity-45',
                            status === 'saved'
                                ? 'bg-primary-light text-primary dark:text-foreground'
                                : 'bg-warning-light text-warning-foreground',
                            isCurrent && 'ring-2 ring-primary'
                        )}
                    >
                        {getTestCaseName(testNumber)}
                        <StatusIcon size={14} aria-hidden="true" />
                        <span className="sr-only">{STATUS_LABELS[status]}</span>
                    </button>
                )
            })}
        </nav>
    )
}
