'use client'

import { useMemo } from 'react'
import {
    CalendarDays,
    Clock3,
    Copy,
    ExternalLink,
    Play,
    VideoOff,
    X,
    XCircle,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogTitle,
} from '@/components/ui/dialog'
import type { MentorSessionFeedback } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import type { MentorSessionTimelineEvent } from '@/app/[admin]/hooks/useMentorSessionDetails'
import type { RescheduleDecision } from '@/app/[admin]/hooks/useAdminAnswerReschedule'
import type { MentorshipBooking } from './columns'

type Props = {
    booking: MentorshipBooking | null
    /** Full history from GET /course-admin/mentor-sessions/:id; until it loads, a timeline is built from the row */
    timeline?: MentorSessionTimelineEvent[] | null
    open: boolean
    onOpenChange: (open: boolean) => void
    /** Left out for view-only users (Ops): no "Cancel session" */
    onCancel?: (booking: MentorshipBooking) => void
    /** Admin / Super Admin only: answer a pending reschedule request for the mentor */
    onAnswerReschedule?: (booking: MentorshipBooking, decision: RescheduleDecision) => void
    /** The answer being sent, if any */
    answeringReschedule?: RescheduleDecision | null
}

/** Design tokens for the panel (Session detail sheet) */
const MUTED = 'text-[#506259] dark:text-muted-foreground'
/** 12px semibold uppercase label (MENTOR, ASSIGNED, MENTOR → STUDENT, ...) */
const LABEL = `text-xs font-semibold uppercase tracking-[0.04em] ${MUTED}`
/** 15px semibold section title */
const SECTION_TITLE = 'text-start text-[15px] font-semibold text-foreground'

const WHO: Record<string, string> ={ student: 'the student', mentor: 'the mentor', ops: 'Ops', admin: 'Ops' }

/** Label and dot colour for one server timeline event */
function describeTimelineEvent({ event, metadata }: MentorSessionTimelineEvent): { label: string; tone: string } {
    switch (event) {
        case 'BOOKED': return { label: 'Booked by student', tone: 'bg-info' }
        case 'CONFIRMED': return { label: 'Booking confirmed', tone: 'bg-info' }
        case 'RESCHEDULE_REQUESTED': return { label: 'Reschedule requested by student', tone: 'bg-warning' }
        case 'RESCHEDULE_ACCEPTED': return { label: 'Reschedule accepted', tone: 'bg-warning' }
        case 'RESCHEDULE_DECLINED': return { label: 'Reschedule declined', tone: 'bg-muted-foreground' }
        case 'RESCHEDULE_EXPIRED': return { label: 'Reschedule request expired', tone: 'bg-muted-foreground' }
        case 'MEETING_STARTED': return { label: 'Meeting started', tone: 'bg-info' }
        case 'MEETING_ENDED': return { label: 'Meeting ended', tone: 'bg-muted-foreground' }
        case 'MENTOR_JOINED': return { label: 'Mentor joined', tone: 'bg-success' }
        case 'STUDENT_JOINED': return { label: 'Student joined', tone: 'bg-success' }
        case 'MENTOR_LEFT': return { label: 'Mentor left', tone: 'bg-muted-foreground' }
        case 'STUDENT_LEFT': return { label: 'Student left', tone: 'bg-muted-foreground' }
        case 'MENTOR_DID_NOT_JOIN': return { label: "Mentor didn't join", tone: 'bg-destructive' }
        case 'STUDENT_DID_NOT_JOIN': return { label: "Student didn't join", tone: 'bg-destructive' }
        case 'COMPLETED': return { label: 'Marked complete by mentor', tone: 'bg-success-dark' }
        case 'CREDIT_RETURNED': return { label: 'Credit returned to student', tone: 'bg-success' }
        case 'CANCELLED': {
            const by = metadata?.cancelledBy
            const asked = metadata?.askedBy && metadata.askedBy !== 'ops' ? WHO[metadata.askedBy] : null
            const label = by === 'admin' || by === 'ops'
                ? `Cancelled by Ops${asked ? `, at ${asked}'s request` : ''}`
                : `Cancelled${by ? ` by ${WHO[by] ?? by}` : ''}`
            return {
                label: metadata?.category ? `${label} · ${metadata.category}` : label,
                tone: 'bg-destructive',
            }
        }
        default: {
            const text = event.replaceAll('_', ' ').toLowerCase()
            return { label: text.charAt(0).toUpperCase() + text.slice(1), tone: 'bg-muted-foreground' }
        }
    }
}

const dateTime = (value?: string | null) =>
    value
        ? new Intl.DateTimeFormat(undefined, {
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
          }).format(new Date(value))
        : null
const fullDate = (value: string) =>
    new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(value))
const time = (value: string) =>
    new Intl.DateTimeFormat(undefined, {
        hour: 'numeric',
        minute: '2-digit',
    }).format(new Date(value))
const initials = (name: string) =>
    name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
const getYoutubeEmbedUrl = (value: string) => {
    try {
        const url = new URL(value)
        const host = url.hostname.replace(/^www\./, '')
        if (host === 'youtu.be') {
            const id = url.pathname.split('/').filter(Boolean)[0]
            return id ? `https://www.youtube.com/embed/${id}` : null
        }
        if (
            host !== 'youtube.com' &&
            host !== 'm.youtube.com' &&
            host !== 'youtube-nocookie.com'
        )
            return null
        const id =
            url.searchParams.get('v') ||
            url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1]
        return id ? `https://www.youtube.com/embed/${id}` : null
    } catch {
        return null
    }
}

export function MentorSessionDetailsPanel({
    booking,
    timeline: serverTimeline,
    open,
    onOpenChange,
    onCancel,
    onAnswerReschedule,
    answeringReschedule,
}: Props) {
    const session = booking?.session
    const timeline = useMemo(() => {
        // The server's history also has reschedule steps, meeting events and no-shows
        if (serverTimeline?.length) {
            return serverTimeline
                .filter((item) => Boolean(item.timestamp))
                .map((item) => ({ ...describeTimelineEvent(item), at: item.timestamp }))
        }
        if (!session) return []
        const items = [
            {
                label: 'Booked by student',
                at: session.bookedAt,
                tone: 'bg-info',
            },
            {
                label: 'Mentor joined',
                at: session.mentorAttendance?.joinedAt,
                tone: 'bg-success',
            },
            {
                label: 'Student joined',
                at: session.studentAttendance?.joinedAt,
                tone: 'bg-success',
            },
            {
                label: 'Student left',
                at: session.studentAttendance?.leftAt,
                tone: 'bg-muted-foreground',
            },
            {
                label: 'Mentor left',
                at: session.mentorAttendance?.leftAt,
                tone: 'bg-muted-foreground',
            },
            {
                label: 'Marked complete by mentor',
                at: session.completedAt,
                tone: 'bg-success-dark',
            },
            {
                label: `Cancelled${session.cancelledBy ? ` by ${session.cancelledBy}` : ''}`,
                at: session.cancelledAt,
                tone: 'bg-destructive',
            },
        ]
        return items
            .filter((item): item is typeof item & { at: string } =>
                Boolean(item.at)
            )
            .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    }, [serverTimeline, session])

    if (!booking || !session) return null
    const duration = Math.max(
        0,
        Math.round(
            (new Date(session.slotEnd).getTime() -
                new Date(session.slotStart).getTime()) /
                60000
        )
    )
    const youtubeEmbedUrl = session.recordingUrl
        ? getYoutubeEmbedUrl(session.recordingUrl)
        : null
    const statusTone =
        booking.status === 'Completed' || booking.status === 'In progress'
            ? 'bg-success/10 text-success-dark'
            : booking.status === 'Upcoming'
              ? 'bg-info/10 text-info-dark'
              : booking.status === 'Action needed'
                ? 'bg-warning/10 text-warning-dark'
                : 'bg-muted text-foreground'
    const attendanceTone =
        booking.attendance === 'Both joined'
            ? 'bg-success/10 text-success-dark'
            : 'bg-muted text-foreground'
    const recordingState = getRecordingState(
        session.recordingStatus,
        session.lifecycleState,
        booking.status
    )

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                overlayClassName="bg-black/80"
                className="!left-auto !right-0 !top-0 !h-screen !max-h-screen !w-[560px] !max-w-[95vw] !translate-x-0 !translate-y-0 !gap-0 !overflow-y-auto !rounded-none !border-y-0 !border-r-0 !border-l !border-border !bg-background !p-6 text-left !shadow-2xl"
            >
                {/* Sizes follow the design (Session detail sheet). Text elements set their
                    size explicitly: globals.css gives p/span/div 16px. */}
                <div className="flex min-w-0 items-start justify-between gap-3 pb-4">
                    <div className="min-w-0">
                        <DialogTitle className="font-heading text-xl font-bold text-start text-foreground">
                            Session details
                        </DialogTitle>
                        <p className={`mt-1 truncate text-[13px] ${MUTED}`}>
                            Booking #{booking.id} · {session.courseName}
                            {session.batchName ? ` · ${session.batchName}` : ''}
                        </p>
                    </div>
                    <DialogClose asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="-mr-2 -mt-2 h-8 w-8 text-muted-foreground"
                        >
                            <X className="h-4 w-4" />
                            <span className="sr-only">
                                Close session details
                            </span>
                        </Button>
                    </DialogClose>
                </div>

                <div className="flex flex-wrap items-center gap-2 pb-2.5">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${statusTone}`}
                    >
                        <span className="h-2 w-2 shrink-0 rounded-full bg-current" />
                        {booking.status}
                    </span>
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-[3px] text-xs font-semibold ${attendanceTone}`}
                    >
                        <span className="h-2 w-2 shrink-0 rounded-full bg-current" />
                        {booking.attendance}
                    </span>
                </div>
                <div className="flex items-center gap-2 pb-5 text-[15px] font-medium text-foreground">
                    <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="text-[15px] font-medium">
                        {fullDate(session.slotStart)} · {time(session.slotStart)}–
                        {time(session.slotEnd)} ({duration} min)
                    </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 border-b border-border pb-5">
                    {[
                        {
                            role: 'MENTOR',
                            name: booking.mentor,
                            email: booking.mentorEmail,
                            tone: 'bg-success/10 text-success-dark',
                        },
                        {
                            role: 'STUDENT',
                            name: booking.student,
                            email: booking.studentEmail,
                            tone: 'bg-info/10 text-info-dark',
                        },
                    ].map((person) => (
                        <div
                            key={person.role}
                            className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card p-3"
                        >
                            <Avatar className="h-9 w-9 shrink-0">
                                <AvatarFallback
                                    className={`text-xs font-semibold ${person.tone}`}
                                >
                                    {initials(person.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 text-start">
                                <div className={LABEL}>
                                    {person.role}
                                </div>
                                <div className="truncate text-sm font-semibold text-foreground">
                                    {person.name}
                                </div>
                                <div
                                    className={`truncate text-xs ${MUTED}`}
                                    title={person.email}
                                >
                                    {person.email || 'Email unavailable'}
                                </div>
                            </div>
                            <button
                                type="button"
                                aria-label={`Copy ${person.role.toLowerCase()} email`}
                                onClick={() =>
                                    person.email &&
                                    void navigator.clipboard.writeText(
                                        person.email
                                    )
                                }
                                className="text-muted-foreground hover:text-foreground"
                            >
                                <Copy className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                </div>

                {session.reschedule && (
                    <section aria-label="Reschedule request" className="border-b border-border py-5 text-start">
                        <h3 className={SECTION_TITLE}>Reschedule request</h3>
                        <p className={`mt-1 text-[13px] ${MUTED}`}>
                            The student asked to move this session. It waits for the mentor{onAnswerReschedule ? ', or you can answer for them' : ''}.
                        </p>
                        <div className="mt-3 rounded-lg border border-warning/40 bg-warning/5 p-3">
                            <div className={LABEL}>Proposed time</div>
                            <div className="mt-0.5 text-sm font-semibold text-foreground">
                                {session.reschedule.proposedStart && session.reschedule.proposedEnd
                                    ? `${fullDate(session.reschedule.proposedStart)} · ${time(session.reschedule.proposedStart)}–${time(session.reschedule.proposedEnd)}`
                                    : 'Not available'}
                            </div>
                            {session.reschedule.reason && (
                                <>
                                    <div className={`mt-3 ${LABEL}`}>Student&apos;s reason</div>
                                    <p className="mt-0.5 break-words text-sm text-foreground">{session.reschedule.reason}</p>
                                </>
                            )}
                        </div>
                        {onAnswerReschedule && (
                            <div className="mt-3 grid grid-cols-2 gap-2.5">
                                <Button
                                    type="button"
                                    className="h-10 text-sm font-medium"
                                    disabled={Boolean(answeringReschedule)}
                                    onClick={() => onAnswerReschedule(booking, 'accept')}
                                >
                                    {answeringReschedule === 'accept' ? 'Accepting…' : 'Accept new time'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-10 text-sm font-medium"
                                    disabled={Boolean(answeringReschedule)}
                                    onClick={() => onAnswerReschedule(booking, 'decline')}
                                >
                                    {answeringReschedule === 'decline' ? 'Declining…' : 'Decline'}
                                </Button>
                            </div>
                        )}
                    </section>
                )}

                <section className="border-b border-border py-5">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className={SECTION_TITLE}>
                            Student credits
                        </h3>
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-[3px] text-xs font-semibold ${booking.credits === 1 ? 'bg-warning-light text-warning-dark dark:bg-warning/15 dark:text-warning-dark' : booking.credits === 0 ? 'bg-destructive-light text-destructive-dark dark:bg-destructive/15 dark:text-destructive-dark' : 'bg-success-light text-success-dark dark:bg-success/15 dark:text-success-dark'}`}
                        >
                            <span className="h-2 w-2 shrink-0 rounded-full bg-current" />
                            {booking.credits} of {booking.creditsAssigned} left
                        </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-start">
                        {[
                            ['ASSIGNED', session.creditsAssigned],
                            ['USED', session.creditsUsed],
                            [
                                'NEXT BOOKING',
                                session.nextEligibleDate
                                    ? new Intl.DateTimeFormat(undefined, {
                                          day: 'numeric',
                                          month: 'short',
                                          year: 'numeric',
                                      }).format(
                                          new Date(session.nextEligibleDate)
                                      )
                                    : '—',
                            ],
                        ].map(([label, value]) => (
                            <div
                                key={String(label)}
                                className="flex flex-col gap-0.5 rounded-lg border border-border bg-card p-3"
                            >
                                <div className={LABEL}>
                                    {label}
                                </div>
                                {/* Numbers in the heading font (22px); the date in body text (15px) */}
                                <div className={label === 'NEXT BOOKING'
                                    ? 'text-[15px] font-semibold leading-[26px] text-foreground'
                                    : 'font-heading text-[22px] font-bold leading-[26px] text-foreground'}
                                >
                                    {value}
                                </div>
                            </div>
                        ))}
                    </div>
                    <p className={`mt-3 text-start text-[13px] leading-normal ${MUTED}`}>
                        Next booking opens after the eligibility period. Credits
                        may be returned if the session is cancelled or the
                        mentor doesn’t show.
                    </p>
                </section>

                <section className="border-b border-border py-5">
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className={SECTION_TITLE}>Recording</h3>
                        {session.recordingUrl && (
                            <a
                                href={session.recordingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[13px] font-medium text-primary underline-offset-2 hover:underline"
                            >
                                Open in new tab{' '}
                                <ExternalLink className="h-3 w-3" />
                            </a>
                        )}
                    </div>
                    {session.recordingUrl ? (
                        <div className="overflow-hidden rounded-md bg-muted">
                            {youtubeEmbedUrl ? (
                                <iframe
                                    title={`Recording for booking ${booking.id}`}
                                    src={`${youtubeEmbedUrl}?rel=0`}
                                    className="aspect-video w-full"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                />
                            ) : session.recordingUrl.match(
                                  /\.(mp4|webm|ogg)(\?|$)/i
                              ) ? (
                                <video
                                    controls
                                    className="max-h-[220px] w-full"
                                    src={session.recordingUrl}
                                />
                            ) : (
                                <a
                                    href={session.recordingUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex h-[150px] items-center justify-center text-foreground"
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                                    </span>
                                </a>
                            )}
                        </div>
                    ) : (
                        <RecordingUnavailableState state={recordingState} />
                    )}
                </section>

                <section className="border-b border-border py-5">
                    <h3 className={`mb-3 ${SECTION_TITLE}`}>Timeline</h3>
                    {timeline.length ? (
                        <div className="space-y-2.5">
                            {timeline.map((item, index) => (
                                <div
                                    key={`${item.label}-${item.at}-${index}`}
                                    className="flex items-start justify-between gap-3"
                                >
                                    <span className="flex items-start gap-2.5 text-left text-sm text-foreground">
                                        <span
                                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.tone}`}
                                        />
                                        <span className="text-sm">{item.label}</span>
                                    </span>
                                    <span className={`shrink-0 whitespace-nowrap text-xs leading-5 ${MUTED}`}>
                                        {dateTime(item.at)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className={`text-[13px] ${MUTED}`}>
                            No timeline events available.
                        </p>
                    )}
                    {session.rescheduleStatus && (
                        <p className={`mt-2 text-xs ${MUTED}`}>
                            Reschedule:{' '}
                            {session.rescheduleStatus
                                .replaceAll('_', ' ')
                                .toLowerCase()}
                        </p>
                    )}
                </section>

                <section className="py-5">
                    <h3 className={`mb-3 ${SECTION_TITLE}`}>Feedback</h3>
                    {session.mentorRating != null || session.mentorFeedback ? (
                        <FeedbackCard
                            label="MENTOR → STUDENT"
                            rating={session.mentorRating}
                            feedback={session.mentorFeedback}
                        />
                    ) : null}
                    {session.studentRating != null ||
                    session.studentFeedback ? (
                        <FeedbackCard
                            label="STUDENT → MENTOR"
                            rating={session.studentRating}
                            feedback={session.studentFeedback}
                        />
                    ) : null}
                    {session.mentorRating == null &&
                        !session.mentorFeedback &&
                        session.studentRating == null &&
                        !session.studentFeedback && (
                            <p className={`text-[13px] ${MUTED}`}>
                                No feedback submitted.
                            </p>
                        )}
                </section>
                {/* Admins can cancel any session that hasn't ended, including a live one (not shown to the Ops role) */}
                {onCancel && (booking.status === 'Upcoming' || booking.status === 'Action needed' || booking.status === 'In progress') && (
                    <div className="border-t border-border pt-5">
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-full border-destructive/40 bg-card text-sm font-medium text-destructive hover:bg-destructive-light"
                            onClick={() => onCancel(booking)}
                        >
                            Cancel session
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}

type RecordingState = 'processing' | 'unavailable' | 'not-held' | 'upcoming'

function getRecordingState(
    recordingStatus: string | null | undefined,
    lifecycleState: string,
    bookingStatus: string
): RecordingState {
    const lifecycle = lifecycleState.toUpperCase()
    const recording = (recordingStatus || '').toUpperCase()
    if (
        bookingStatus === 'Upcoming' ||
        bookingStatus === 'In progress' ||
        ['SCHEDULED', 'UPCOMING', 'IN_PROGRESS', 'STARTING_SOON'].includes(
            lifecycle
        )
    )
        return 'upcoming'
    if (
        bookingStatus === 'Missed' ||
        bookingStatus === 'Cancelled' ||
        ['CANCELLED', 'CANCELED', 'NO_SHOW', 'MISSED'].some((state) =>
            lifecycle.includes(state)
        )
    )
        return 'not-held'
    if (
        ['PROCESS', 'PENDING', 'UPLOADING', 'GENERATING'].some((state) =>
            recording.includes(state)
        )
    )
        return 'processing'
    return 'unavailable'
}

function RecordingUnavailableState({ state }: { state: RecordingState }) {
    const content = {
        processing: {
            icon: Clock3,
            title: 'Recording is being processed',
            description: 'Check back later.',
        },
        unavailable: {
            icon: VideoOff,
            title: 'No recording is available for this session',
            description: 'Email team@zuvy.org if you need it.',
        },
        'not-held': {
            icon: XCircle,
            title: 'No recording',
            description: "This session didn't take place.",
        },
        upcoming: {
            icon: CalendarDays,
            title: 'Recording appears after the session',
            description: 'Shown while a session is upcoming or live.',
        },
    }[state]
    const Icon = content.icon

    return (
        <div className="flex aspect-video max-w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card p-4 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Icon className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold text-foreground">
                {content.title}
            </p>
            <p className={`max-w-[340px] text-[13px] ${MUTED}`}>
                {state === 'unavailable' ? (
                    <>
                        <a
                            className="text-primary underline"
                            href="mailto:team@zuvy.org"
                        >
                            Email team@zuvy.org
                        </a>{' '}
                        if you need it.
                    </>
                ) : (
                    content.description
                )}
            </p>
        </div>
    )
}

function FeedbackCard({
    label,
    rating,
    feedback,
}: {
    label: string
    rating?: number | null
    feedback?: MentorSessionFeedback
}) {
    const notes = typeof feedback === 'string' ? feedback : feedback?.notes
    const areasOfImprovement =
        typeof feedback === 'string' ? null : feedback?.areasOfImprovement

    const stars = Math.max(0, Math.min(5, Math.round(rating || 0)))

    // Design: 14px padding; header = 12px uppercase label + 14px stars (filled amber,
    // empty grey) and "4/5"; body 14px, left aligned, with bold "Notes:" labels.
    return (
        <div className="mb-2.5 flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3.5 text-left">
            <div className="flex items-center justify-between gap-2">
                <span className={LABEL}>{label}</span>
                <span className="whitespace-nowrap text-sm font-semibold">
                    {rating == null ? (
                        <span className={`text-sm ${MUTED}`}>—</span>
                    ) : (
                        <>
                            <span className="text-sm text-[#db7706]" aria-hidden="true">{'★'.repeat(stars)}</span>
                            <span className="text-sm text-[#dcd5cc]" aria-hidden="true">{'★'.repeat(5 - stars)}</span>
                            <span className="ml-1 text-sm text-foreground">{rating}/5</span>
                        </>
                    )}
                </span>
            </div>
            {notes && (
                <p className="whitespace-pre-wrap text-left text-sm leading-normal text-foreground">
                    <span className="text-sm font-semibold">Notes:</span> {notes}
                </p>
            )}
            {areasOfImprovement && (
                <p className="whitespace-pre-wrap text-left text-sm leading-normal text-foreground">
                    <span className="text-sm font-semibold">Areas to improve:</span>{' '}
                    {areasOfImprovement}
                </p>
            )}
            {!notes && !areasOfImprovement && (
                <p className={`text-left text-sm ${MUTED}`}>
                    No written feedback.
                </p>
            )}
        </div>
    )
}
