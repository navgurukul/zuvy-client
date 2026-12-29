'use client'

import { useRef } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { getPlaceholder } from '@/utils/admin'
import { TEST_FIELD_NOTE_LABELS } from '@/utils/adminConstants'
import { getTestValueBytes } from '@/utils/codingQuestion'
import { formatBytes } from '@/utils/common'
import TestValueInput from './TestValueInput'
import { TestCaseEntryFormProps } from './adminResourceComponentType'

/**
 * The fields of one test case: a box per input (in order), then the expected
 * output, laid out like the design. Each field shows its label, its data type
 * and its size as saved. Each value goes in its own box; lists and objects are
 * written as JSON. Very long values are shown shortened (see TestValueInput).
 *
 * A field that needs a new value (its type changed) is highlighted in yellow
 * with a "new value needed" tag; a prefilled one gets a grey tag.
 */
export default function TestCaseEntryForm({
    inputs,
    outputType,
    values,
    fieldErrors,
    onChange,
    onCheck,
    disabled,
    fieldNotes,
    idPrefix = 'test-case-field',
}: TestCaseEntryFormProps) {
    const fields = [
        ...inputs.map((input, index) => ({
            label: `Input ${index + 1}`,
            name: input.name as string | null,
            type: input.type,
        })),
        { label: 'Expected output', name: null, type: outputType },
    ]

    // Each field's size is remembered, so a very large value is only measured
    // again when it changes, not on every key press in another field.
    const sizeCacheRef = useRef<Array<{ type: string; value: string; bytes: number }>>([])
    const fieldBytes = fields.map((field, index) => {
        const value = values[index] ?? ''
        const cached = sizeCacheRef.current[index]
        if (cached && cached.type === field.type && cached.value === value) {
            return cached.bytes
        }
        const bytes = value ? getTestValueBytes(field.type, value) : 0
        sizeCacheRef.current[index] = { type: field.type, value, bytes }
        return bytes
    })

    return (
        <div className="space-y-[18px] pt-[18px]">
            {fields.map((field, index) => {
                const fieldId = `${idPrefix}-${index}`
                const errorId = `${fieldId}-error`
                const error = fieldErrors[index]
                const note = fieldNotes?.[index] ?? null
                const needsValue = note === 'new'

                return (
                    <div
                        key={fieldId}
                        className={cn(
                            'space-y-1.5',
                            needsValue &&
                                'rounded-xl border border-l-[5px] border-warning bg-warning-light px-3.5 pb-3.5 pt-3'
                        )}
                    >
                        <div className="flex flex-wrap items-baseline gap-2.5">
                            <Label htmlFor={fieldId} className="text-sm font-bold">
                                {field.label}
                            </Label>
                            {field.name && (
                                <span className="font-mono text-xs text-muted-foreground">
                                    {field.name}
                                </span>
                            )}
                            <span className="font-mono text-xs text-muted-foreground">
                                {field.type}
                            </span>
                            {note === 'prefilled' && (
                                <span className="rounded-full bg-muted px-2 py-px text-[11px] text-muted-foreground">
                                    {TEST_FIELD_NOTE_LABELS.PREFILLED}
                                </span>
                            )}
                            {needsValue && (
                                <span className="rounded-full bg-warning px-2 py-px text-[11px] font-semibold text-warning-foreground">
                                    {TEST_FIELD_NOTE_LABELS.NEW}
                                </span>
                            )}
                            <span className="ml-auto text-xs text-muted-foreground">
                                {fieldBytes[index] > 0 ? formatBytes(fieldBytes[index]) : ''}
                            </span>
                        </div>
                        <TestValueInput
                            id={fieldId}
                            value={values[index] ?? ''}
                            onChange={(value) => onChange(index, value)}
                            onCheck={onCheck && ((value) => onCheck(index, value))}
                            placeholder={getPlaceholder(field.type)}
                            disabled={disabled}
                            invalid={Boolean(error)}
                            errorId={error ? errorId : undefined}
                            className={cn(
                                'min-h-[110px] rounded-[10px] bg-card font-mono text-[13px] leading-normal',
                                needsValue && 'border-warning',
                                error && 'border-destructive'
                            )}
                        />
                        {error && (
                            <p id={errorId} className="text-xs text-destructive">
                                {error}
                            </p>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
