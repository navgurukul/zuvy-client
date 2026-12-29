'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Mail, RefreshCw, Video, VideoOff } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { LiveMentorSession } from '@/app/[admin]/hooks/useLiveMentorSessions'
import { getLiveJoinStatusDisplay, getLiveParticipantPresence, LIVE_TONE_CLASSES } from '@/utils/liveMentorSessionStatus'

/**
 * Card status from the server's joinStatus, and each person's line from joined /
 * inMeeting / leftAt. Never from notJoined: it only fills 5 min after the start.
 */
function getLiveCardProps(session: LiveMentorSession) {
  const { status, label: statusLabel, tone } = getLiveJoinStatusDisplay(session)
  const mentorPresence = getLiveParticipantPresence(session.mentor)
  const studentPresence = getLiveParticipantPresence(session.student)
  // Nudge whoever isn't in the call, once the session has started and until it ends
  const canNudge = status !== 'starting_soon' && status !== 'ended'

  const slotStart = new Date(session.slotStart)
  const slotEnd = new Date(session.slotEnd)
  const minutesAgo = session.minutesSinceStart ?? Math.floor((Date.now() - slotStart.getTime()) / 60_000)
  const started = minutesAgo < 0 ? `Starts in ${Math.abs(minutesAgo)} min` : `Started ${minutesAgo} min ago`
  const fmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
  const time = `${fmt.format(slotStart)}–${fmt.format(slotEnd)}`

  return {
    tone,
    statusLabel,
    started,
    time,
    mentorPresence,
    studentPresence,
    nudgeMentor: canNudge && mentorPresence.presence !== 'in_meeting',
    nudgeStudent: canNudge && studentPresence.presence !== 'in_meeting',
    // Cancel needs attention states; a session in progress or ended is left alone
    canCancel: status !== 'in_progress' && status !== 'ended',
  }
}

/** Which card button is loading the session before its panel or cancel window opens */
export type LiveSessionOpening = { bookingId: number; action: 'details' | 'cancel' }

const initials = (name: string) => name.split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()

type Props = {
  sessions: LiveMentorSession[]
  total: number
  needsAttentionCount: number
  loading: boolean
  /** The last refresh failed; the cards are from an earlier one */
  stale: boolean
  onRefresh: () => Promise<unknown> | void
  joiningBookingId: number | null
  /** Left out for view-only users (Ops): no Join button */
  onJoin?: (bookingId: number) => void
  /**
   * A card's Details or Cancel is loading the full session ("Opening…" on that one
   * button). Only for clicks on these cards: the page's table has its own.
   */
  opening: LiveSessionOpening | null
  onDetails: (session: LiveMentorSession) => void
  /** Left out for view-only users (Ops): no Cancel button */
  onCancel?: (session: LiveMentorSession) => void
  /** Shown after the counts in the header, e.g. a filter chip */
  headerExtra?: ReactNode
  /** Empty state text (default: "No sessions are live right now") */
  emptyMessage?: string
}

/**
 * "Live now" on the course Mentorship tab and the org Mentorship page: one card per
 * session that is live or about to start, with Join, Details, copy-email nudges and
 * Cancel (while it still needs attention).
 */
export function LiveMentorSessionsSection({
  sessions,
  total,
  needsAttentionCount,
  loading,
  stale,
  onRefresh,
  joiningBookingId,
  onJoin,
  opening,
  onDetails,
  onCancel,
  headerExtra,
  emptyMessage = 'No sessions are live right now',
}: Props) {
  const [refreshedAt, setRefreshedAt] = useState('')
  const [copiedEmailKey, setCopiedEmailKey] = useState<string | null>(null)
  const copyFeedbackTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (copyFeedbackTimeout.current) clearTimeout(copyFeedbackTimeout.current)
  }, [])

  const handleRefresh = async () => {
    await onRefresh()
    setRefreshedAt('Updated just now')
  }

  const copyEmail = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedEmailKey(key)
      if (copyFeedbackTimeout.current) clearTimeout(copyFeedbackTimeout.current)
      copyFeedbackTimeout.current = setTimeout(() => setCopiedEmailKey(null), 1500)
    } catch { /* Clipboard may be unavailable in preview. */ }
  }

  const isEmpty = !loading && sessions.length === 0

  return (
    <Card className="shadow-none">
      <CardContent className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isEmpty
              ? <VideoOff className="h-3.5 w-3.5 text-muted-foreground" />
              : <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
            }
            <h2 className="font-semibold text-base">Live now</h2>
            {isEmpty
              ? <span className="text-xs text-muted-foreground">· Nothing live</span>
              : <span className="text-xs text-muted-foreground">
                  {loading
                    ? 'Loading…'
                    : `${total} session${total !== 1 ? 's' : ''} · ${needsAttentionCount} need attention${refreshedAt ? ` · ${refreshedAt}` : ''}`}
                </span>
            }
            {headerExtra}
          </div>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading}>
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>

        {stale && (
          <div className="mb-3 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-400">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Could not refresh live sessions — showing data that may be out of date. Click Refresh to try again.
          </div>
        )}

        {loading && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border bg-card p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-3 w-40" />
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-5 w-5 rounded-full shrink-0" />
                    <div className="space-y-1 flex-1">
                      <Skeleton className="h-3 w-28" />
                      <Skeleton className="h-2.5 w-20" />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="h-5 w-5 rounded-full shrink-0" />
                    <div className="space-y-1 flex-1">
                      <Skeleton className="h-3 w-28" />
                      <Skeleton className="h-2.5 w-20" />
                    </div>
                  </div>
                </div>
                <div className="flex gap-1.5 pt-1">
                  <Skeleton className="h-7 w-24 rounded-md" />
                  <Skeleton className="h-7 w-16 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        )}

        {isEmpty && (
          <div className="rounded-lg border border-dashed border-border p-10 flex flex-col items-center gap-3 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Video className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{emptyMessage}</p>
            </div>
          </div>
        )}

        {!loading && sessions.length > 0 && (
          <div className="max-h-[500px] overflow-y-auto pr-1 scrollbar-thin">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {sessions.map((session) => {
                const { tone, statusLabel, started, time, mentorPresence, studentPresence, nudgeMentor, nudgeStudent, canCancel } = getLiveCardProps(session)
                const toneClasses = LIVE_TONE_CLASSES[tone]
                return (
                  <article key={session.bookingId} className={`rounded-lg border bg-card p-3 ${toneClasses.card}`}>

                    {/* Row 1 — status + elapsed */}
                    <div className="flex items-center justify-between gap-1">
                      <span className={`flex items-center gap-1 text-[11px] font-semibold ${toneClasses.label}`}>
                        <span className={toneClasses.dot}>●</span>
                        {statusLabel}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{started}</span>
                    </div>

                    {/* Row 2 — time + course */}
                    <p className="mt-1 truncate text-left text-[11px] text-muted-foreground">
                      {time}{session.bootcampName && <> · <span className="text-[11px] font-medium text-foreground">{session.bootcampName}</span></>}
                    </p>

                    {/* Person rows */}
                    <div className="mt-2 space-y-1.5">
                      {([
                        { person: session.mentor, role: 'Mentor', presence: mentorPresence, avatarClass: 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400' },
                        { person: session.student, role: 'Student', presence: studentPresence, avatarClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-400' },
                      ] as const).map(({ person, role, presence, avatarClass }) => (
                        <div key={`${role}-${person.id}`} className="flex items-start gap-1.5">
                          <Avatar className="mt-0.5 h-5 w-5 shrink-0">
                            <AvatarFallback className={`text-[8px] font-bold ${avatarClass}`}>{initials(person.name)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 text-left">
                            <div className="flex flex-wrap items-baseline gap-x-1">
                              <span className="truncate text-xs font-semibold text-foreground">{person.name}</span>
                              <span className="shrink-0 text-[10px] text-muted-foreground">· {role}</span>
                            </div>
                            <p className={`text-left text-[10px] leading-tight ${presence.presence === 'in_meeting' ? 'text-muted-foreground' : presence.presence === 'left' ? 'font-medium text-amber-600 dark:text-amber-400' : role === 'Mentor' ? 'font-medium text-red-500' : 'font-medium text-amber-500'}`}>
                              {presence.label}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {onJoin && (
                        <Button
                          size="sm"
                          disabled={!session.meetingLink || joiningBookingId === session.bookingId}
                          className="h-6 bg-[#28622f] px-2.5 text-[11px] font-medium hover:bg-[#204f26]"
                          onClick={() => onJoin(session.bookingId)}
                        >
                          {joiningBookingId === session.bookingId ? 'Joining…' : 'Join session'}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 bg-white dark:bg-card px-2 text-[11px]"
                        disabled={opening?.bookingId === session.bookingId}
                        onClick={() => onDetails(session)}
                      >
                        {opening?.bookingId === session.bookingId && opening.action === 'details' ? 'Opening…' : 'Details'}
                      </Button>
                      {nudgeMentor && (
                        <Button size="sm" variant="outline" className="h-6 w-[136px] shrink-0 justify-center bg-white dark:bg-card px-2 text-[11px]" onClick={() => copyEmail(session.mentor.email, `${session.bookingId}:mentor`)}>
                          <Mail className="mr-1 h-3 w-3" />{copiedEmailKey === `${session.bookingId}:mentor` ? 'Copied!' : 'Copy Mentor email'}
                        </Button>
                      )}
                      {nudgeStudent && (
                        <Button size="sm" variant="outline" className="h-6 w-[136px] shrink-0 justify-center bg-white dark:bg-card px-2 text-[11px]" onClick={() => copyEmail(session.student.email, `${session.bookingId}:student`)}>
                          <Mail className="mr-1 h-3 w-3" />{copiedEmailKey === `${session.bookingId}:student` ? 'Copied!' : 'Copy Student email'}
                        </Button>
                      )}
                      {canCancel && onCancel && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 border-red-200 dark:border-red-900 bg-white dark:bg-card px-2 text-[11px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-300"
                          disabled={opening?.bookingId === session.bookingId}
                          onClick={() => onCancel(session)}
                        >
                          {opening?.bookingId === session.bookingId && opening.action === 'cancel' ? 'Opening…' : 'Cancel'}
                        </Button>
                      )}
                    </div>

                  </article>
                )
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
