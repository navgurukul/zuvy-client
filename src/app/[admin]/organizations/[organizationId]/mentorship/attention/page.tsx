'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams, usePathname } from 'next/navigation'
import { ChevronLeft, Mail, Video, Link2, X, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLiveMentorSessions } from '@/app/[admin]/hooks/useLiveMentorSessions'
import type { LiveMentorSession, LiveSessionParticipant } from '@/app/[admin]/hooks/useLiveMentorSessions'
import { useAdminJoinMentorSession } from '@/app/[admin]/hooks/useAdminJoinMentorSession'
import { getLiveJoinStatusDisplay, getLiveParticipantPresence, LIVE_TONE_CLASSES } from '@/utils/liveMentorSessionStatus'
import { getUser } from '@/store/store'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(iso: string) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
}

function timeRange(start: string, end: string) {
  return `${fmt(start)}–${fmt(end)}`
}

function minutesLate(slotStart: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(slotStart).getTime()) / 60_000))
}

function waitingMinutes(joinedAt: string | null, slotStart: string) {
  const base = joinedAt ? new Date(joinedAt) : new Date(slotStart)
  return Math.max(0, Math.floor((Date.now() - base.getTime()) / 60_000))
}

function initials(name: string) {
  return name.split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text) } catch { /* ignore */ }
}

// Derive a contextual tip from who hasn't joined
function getTip(session: LiveMentorSession): string {
  const mentorLate  = session.notJoined.includes('mentor')
  const studentLate = session.notJoined.includes('student')
  const mentorFirst = session.mentor.name.split(' ')[0]
  const studentFirst = session.student.name.split(' ')[0]

  if (mentorLate && studentLate) {
    return `Neither ${mentorFirst} nor ${studentFirst} has joined. Try contacting ${mentorFirst} first.`
  }
  if (mentorLate) {
    return `Contact ${mentorFirst} first. If ${mentorFirst} can't join, cancel the session so ${studentFirst} gets the credit back.`
  }
  if (studentLate) {
    return `If ${studentFirst} doesn't join by the end, this becomes a student no-show.`
  }
  return ''
}

// ─── PersonCard ───────────────────────────────────────────────────────────────

function PersonCard({
  person,
  role,
  late,
  slotStart,
}: {
  person: LiveSessionParticipant
  role: 'MENTOR' | 'STUDENT'
  late: boolean
  slotStart: string
}) {
  // From joined / inMeeting / leftAt (not notJoined, which only fills 5 min in)
  const { presence, label: presenceLabel } = getLiveParticipantPresence(person)
  const inMeeting = presence === 'in_meeting'
  const avatarBg = role === 'MENTOR' ? 'bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-300' : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
  const border   = late
    ? (role === 'MENTOR' ? 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50' : 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/60')
    : 'border-slate-200 dark:border-border bg-white dark:bg-card'
  const mins = waitingMinutes(inMeeting ? person.joinedAt : null, slotStart)

  return (
    <div className={`flex items-start gap-3 rounded-lg border p-3 ${border}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarBg}`}>
        {initials(person.name)}
      </span>
      <div className="min-w-0 text-left">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-muted-foreground">{role}</p>
        <p className="text-sm font-semibold text-slate-900 dark:text-foreground">{person.name}</p>
        {inMeeting ? (
          <p className="text-xs text-green-600 dark:text-green-400">
            {presenceLabel}
            {/* In the call while the other person is late */}
            {!late && <span className="ml-1 text-slate-500 dark:text-muted-foreground">· waiting {mins} min</span>}
          </p>
        ) : presence === 'left' ? (
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">{presenceLabel}</p>
        ) : (
          <p className={`text-xs font-semibold ${role === 'MENTOR' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
            {presenceLabel}
          </p>
        )}
        <p className="text-[11px] text-slate-400 dark:text-muted-foreground">{person.email}</p>
      </div>
    </div>
  )
}

// ─── SessionCard ──────────────────────────────────────────────────────────────

function SessionCard({ session }: { session: LiveMentorSession }) {
  // Admins join through a registered Zoom link (no registration form / waiting room)
  const { joinSession, joiningBookingId } = useAdminJoinMentorSession()
  const joining = joiningBookingId === session.bookingId
  // notJoined = never joined, 5+ min in: still the right signal for who is late here
  const mentorLate  = session.notJoined.includes('mentor')
  const studentLate = session.notJoined.includes('student')
  const mins        = minutesLate(session.slotStart)

  // Who is waiting vs who is late
  const bothLate    = mentorLate && studentLate
  const lateLabel   = bothLate ? 'both late' : mentorLate ? 'mentor late' : 'student late'
  const lateColor   = mentorLate ? 'text-red-700 dark:text-red-300' : 'text-amber-600 dark:text-amber-400'

  // Badge: the server's joinStatus (same labels and colours as the Live now cards)
  const { label: badgeLabel, tone } = getLiveJoinStatusDisplay(session)
  const badgeBg = LIVE_TONE_CLASSES[tone].badge

  // Headline: "X is waiting for Y" — whoever joined is waiting; if neither, mentor is "expected"
  const waitingName = !mentorLate
    ? session.mentor.name.split(' ')[0]
    : session.student.joinedAt
      ? session.student.name.split(' ')[0]
      : session.student.name.split(' ')[0]
  const lateName = mentorLate ? session.mentor.name.split(' ')[0] : session.student.name.split(' ')[0]

  // Primary action: copy email of the person who hasn't joined
  const actionEmail = mentorLate ? session.mentor.email : session.student.email
  const actionLabel = mentorLate ? 'Copy mentor email' : 'Copy student email'

  const tip = getTip(session)

  return (
    <div className="rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-card p-5 text-left shadow-sm">
      {/* Top row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeBg}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {badgeLabel}
          </span>
          <h2 className="mt-2 text-[18px] font-bold text-slate-900 dark:text-foreground">
            {bothLate
              ? `${session.mentor.name.split(' ')[0]} and ${session.student.name.split(' ')[0]} haven't joined`
              : `${waitingName} is waiting for ${lateName}`}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-muted-foreground">
            {session.bootcampName} · {timeRange(session.slotStart, session.slotEnd)}
          </p>
        </div>

        {/* Minutes counter */}
        <div className="shrink-0 text-right">
          <span className={`text-[28px] font-extrabold leading-none ${lateColor}`}>{mins} min</span>
          <p className="text-[11px] text-slate-400 dark:text-muted-foreground">{lateLabel}</p>
        </div>
      </div>

      {/* Person cards */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <PersonCard person={session.mentor}  role="MENTOR"  late={mentorLate}  slotStart={session.slotStart} />
        <PersonCard person={session.student} role="STUDENT" late={studentLate} slotStart={session.slotStart} />
      </div>

      {/* Action bar */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          className="h-8 gap-1.5 bg-[#28622f] text-xs font-semibold text-white hover:bg-[#204f26]"
          onClick={() => copyText(actionEmail)}
        >
          <Mail className="h-3.5 w-3.5" />
          {actionLabel}
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-1.5 text-xs"
          disabled={!session.meetingLink || joining}
          onClick={() => void joinSession(session.bookingId)}
        >
          <Video className="h-3.5 w-3.5" />
          {joining ? 'Joining…' : 'Join session'}
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-1.5 text-xs"
          onClick={() => copyText(session.meetingLink ?? '')}
          disabled={!session.meetingLink}
        >
          <Link2 className="h-3.5 w-3.5" />
          Copy meeting link
        </Button>

        <Button size="sm" variant="outline" className="h-8 text-xs">
          Session details
        </Button>

        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-300"
        >
          Cancel session
        </Button>

        {tip && (
          <span className="ml-auto hidden text-right text-[11px] text-slate-500 dark:text-muted-foreground sm:block max-w-xs">
            {tip}
          </span>
        )}
      </div>

      {/* Tip on mobile */}
      {tip && <p className="mt-2 text-[11px] text-slate-500 dark:text-muted-foreground sm:hidden">{tip}</p>}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AttentionPage() {
  const { organizationId } = useParams<{ organizationId: string }>()
  const pathname = usePathname()
  const role     = pathname.split('/')[1] || 'admin'
  const { user } = getUser()
  const orgId    = organizationId || String(user?.orgId ?? '')
  const backHref = `/${role}/organizations/${orgId}/mentorship`

  // Only the sessions that need attention, filtered by the server
  const { attentionSessions, loading, stale, refetch, serverTime } =
    useLiveMentorSessions(orgId, undefined, { needsAttentionOnly: true })

  // "Updated X s ago" — resets to 0 each time serverTime changes (i.e. after each refresh)
  const [secondsAgo, setSecondsAgo] = useState(0)
  useEffect(() => {
    setSecondsAgo(0)
    const id = setInterval(() => setSecondsAgo((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [serverTime])

  const updatedText =
    secondsAgo < 60 ? `${secondsAgo} s ago` : `${Math.floor(secondsAgo / 60)} min ago`

  return (
    <main className="min-h-screen w-full bg-[#fbfaf8] dark:bg-background px-4 py-6 text-left text-[#17232b] dark:text-foreground">
      <div className="mx-auto w-full max-w-none space-y-5">

        {/* Back link */}
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-muted-foreground hover:text-slate-800 dark:hover:text-foreground"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back to all of today
        </Link>

        {/* Page header */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-[26px] font-extrabold leading-tight text-slate-900 dark:text-foreground">
              {loading ? '…' : `${attentionSessions.length} sessions need attention`}
            </h1>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-muted-foreground">
              Live sessions where the mentor or student hasn&apos;t joined 5+ minutes after start.{' '}
              {!loading && `Updated ${updatedText}.`}
            </p>
          </div>

          {/* Right: filter chip + refresh */}
          <div className="mt-2 flex shrink-0 items-center gap-2 sm:mt-1">
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 text-xs bg-white dark:bg-card"
              onClick={() => refetch()}
              disabled={loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>

            <Link href={backHref}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 dark:border-border bg-white dark:bg-card px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted">
                Filter: Need attention
                <X className="h-3 w-3" />
              </span>
            </Link>
          </div>
        </div>

        {/* Stale warning */}
        {stale && (
          <div className="rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/60 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            Last refresh failed — data may be out of date.
          </div>
        )}

        {/* Loading */}
        {loading && (
          <p className="py-10 text-center text-sm text-slate-400 dark:text-muted-foreground">Loading sessions…</p>
        )}

        {/* Empty state */}
        {!loading && attentionSessions.length === 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-card px-8 py-16 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No sessions need attention right now</p>
            <p className="mt-1 text-xs text-slate-400 dark:text-muted-foreground">
              All mentors and students have joined their live sessions.
            </p>
          </div>
        )}

        {/* Session cards */}
        {!loading && attentionSessions.length > 0 && (
          <div className="space-y-4">
            {attentionSessions.map((s) => (
              <SessionCard key={s.bookingId} session={s} />
            ))}
          </div>
        )}

        {/* Footer note */}
        {!loading && attentionSessions.length > 0 && (
          <p className="text-[12px] text-slate-400 dark:text-muted-foreground">
            When a late person joins, the session drops out of this list on the next refresh,
            and the nav badge count goes down.
          </p>
        )}
      </div>
    </main>
  )
}
