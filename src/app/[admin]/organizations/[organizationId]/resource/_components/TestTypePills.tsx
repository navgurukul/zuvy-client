'use client'

import { cn } from '@/lib/utils'
import { TEST_PILL_CLASS } from './testCaseStyles'

/**
 * The row of small tags above the test case fields, like the design:
 * "Input 1: int", "Input 2: str", "Output: bool". A changed type can be marked
 * (yellow) with a short note, e.g. "(new)".
 */
export default function TestTypePills({
    inputs,
    outputType,
    changedNotes,
}: {
    inputs: ReadonlyArray<{ type: string }>
    outputType: string
    /** Optional notes by field index (inputs first, then the output); a field with a note is marked as changed. */
    changedNotes?: Record<number, string>
}) {
    const fields = [
        ...inputs.map((input, index) => ({ label: `Input ${index + 1}`, type: input.type })),
        { label: 'Output', type: outputType },
    ]

    return (
        <div className="mb-1.5 flex flex-wrap gap-1.5" aria-label="Data types">
            {fields.map((field, index) => {
                const note = changedNotes?.[index]
                return (
                    <span
                        key={field.label}
                        className={cn(
                            TEST_PILL_CLASS,
                            note !== undefined &&
                                'bg-warning-light text-warning-foreground dark:text-warning-foreground'
                        )}
                    >
                        {field.label}: {field.type}
                        {note ? ` ${note}` : ''}
                    </span>
                )
            })}
        </div>
    )
}
