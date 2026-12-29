'use client'

import { ClipboardEvent, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
    LARGE_VALUE_PREVIEW_CHARS,
    TEST_VALUE_CHECK_DELAY_MS,
} from '@/utils/adminConstants'
import { normalizeLineBreaks } from '@/utils/common'
import { getLargeValueNote } from '@/utils/codingQuestion'
import { TestValueInputProps } from './adminResourceComponentType'
import { TEST_NOTE_CLASS } from './testCaseStyles'

/**
 * The box for one test case value.
 *
 * A value longer than LARGE_VALUE_PREVIEW_CHARS (for example a pasted file of
 * several MB) is not put in the box in full, because that makes the page slow.
 * Only its start is shown, the box becomes read-only, and the full value is
 * kept and saved. The admin clears it before entering a different value.
 *
 * The value is checked against its type shortly after it changes (typing,
 * pasting, loading) and when the box loses focus, like the prototype, so a
 * wrong value is shown before Save is clicked.
 */
export default function TestValueInput({
    id,
    value,
    placeholder,
    onChange,
    onCheck,
    disabled,
    invalid,
    errorId,
    className,
}: TestValueInputProps) {
    const isLarge = value.length > LARGE_VALUE_PREVIEW_CHARS
    const noteId = `${id}-note`
    const describedBy = [errorId, isLarge ? noteId : null].filter(Boolean).join(' ')

    // Kept in a ref so a new function from the parent does not restart the timer.
    const onCheckRef = useRef(onCheck)
    onCheckRef.current = onCheck

    // Check the value once it stops changing for a moment. A newer value
    // cancels the pending check, so only the latest value is checked.
    useEffect(() => {
        if (!value) return
        const timer = setTimeout(
            () => onCheckRef.current?.(value),
            TEST_VALUE_CHECK_DELAY_MS
        )
        return () => clearTimeout(timer)
    }, [value])

    // A long paste replaces the whole value (as in the prototype), so it is
    // never mixed with text already in the box. It is kept straight away,
    // without going through the box (the check above then runs on it). Short
    // pastes work as usual.
    const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
        if (isLarge || disabled) return
        const pasted = event.clipboardData.getData('text')
        if (pasted.length > LARGE_VALUE_PREVIEW_CHARS) {
            event.preventDefault()
            onChange(normalizeLineBreaks(pasted))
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
                onBlur={() => onCheck?.(value)}
                readOnly={isLarge}
                placeholder={placeholder}
                spellCheck={false}
                disabled={disabled}
                aria-invalid={invalid}
                aria-describedby={describedBy || undefined}
                className={cn(className, isLarge && 'bg-muted')}
            />
            {isLarge && (
                <p id={noteId} className={TEST_NOTE_CLASS}>
                    {getLargeValueNote(value.length)}
                </p>
            )}
            {/* Like the design, every box has a Clear button under it. */}
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 bg-card px-3 text-[13px]"
                    onClick={() => onChange('')}
                    disabled={disabled || value === ''}
                >
                    Clear
                </Button>
            </div>
        </div>
    )
}
