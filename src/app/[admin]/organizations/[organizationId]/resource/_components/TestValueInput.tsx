'use client'

import { ClipboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { LARGE_VALUE_PREVIEW_CHARS } from '@/utils/adminConstants'
import { normalizeLineBreaks } from '@/utils/common'
import { getLargeValueNote } from '@/utils/codingQuestion'
import { TestValueInputProps } from './adminResourceComponentType'

/**
 * The box for one test case value.
 *
 * A value longer than LARGE_VALUE_PREVIEW_CHARS (for example a pasted file of
 * several MB) is not put in the box in full, because that makes the page slow.
 * Only its start is shown, the box becomes read-only, and the full value is
 * kept and saved. The admin clears it before entering a different value.
 */
export default function TestValueInput({
    id,
    value,
    placeholder,
    onChange,
    disabled,
    invalid,
    errorId,
    className,
}: TestValueInputProps) {
    const isLarge = value.length > LARGE_VALUE_PREVIEW_CHARS
    const noteId = `${id}-note`
    const describedBy = [errorId, isLarge ? noteId : null].filter(Boolean).join(' ')

    // A long paste is kept as the value straight away, without going through
    // the box. It is inserted where the cursor is, like a normal paste.
    const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
        if (isLarge || disabled) return
        const pasted = event.clipboardData.getData('text')
        const box = event.currentTarget
        const next =
            value.slice(0, box.selectionStart) + pasted + value.slice(box.selectionEnd)
        if (next.length > LARGE_VALUE_PREVIEW_CHARS) {
            event.preventDefault()
            onChange(normalizeLineBreaks(next))
        }
    }

    return (
        <div className="space-y-1.5">
            <Textarea
                id={id}
                value={isLarge ? value.slice(0, LARGE_VALUE_PREVIEW_CHARS) : value}
                onChange={(event) => {
                    if (!isLarge) onChange(event.target.value)
                }}
                onPaste={handlePaste}
                readOnly={isLarge}
                placeholder={placeholder}
                spellCheck={false}
                disabled={disabled}
                aria-invalid={invalid}
                aria-describedby={describedBy || undefined}
                className={cn(className, isLarge && 'bg-muted')}
            />
            {isLarge && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p id={noteId} className="text-xs text-muted-foreground">
                        {getLargeValueNote(value.length)}
                    </p>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onChange('')}
                        disabled={disabled}
                    >
                        Clear
                    </Button>
                </div>
            )}
        </div>
    )
}
