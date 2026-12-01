'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import type { AdminSessionCancellationAskedBy } from '@/app/[admin]/hooks/useAdminCancelMentorSession'

type AskedBy = AdminSessionCancellationAskedBy

const ASKED_BY_LABEL: Record<AskedBy, string> = {
    student: 'the student',
    mentor: 'the mentor',
    ops: 'Ops',
}

export type CancelSessionDetails = {
    bookingId: number
    mentor: string
    student: string
    slotStart: string
    slotEnd: string
    courseName?: string
    batchName?: string | null
    creditsLeft?: number
    creditsAssigned?: number
}

type Props = {
    open: boolean
    session: CancelSessionDetails | null
    submitting?: boolean
    error?: string | null
    variant?: 'default' | 'session-panel'
    onOpenChange: (open: boolean) => void
    onConfirm: (
        bookingId: number,
        askedBy: AskedBy,
        cancellationCategory: string,
        reason: string
    ) => Promise<void>
}

export function CancelMentorSessionDialog({
    open,
    session,
    submitting = false,
    error,
    variant = 'default',
    onOpenChange,
    onConfirm,
}: Props) {
    const [askedBy, setAskedBy] = useState('')
    const [cancellationCategory, setCancellationCategory] = useState('')
    const [note, setNote] = useState('')
    const [validationError, setValidationError] = useState('')

    useEffect(() => {
        if (!open) return
        setAskedBy('')
        setCancellationCategory('')
        setNote('')
        setValidationError('')
    }, [open, session?.bookingId])

    if (!session) return null

    const isPanelVariant = variant === 'session-panel'
    const start = new Date(session.slotStart)
    const end = new Date(session.slotEnd)
    const dateLabel = new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    }).format(start)
    const timeLabel = `${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(start)}–${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(end)}`
    const hoursUntilSession = Math.ceil(
        (start.getTime() - Date.now()) / 3_600_000
    )
    const creditsAfterCancellation = Math.min(
        session.creditsAssigned ?? 0,
        (session.creditsLeft ?? 0) + 1
    )

    const submit = async () => {
        if (!askedBy || !cancellationCategory) {
            setValidationError('Choose who asked and a cancellation category.')
            return
        }
        if (note.trim().length < 10) {
            setValidationError('Add a note with at least 10 characters.')
            return
        }

        setValidationError('')
        await onConfirm(
            session.bookingId,
            askedBy as AskedBy,
            cancellationCategory,
            note.trim()
        )
    }

    if (isPanelVariant) {
        return (
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-w-[700px] gap-0 rounded-lg border border-destructive/40 bg-card p-4 text-foreground shadow-xl sm:max-w-[700px]">
                    <div className="mb-2 text-end font-semibold text-muted-foreground">
                        <span className="rounded-full bg-warning/15 px-2 py-1 normal-case tracking-normal text-warning-dark">
                            ●{' '}
                            {hoursUntilSession > 0
                                ? `In ${hoursUntilSession} hour${hoursUntilSession === 1 ? '' : 's'}`
                                : 'Session started'}
                        </span>
                    </div>
                    <DialogTitle className="text-base text-start font-semibold">
                        Cancel this session?
                    </DialogTitle>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] text-start">
                        <div className="rounded-md border border-border px-3 py-2">
                            <span className="block text-[9px] font-semibold text-muted-foreground">
                                MENTOR
                            </span>
                            <span className="font-semibold text-sm">
                                {session.mentor}
                            </span>
                        </div>
                        <div className="rounded-md border border-border px-3 py-2">
                            <span className="block text-[9px] font-semibold text-muted-foreground">
                                STUDENT
                            </span>
                            <span className="font-semibold text-sm">
                                {session.student}
                            </span>
                            {session.creditsLeft != null && (
                                <span className="ml-1 text-muted-foreground text-sm">
                                    · {session.creditsLeft} of{' '}
                                    {session.creditsAssigned ??
                                        session.creditsLeft}{' '}
                                    credits left
                                </span>
                            )}
                        </div>
                        <div className="col-span-2 text-sm text-foreground/80 rounded-md border border-border px-3 py-2">
                            {[
                                session.courseName,
                                session.batchName,
                                `${dateLabel} · ${timeLabel}${hoursUntilSession > 0 ? ` (in ${hoursUntilSession} hours)` : ''}`,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </div>
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-start font-medium">
                        <p className='text-sm'>
                            Who asked?{' '}
                            <span className="text-destructive">*</span>
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                            <label className="flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-normal">
                                <input
                                    type="radio"
                                    className="accent-primary"
                                    name="askedBy"
                                    value="mentor"
                                    checked={askedBy === 'mentor'}
                                    onChange={(event) =>
                                        setAskedBy(event.target.value)
                                    }
                                />
                                Mentor asked
                            </label>
                            <label className="flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-normal">
                                <input
                                    type="radio"
                                    className="accent-primary"
                                    name="askedBy"
                                    value="student"
                                    checked={askedBy === 'student'}
                                    onChange={(event) =>
                                        setAskedBy(event.target.value)
                                    }
                                />
                                Student asked
                            </label>
                            <label className="flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-normal">
                                <input
                                    type="radio"
                                    className="accent-primary"
                                    name="askedBy"
                                    value="ops"
                                    checked={askedBy === 'ops'}
                                    onChange={(event) =>
                                        setAskedBy(event.target.value)
                                    }
                                />
                                Ops decision
                            </label>
                        </div>
                    </div>

                    <label className="mt-3 space-y-1 text-sm text-start font-medium">
                        Reason <span className="text-destructive">*</span>
                        <Select
                            value={cancellationCategory}
                            onValueChange={setCancellationCategory}
                        >
                            <SelectTrigger className="h-9 text-xs font-normal">
                                <SelectValue placeholder="Choose a reason" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Emergency">
                                    Emergency
                                </SelectItem>
                                <SelectItem value="Illness">Illness</SelectItem>
                                <SelectItem value="Technical issues">
                                    Technical issues
                                </SelectItem>
                                <SelectItem value="Schedule class">
                                    Schedule class
                                </SelectItem>
                                <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </label>

                    <label className="mt-3 space-y-1 text-sm text-start font-medium">
                        Note, shown to the mentor and the student{' '}
                        <span className="text-destructive">*</span>
                        <textarea
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder="The mentor has a family emergency and can't take this session."
                            className="min-h-[68px] w-full rounded-md border border-border bg-background p-3 text-xs font-normal outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        />
                    </label>
                    <p className="mt-1 text-[11px] text-start text-muted-foreground">
                        Minimum 10 characters.
                    </p>

                    <div className="mt-3 rounded-md bg-success/10 px-3 py-3 text-xs text-start leading-[18px] text-foreground">
                        <p className="font-semibold">What happens</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4">
                            <li>
                                {session.student} gets the credit back (
                                {creditsAfterCancellation} of{' '}
                                {session.creditsAssigned ??
                                    creditsAfterCancellation}
                                ) and can book again straight away.
                            </li>
                            <li>
                                {session.mentor} and {session.student} are both
                                told, with your note.
                            </li>
                            <li>
                                The slot closes if it starts in under 24 hours;
                                otherwise it reopens for other students.
                            </li>
                            <li>
                                The session is marked cancelled by Ops
                                {askedBy && askedBy !== 'ops'
                                    ? `, at ${ASKED_BY_LABEL[askedBy as AskedBy] ?? 'the selected person'}'s request`
                                    : ''}
                                .
                            </li>
                        </ul>
                    </div>

                    {(validationError || error) && (
                        <p
                            role="alert"
                            className="mt-2 text-xs text-destructive"
                        >
                            {validationError || error}
                        </p>
                    )}
                    <div className="mt-3 flex justify-end gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={submitting}
                            onClick={() => onOpenChange(false)}
                            className="h-9 border-border bg-background px-3 text-xs"
                        >
                            Keep session
                        </Button>
                        <Button
                            type="button"
                            disabled={submitting}
                            onClick={() => void submit()}
                            className="h-9 bg-destructive px-3 text-xs text-destructive-foreground hover:bg-destructive-dark"
                        >
                            {submitting ? 'Cancelling…' : 'Cancel session'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        )
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[468px] gap-0 rounded-lg border-border bg-background p-5 text-foreground shadow-xl sm:max-w-[468px]">
                <DialogTitle className="text-base text-start font-semibold">
                    Cancel this session?
                </DialogTitle>
                <p className="mt-2 text-xs text-start text-muted-foreground">
                    {session.mentor} and {session.student} · {dateLabel},{' '}
                    {timeLabel}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-xs text-start font-medium">
                        Who asked? <span className="text-destructive">*</span>
                        <Select value={askedBy} onValueChange={setAskedBy}>
                            <SelectTrigger className="h-9 text-xs font-normal">
                                <SelectValue placeholder="Choose" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="student">
                                    Student asked
                                </SelectItem>
                                <SelectItem value="mentor">
                                    Mentor asked
                                </SelectItem>
                                <SelectItem value="ops">
                                    Ops decision
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    </label>
                    <label className="space-y-1 text-xs text-start font-medium">
                        Reason <span className="text-destructive">*</span>
                        <Select
                            value={cancellationCategory}
                            onValueChange={setCancellationCategory}
                        >
                            <SelectTrigger className="h-9 text-xs font-normal">
                                <SelectValue placeholder="Choose a reason" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Emergency">
                                    Emergency
                                </SelectItem>
                                <SelectItem value="Illness">Illness</SelectItem>
                                <SelectItem value="Technical issues">
                                    Technical issues
                                </SelectItem>
                                <SelectItem value="Schedule class">
                                    Schedule class
                                </SelectItem>
                                <SelectItem value="Other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </label>
                </div>

                <label className="mt-3 space-y-1 text-xs text-start font-medium">
                    Note, shown to the mentor and the student{' '}
                    <span className="text-destructive">*</span>
                    <textarea
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="The mentor has a family emergency and can't take this session."
                        className="min-h-[68px] w-full rounded-md border border-border bg-background p-3 text-xs font-normal outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <p className="mt-1 text-[11px] text-start text-muted-foreground">
                    Minimum 10 characters.
                </p>

                <div className="mt-3 rounded-md bg-success/10 px-3 py-3 text-xs leading-[18px] text-foreground">
                    The student gets the credit back and can book again straight
                    away. Both are told, with your note. The slot reopens, so
                    other students can book it.
                </div>
                {(validationError || error) && (
                    <p role="alert" className="mt-2 text-xs text-destructive">
                        {validationError || error}
                    </p>
                )}
                <div className="mt-3 flex justify-end gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => onOpenChange(false)}
                        className="h-9 border-border bg-background px-3 text-xs"
                    >
                        Keep session
                    </Button>
                    <Button
                        type="button"
                        disabled={submitting}
                        onClick={() => void submit()}
                        className="h-9 bg-destructive px-3 text-xs text-destructive-foreground hover:bg-destructive-dark"
                    >
                        {submitting ? 'Cancelling…' : 'Cancel session'}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
