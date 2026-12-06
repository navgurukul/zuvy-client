'use client'

import { cn } from '@/lib/utils'
import {
    SIZE_METER_WARNING_RATIO,
    TEST_CASE_SIZE_LIMITS,
} from '@/utils/adminConstants'
import { formatBytes } from '@/utils/common'
import { TestSizeMetersProps } from './adminResourceComponentType'

/** One bar: the primary colour when fine, amber near the limit, red above it. */
function SizeMeter({
    label,
    used,
    limit,
}: {
    label: string
    used: number
    limit: number
}) {
    const ratio = used / limit
    const isOver = used > limit
    const isNear = !isOver && ratio >= SIZE_METER_WARNING_RATIO

    return (
        <div className="space-y-1">
            <div
                className={cn(
                    'flex justify-between gap-2 text-xs text-muted-foreground',
                    isOver && 'font-semibold text-destructive'
                )}
            >
                <span>{label}</span>
                <span className="whitespace-nowrap">
                    {formatBytes(used)} of {formatBytes(limit)}
                </span>
            </div>
            <div
                role="meter"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={limit}
                aria-valuenow={Math.min(used, limit)}
                className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
                <div
                    className={cn(
                        'h-full rounded-full bg-primary transition-all',
                        isNear && 'bg-warning',
                        isOver && 'bg-destructive'
                    )}
                    style={{ width: `${Math.min(100, ratio * 100)}%` }}
                />
            </div>
        </div>
    )
}

/**
 * How much of each size limit the test case being edited uses: its inputs,
 * its expected output, and all test cases together. Updates while typing.
 */
export default function TestSizeMeters({ sizes }: TestSizeMetersProps) {
    return (
        <div className="grid gap-3 sm:grid-cols-3">
            <SizeMeter
                label="Inputs of this test case"
                used={sizes.inBytes}
                limit={TEST_CASE_SIZE_LIMITS.INPUT_BYTES}
            />
            <SizeMeter
                label="Expected output"
                used={sizes.outBytes}
                limit={TEST_CASE_SIZE_LIMITS.OUTPUT_BYTES}
            />
            <SizeMeter
                label="All test cases together"
                used={sizes.totalBytes}
                limit={TEST_CASE_SIZE_LIMITS.TOTAL_BYTES}
            />
        </div>
    )
}
