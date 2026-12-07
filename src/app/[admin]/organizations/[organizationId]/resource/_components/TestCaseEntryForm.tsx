'use client'

import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { getPlaceholder } from '@/utils/admin'
import { TEST_FIELD_NOTE_LABELS } from '@/utils/adminConstants'
import TestValueInput from './TestValueInput'
import { TestCaseEntryFormProps } from './adminResourceComponentType'

/**
 * The fields of one test case: a box per input (in order), then the expected
 * output. Each value goes in its own box; lists and objects are written as JSON.
 * Very long values are shown shortened (see TestValueInput).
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
            label: `Input ${index + 1}: ${input.name}`,
            type: input.type,
        })),
        { label: 'Expected output', type: outputType },
    ]

    return (
        <div className="space-y-4">
            {fields.map((field, index) => {
                const fieldId = `${idPrefix}-${index}`
                const errorId = `${fieldId}-error`
                const error = fieldErrors[index]
                const note = fieldNotes?.[index] ?? null

                return (
                    <div key={fieldId} className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <Label htmlFor={fieldId} className="font-semibold">
                                {field.label}
                            </Label>
                            <Badge variant="outline" className="font-mono text-xs">
                                {field.type}
                            </Badge>
                            {note === 'prefilled' && (
                                <span className="text-xs text-muted-foreground">
                                    {TEST_FIELD_NOTE_LABELS.PREFILLED}
                                </span>
                            )}
                            {note === 'new' && (
                                <span className="text-xs font-medium text-warning">
                                    {TEST_FIELD_NOTE_LABELS.NEW}
                                </span>
                            )}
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
                                'min-h-[72px] font-mono text-sm',
                                // A new or changed field gets a distinct background, so it is clear a new value is needed.
                                note === 'new' && 'border-warning bg-warning/10',
                                error && 'border-destructive'
                            )}
                        />
                        {error && (
                            <p id={errorId} className="text-sm text-destructive">
                                {error}
                            </p>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
