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
import type { MentorshipBooking } from './columns'

type Props = {
    booking: MentorshipBooking | null
    /** Full history from GET /course-admin/mentor-sessions/:id; until it loads, a timeline is built from the row */
    timeline?: MentorSessionTimelineEvent[] | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onCancel: (booking: MentorshipBooking) => void
}

const WHO: Record<string, string> = { student: 'the student', mentor: 'the mentor', ops: 'Ops', admin: 'Ops' }

/** Label and dot colour for one server timeline event */
function describeTimelineEvent({ event, metadata }: MentorSessionTimelineEvent): { label: string; tone: string } {
    switch (event) {
        case 'BOOKED': return { label: 'Booked by student', tone: 'bg-info' }
        case 'CONFIRMED': return { label: 'Booking confirmed', tone: 'bg-info' }
        case 'RESCHEDULE_REQUESTED': return { label: 'Reschedule requested by student', tone: 'bg-warning' }
        case 'RESCHEDULE_ACCEPTED': return { label: 'Reschedule accepted by mentor', tone: 'bg-warning' }
        case 'RESCHEDULE_DECLINED': return { label: 'Reschedule declined by mentor', tone: 'bg-muted-foreground' }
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
                className="!left-auto !right-0 !top-0 !h-screen !max-h-screen !w-[500px] !max-w-[95vw] !translate-x-0 !translate-y-0 !gap-0 !overflow-y-auto !rounded-none !border-y-0 !border-r-0 !border-l !border-border !bg-background !p-5 !shadow-2xl"
            >
                <div className="flex min-w-0 items-start justify-between gap-3 pb-3">
                    <div className="min-w-0">
                        <DialogTitle className="text-sm text-start font-semibold text-foreground">
                            Session details
                        </DialogTitle>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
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

                <div className="flex flex-wrap items-center gap-1.5 py-3">
                    <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${statusTone}`}
                    >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {booking.status}
                    </span>
                    <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${attendanceTone}`}
                    >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {booking.attendance}
                    </span>
                </div>
                <div className="flex items-center gap-1.5 pb-3 text-sm font-medium text-foreground">
                    <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                    {fullDate(session.slotStart)} · {time(session.slotStart)}–
                    {time(session.slotEnd)} ({duration} min)
                </div>

                <div className="grid grid-cols-2 gap-2 border-b border-border pb-4">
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
                            className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-card p-2"
                        >
                            <Avatar className="h-7 w-7 shrink-0">
                                <AvatarFallback
                                    className={`text-[9px] font-semibold ${person.tone}`}
                                >
                                    {initials(person.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 text-start">
                                <div className="text-xs font-semibold text-muted-foreground">
                                    {person.role}
                                </div>
                                <div className="truncate text-xs font-semibold">
                                    {person.name}
                                </div>
                                <div
                                    className="truncate text-xs text-muted-foreground"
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

                <section className="border-b border-border py-4">
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold">
                            Student credits
                        </h3>
                        <span
                            className={`rounded-md px-2 py-1 text-xs font-semibold ${booking.credits === 1 ? 'bg-warning-light text-warning-dark' : booking.credits === 0 ? 'bg-destructive-light text-destructive-dark' : 'bg-success-light text-success-dark'}`}
                        >
                            ● {booking.credits} of {booking.creditsAssigned}{' '}
                            left
                        </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-start">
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
                                className="rounded-md border border-border bg-card p-2"
                            >
                                <div className="text-xs font-semibold text-muted-foreground">
                                    {label}
                                </div>
                                <div className="mt-1 text-base font-semibold">
                                    {value}
                                </div>
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-start leading-[14px] text-muted-foreground">
                        Next booking opens after the eligibility period. Credits
                        may be returned if the session is cancelled or the
                        mentor doesn’t show.
                    </p>
                </section>

                <section className="border-b border-border py-4">
                    <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Recording</h3>
                        {session.recordingUrl && (
                            <a
                                href={session.recordingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary underline"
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

                <section className="border-b border-border py-4">
                    <h3 className="mb-3 text-sm text-start font-semibold">Timeline</h3>
                    {timeline.length ? (
                        <div className="space-y-2">
                            {timeline.map((item, index) => (
                                <div
                                    key={`${item.label}-${item.at}-${index}`}
                                    className="flex items-center justify-between gap-3 text-xs"
                                >
                                    <span className="flex items-center gap-2 text-xs">
                                        <span
                                            className={`h-2 w-2 shrink-0 rounded-full ${item.tone}`}
                                        />
                                        {item.label}
                                    </span>
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                        {dateTime(item.at)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-[10px] text-muted-foreground">
                            No timeline events available.
                        </p>
                    )}
                    {session.rescheduleStatus && (
                        <p className="mt-2 text-[10px] text-muted-foreground">
                            Reschedule:{' '}
                            {session.rescheduleStatus
                                .replaceAll('_', ' ')
                                .toLowerCase()}
                        </p>
                    )}
                </section>

                <section className="py-4">
                    <h3 className="mb-2 text-sm text-start font-semibold">Feedback</h3>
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
                            <p className="text-[10px] text-muted-foreground">
                                No feedback submitted.
                            </p>
                        )}
                </section>
                {/* Ops can cancel any session that hasn't ended, including a live one */}
                {(booking.status === 'Upcoming' || booking.status === 'In progress') && (
                    <div className="border-t border-border pt-3">
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full border-destructive/30 bg-card text-destructive hover:bg-destructive-light"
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
        <div className="flex min-h-[112px] flex-col items-center justify-center rounded-md border border-dashed border-border bg-card px-3 py-4 text-center">
            <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Icon className="h-4 w-4" />
            </span>
            <p className="text-[11px] font-semibold text-foreground">
                {content.title}
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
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

    return (
        <div className="mb-2 rounded-md border border-border bg-card p-2.5 text-[10px]">
            <div className="flex justify-between gap-2 font-semibold">
                <span className="text-xs text-foreground/50">{label}</span>
                <span className="text-warning-dark">
                    {'★'.repeat(Math.max(0, Math.min(5, rating || 0)))}{' '}
                    <span className="text-muted-foreground">
                        {rating == null ? '—' : `${rating}/5`}
                    </span>
                </span>
            </div>
            {notes && (
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                    <span className="font-medium">Notes:</span> {notes}
                </p>
            )}
            {areasOfImprovement && (
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                    <span className="font-medium">Areas to improve:</span>{' '}
                    {areasOfImprovement}
                </p>
            )}
            {!notes && !areasOfImprovement && (
                <p className="mt-1 text-xs text-muted-foreground">
                    No written feedback.
                </p>
            )}
        </div>
    )
}
