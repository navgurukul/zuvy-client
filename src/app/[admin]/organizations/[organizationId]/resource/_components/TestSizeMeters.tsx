'use client'

import { cn } from '@/lib/utils'
import {
    SIZE_METER_WARNING_RATIO,
    TEST_CASE_SIZE_LIMITS,
} from '@/utils/adminConstants'
import { formatBytes } from '@/utils/common'
import { TestSizeMetersProps } from './adminResourceComponentType'

/**
 * One bar, like the prototype's meters: the primary colour when fine, amber
 * near the limit, red above it. Shows "<used> of <limit>" in bytes, unless
 * `valueText` is given (for example "3 of 20" for a count). `showLevels: false`
 * keeps the bar in the primary colour (a count is never "too full").
 */
export function SizeMeter({
    label,
    used,
    limit,
    valueText,
    showLevels = true,
}: {
    label: string
    used: number
    limit: number
    valueText?: string
    showLevels?: boolean
}) {
    const ratio = limit > 0 ? used / limit : 0
    const isOver = showLevels && used > limit
    const isNear = showLevels && !isOver && ratio >= SIZE_METER_WARNING_RATIO

    return (
        <div className="space-y-1">
            <div
                className={cn(
                    'flex justify-between gap-2.5 text-xs text-muted-foreground',
                    isOver && 'font-semibold text-destructive'
                )}
            >
                <span>{label}</span>
                <span className="whitespace-nowrap">
                    {valueText ?? `${formatBytes(used)} of ${formatBytes(limit)}`}
                </span>
            </div>
            <div
                role="meter"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={limit}
                aria-valuenow={Math.min(used, limit)}
                aria-valuetext={valueText}
                className="h-2 overflow-hidden rounded-full bg-card"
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
        <div className="grid gap-2 md:grid-cols-3 md:gap-6">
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
