'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useRouter } from 'next/navigation'
import {
  CalendarDays, CheckCircle2, Download, AlertTriangle,
  UserRoundX, Video, CircleDot, ChevronDown, RefreshCw, Mail, VideoOff, ChevronRight,
} from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { useAdminMentorOverview } from '@/app/[admin]/hooks/useAdminMentorOverview'
import type { OverviewCourse } from '@/app/[admin]/hooks/useAdminMentorOverview'
import { useAdminMentorSessions } from '@/app/[admin]/hooks/useAdminMentorSessions'
import type { AdminMentorSession } from '@/app/[admin]/hooks/useAdminMentorSessions'
import { useAdminMentorExport } from '@/app/[admin]/hooks/useAdminMentorExport'
import { useLiveMentorSessions } from '@/app/[admin]/hooks/useLiveMentorSessions'
import type { LiveMentorSession } from '@/app/[admin]/hooks/useLiveMentorSessions'
import { getUser } from '@/store/store'

// ─── CourseBookingsButton ─────────────────────────────────────────────────────
// - Single course selected → clicking navigates directly to that course
// - All courses → clicking opens a dropdown to pick which course to open

interface CourseBookingsButtonProps {
  selectedCourseId: number | null
  courseOptions: OverviewCourse[]
  role: string
  orgId: string
}

function CourseBookingsButton({ selectedCourseId, courseOptions, role, orgId }: CourseBookingsButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useMemo(() => {
    if (typeof window === 'undefined') return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const courseHref = (courseId: number) =>
    `/${role}/organizations/${orgId}/courses/${courseId}/mentorship`

  // Single course selected — go directly
  if (selectedCourseId !== null) {
    return (
      <Link
        href={courseHref(selectedCourseId)}
        className="text-xs font-medium text-green-800 underline underline-offset-2"
      >
        Open course&apos;s full bookings →
      </Link>
    )
  }

  // All courses — show dropdown picker
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-xs font-medium text-green-800 underline underline-offset-2"
      >
        Open a course&apos;s full bookings →
      </button>

      {open && (
        <div className="absolute right-0 top-5 z-20 min-w-[220px] rounded-lg border border-[#e7e1da] bg-white shadow-lg">
          <p className="border-b border-[#eee9e3] px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Select a course
          </p>
          <ul className="max-h-64 overflow-y-auto py-1">
            {courseOptions.length === 0 && (
              <li className="px-3 py-2 text-xs text-slate-400">No courses found</li>
            )}
            {courseOptions.map((course) => (
              <li key={course.id}>
                <button
                  onClick={() => {
                    setOpen(false)
                    router.push(courseHref(course.id))
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"
                >
                  <span className="truncate">{course.name}</span>
                  <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTimeRange(start: string, end: string) {
  const f = (s: string) =>
    new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(s))
  return `${f(start)}–${f(end)}`
}

function getSessionStatus(session: AdminMentorSession) {
  const s = session.status?.toLowerCase()
  if (s === 'completed')  return 'Completed'
  if (s === 'missed')     return 'Missed'
  if (s === 'cancelled')  return 'Cancelled'
  if (s === 'upcoming')   return 'Upcoming'
  return 'Upcoming'
}

function getAttendanceLabel(session: AdminMentorSession) {
  const a = session.attendance
  if (!a || a === 'null') return '—'
  return a
}

// ─── Live card helpers ────────────────────────────────────────────────────────

function getLiveCardProps(session: LiveMentorSession) {
  const mentorJoined  = !session.notJoined.includes('mentor')
  const studentJoined = !session.notJoined.includes('student')
  const state = (session.lifecycleState ?? '').toUpperCase()

  let tone: string
  let statusLabel: string
  if (!mentorJoined && studentJoined)  { tone = 'red';   statusLabel = 'Mentor not joined' }
  else if (mentorJoined && !studentJoined) { tone = 'amber'; statusLabel = 'Student not joined' }
  else if (state === 'STARTING_SOON' || session.phase === 'starting_soon') { tone = 'blue'; statusLabel = 'Starting soon' }
  else { tone = 'green'; statusLabel = 'In progress' }

  const slotStart   = new Date(session.slotStart)
  const minutesLate = Math.floor((Date.now() - slotStart.getTime()) / 60_000)
  const elapsed     = minutesLate < 0 ? `in ${Math.abs(minutesLate)} min` : `${minutesLate} min late`
  const time        = fmtTimeRange(session.slotStart, session.slotEnd)
  const initials    = (name: string) => name.split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()

  return { tone, statusLabel, elapsed, time, mentorJoined, studentJoined, initials }
}

const toneCardClass: Record<string, string> = {
  red: 'border-red-300 ring-2 ring-red-100 dark:ring-red-900/40',
  amber: 'border-amber-300 ring-2 ring-amber-100 dark:ring-amber-900/40',
  green: 'border-border',
  blue: 'border-border',
}

function OrgMentorshipPageSkeleton() {
  return (
    <main aria-label="Loading mentorship" className="min-h-full space-y-5 px-4 py-6 text-left sm:px-6 lg:px-8">
      {/* Header: title left, button right */}
      <section className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-32 shrink-0" />
      </section>

      {/* 3 large stat-card blocks */}
      <section className="grid grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </section>

      {/* Filter pill */}
      <Skeleton className="h-9 w-64 rounded-full" />

      {/* 3 table rows */}
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    </main>
  )
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text) } catch { /* ignore */ }
}

// ─── Today's date in YYYY-MM-DD (IST) ────────────────────────────────────────

function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) // 'en-CA' gives YYYY-MM-DD
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OrganizationMentorshipPage() {
  const { organizationId } = useParams<{ organizationId: string }>()
  const pathname  = usePathname()
  const role      = pathname.split('/')[1] || 'admin'
  const { user }  = getUser()
  const orgId     = organizationId || String(user?.orgId ?? '')

  const attentionHref   = `/${role}/organizations/${orgId}/mentorship/attention`

  // ── UI state ────────────────────────────────────────────────────────────────
  // selectedCourseId is null = "All courses", a number = specific course
  const [selectedCourseId,  setSelectedCourseId]  = useState<number | null>(null)
  const [attentionFilter,   setAttentionFilter]   = useState(false)
  const [tableOffset,       setTableOffset]       = useState(0)
  const TABLE_LIMIT = 50

  // ── Date state ──────────────────────────────────────────────────────────────
  const defaultDate = todayIST()
  const [date, setDate] = useState(defaultDate)

  // ── Overview — unfiltered, always all courses (for the course pills) ─────────
  const {
    overview: allCoursesOverview,
    loading: overviewLoading,
  } = useAdminMentorOverview(orgId, date)

  // ── Overview — filtered by selected course (for stats) ───────────────────────
  const {
    overview: filteredOverview,
  } = useAdminMentorOverview(orgId, date, selectedCourseId ?? undefined)

  // Use filtered stats when a course is selected, otherwise use the all-courses overview
  const activeOverview = selectedCourseId ? filteredOverview : allCoursesOverview

  // ── Sessions table ──────────────────────────────────────────────────────────
  const {
    sessions: tableSessions,
    counts,
    total: tableTotal,
    loading: sessionsLoading,
    error:   sessionsError,
    refetch: refetchSessions,
  } = useAdminMentorSessions({
    orgId,
    date,
    bootcampId: selectedCourseId ?? undefined,
    limit:  TABLE_LIMIT,
    offset: tableOffset,
  })

  // ── Live now ────────────────────────────────────────────────────────────────
  const {
    sessions:            liveSessionsRaw,
    attentionSessions,
    total:               liveTotal,
    needsAttentionCount,
    loading:             liveLoading,
    stale:               liveStale,
    refetch:             refetchLive,
  } = useLiveMentorSessions(orgId, selectedCourseId ?? undefined)

  // ── Derived ────────────────────────��────────────────────────────────────────

  // Course pills — always from the unfiltered overview so all courses stay visible
  const courseOptions = useMemo(
    () => (allCoursesOverview?.courses ?? []),
    [allCoursesOverview]
  )

  // Live sessions are already filtered server-side by bootcampId
  const visibleLiveSessions = liveSessionsRaw

  // attentionSessions comes directly from the hook (needsAttention === true filtered there)
  const displayedLive = attentionFilter ? attentionSessions : visibleLiveSessions

  // Stats — from the filtered overview (or all-courses if no filter)
  const stats = {
    sessionsToday:    activeOverview?.stats.sessionsToday    ?? 0,
    liveNow:          activeOverview?.stats.liveNow          ?? liveTotal,
    needAttentionNow: activeOverview?.stats.needAttentionNow ?? needsAttentionCount,
    completedToday:   activeOverview?.stats.completedToday   ?? counts.completed,
    noShowsToday:     activeOverview?.stats.noShowsToday     ?? counts.no_show,
  }

  const { downloadCsv: exportCsv, exporting, error: exportError } = useAdminMentorExport()

  // ── CSV download — calls the export API (all pages, server-ordered columns) ──
  const downloadCsv = () => exportCsv({
    orgId,
    from: date,
    to:   date,
    ...(selectedCourseId ? { bootcampId: selectedCourseId } : {}),
  })

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <main className="min-h-full bg-[#fbfaf8] px-4 py-6 text-[#17232b] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px] space-y-[18px]">

        {/* ── Header ── */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[25px] text-left font-bold leading-tight">Mentorship</h1>
            <p className="mt-1 text-[13px] text-slate-600">
              All courses in your organisation with mentorship turned on.
            </p>
          </div>
          <div className="flex gap-2">
            {/* Date picker */}
            <label className="relative flex h-9 items-center gap-2 rounded-md border border-[#e7e1da] bg-white px-3 text-xs">
              <CalendarDays className="h-4 w-4" />
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value || defaultDate)
                  setTableOffset(0)
                }}
                className="bg-transparent outline-none"
              />
            </label>
            <Button variant="outline" size="sm" className="h-9 bg-white text-xs" onClick={downloadCsv} disabled={exporting}>
              <Download className={`mr-2 h-4 w-4 ${exporting ? 'animate-spin' : ''}`} />
              {exporting ? 'Exporting…' : 'Download CSV'}
            </Button>
            {exportError && (
              <span className="text-xs text-red-600">{exportError}</span>
            )}
          </div>
        </header>

        {/* ── Course filter pills ── */}
        <section aria-label="Filter by course" className="flex flex-wrap items-center gap-2 text-xs">
          <span className="mr-1 text-slate-600">Course</span>
          {/* "All courses" pill */}
          <button
            onClick={() => { setSelectedCourseId(null); setTableOffset(0) }}
            className={`rounded-full border px-3 py-2 transition-colors
              ${selectedCourseId === null
                ? 'border-[#28622f] bg-[#28622f] font-semibold text-white'
                : 'border-[#e7e1da] bg-white hover:bg-slate-50'}`}
          >
            All courses ({courseOptions.length})
          </button>
          {/* One pill per course */}
          {courseOptions.map((course) => (
            <button
              key={course.id}
              onClick={() => { setSelectedCourseId(course.id); setTableOffset(0) }}
              className={`rounded-full border px-3 py-2 transition-colors
                ${selectedCourseId === course.id
                  ? 'border-[#28622f] bg-[#28622f] font-semibold text-white'
                  : 'border-[#e7e1da] bg-white hover:bg-slate-50'}`}
            >
              {course.name}
            </button>
          ))}
        </section>

        {/* ── Stat cards ── */}
        <section aria-label="Today's summary" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {[
            { label: 'Sessions today',    value: overviewLoading ? '…' : stats.sessionsToday,    Icon: CalendarDays,  color: 'text-green-800', alert: false },
            { label: 'Live now',          value: liveLoading     ? '…' : stats.liveNow,           Icon: Video,         color: 'text-blue-600',  alert: false },
            { label: 'Need attention now',value: liveLoading     ? '…' : stats.needAttentionNow,  Icon: AlertTriangle, color: 'text-red-600',   alert: true  },
            { label: 'Completed today',   value: overviewLoading ? '…' : stats.completedToday,   Icon: CheckCircle2,  color: 'text-green-600', alert: false },
            { label: 'No-shows today',    value: overviewLoading ? '…' : stats.noShowsToday,     Icon: UserRoundX,    color: 'text-slate-600', alert: false },
          ].map(({ label, value, Icon, color, alert }) => (
            <article
              key={label}
              onClick={alert ? () => setAttentionFilter((f) => !f) : undefined}
              className={`relative min-h-[102px] rounded-lg border bg-white px-3.5 py-3.5 transition-shadow
                ${alert ? 'cursor-pointer select-none hover:shadow-md' : ''}
                ${alert && attentionFilter
                  ? 'border-red-400 ring-2 ring-red-200'
                  : alert ? 'border-red-300' : 'border-[#e7e1da]'}`}
            >
              <Icon className={`mb-2 h-[17px] w-[17px] ${color}`} />
              {alert && (
                <span className={`absolute right-3 top-4 flex items-center gap-1 text-[10px] font-semibold
                  ${attentionFilter ? 'text-red-600' : 'text-red-400'}`}>
                  {attentionFilter ? 'Filtering ✓' : 'Show only these'}
                </span>
              )}
              <div className={`text-[22px] font-bold leading-none ${alert ? 'text-red-700' : ''}`}>
                {value}
              </div>
              <p className="mt-1 text-xs text-slate-600">{label}</p>
            </article>
          ))}
        </section>

        {/* ── Attention banner ── */}
        {attentionFilter && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm">
            <p className="text-slate-700">
              <span className="font-semibold text-slate-900">
                Showing {attentionSessions.length} that need attention.
              </span>{' '}
              Mentor or student hasn&apos;t joined 5+ min after start.
            </p>
            <div className="flex shrink-0 gap-2">
              <Link href={attentionHref}>
                <Button size="sm" variant="outline" className="h-8 bg-white text-xs font-semibold">
                  Open focused view
                </Button>
              </Link>
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-white text-xs font-semibold"
                onClick={() => setAttentionFilter(false)}
              >
                Clear filter
              </Button>
            </div>
          </div>
        )}

        {/* ── Live now section ── */}
        <section className="rounded-lg border border-[#e7e1da] bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <CircleDot className="h-3.5 w-3.5 fill-red-600 text-red-600" />
              <h2 className="text-sm font-semibold">Live now</h2>
              <span className="text-slate-600">
                {liveLoading
                  ? 'Loading…'
                  : `${liveTotal} session${liveTotal !== 1 ? 's' : ''} · ${needsAttentionCount} need attention`}
              </span>
              {attentionFilter && (
                <span className="rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600">
                  Filter: Need attention
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => refetchLive()}
              disabled={liveLoading}
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {liveStale && (
            <div className="mb-3 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Last refresh failed — showing data that may be out of date.
            </div>
          )}

        {liveLoading && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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

          {!liveLoading && displayedLive.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">
              {attentionFilter ? 'No sessions need attention right now.' : 'No live sessions right now.'}
            </p>
          )}

          {!liveLoading && displayedLive.length > 0 && (
            <div className="max-h-[500px] overflow-y-auto pr-1">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {displayedLive.map((session) => {
                  const { tone, statusLabel, elapsed, time, mentorJoined, studentJoined, initials } = getLiveCardProps(session)
                  const dotColor   = tone === 'red' ? 'text-red-500'   : tone === 'amber' ? 'text-amber-500'  : tone === 'green' ? 'text-green-600' : 'text-sky-500'
                  const labelColor = tone === 'red' ? 'text-red-600'   : tone === 'amber' ? 'text-amber-600'  : tone === 'green' ? 'text-green-700' : 'text-sky-600'

                  return (
                    <article key={session.bookingId} className={`min-w-0 rounded-lg border bg-white p-3 ${toneCardClass[tone]}`}>
                      <div className="flex items-center justify-between gap-1">
                        <span className={`flex items-center gap-1 text-[11px] font-semibold ${labelColor}`}>
                          <span className={dotColor}>●</span>{statusLabel}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">{elapsed}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{time}</p>

                      <div className="mt-2 space-y-1.5">
                        {([
                          { person: session.mentor,  role: 'Mentor',  joined: mentorJoined,  avatarClass: 'bg-green-100 text-green-700' },
                          { person: session.student, role: 'Student', joined: studentJoined, avatarClass: 'bg-blue-100 text-blue-700'  },
                        ] as const).map(({ person, role, joined, avatarClass }) => (
                          <div key={person.id} className="flex items-start gap-1.5">
                            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[8px] font-bold ${avatarClass}`}>
                              {initials(person.name)}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-x-1">
                                <span className="truncate text-xs font-semibold text-slate-800">{person.name}</span>
                                <span className="shrink-0 text-[10px] text-slate-400">· {role}</span>
                              </div>
                              <p className={`text-[10px] leading-tight ${joined ? 'text-slate-400' : role === 'Mentor' ? 'font-medium text-red-500' : 'font-medium text-amber-500'}`}>
                                {joined
                                  ? (() => {
                                      // No valid joinedAt -> plain "Joined" (formatting an Invalid Date throws)
                                      const joinedDate = person.joinedAt ? new Date(person.joinedAt) : null
                                      return joinedDate && !Number.isNaN(joinedDate.getTime())
                                        ? `Joined ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(joinedDate)}`
                                        : 'Joined'
                                    })()
                                  : 'Not joined yet'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-2.5 flex items-center gap-1.5">
                        <Button
                          size="sm"
                          disabled={!session.meetingLink}
                          className="h-7 bg-[#28622f] px-3 text-xs font-medium hover:bg-[#204f26]"
                          onClick={() => session.meetingLink && window.open(session.meetingLink, '_blank')}
                        >
                          Join session
                        </Button>
                        {/* Opens the session's full details on its course Mentorship page */}
                        <Button asChild size="sm" variant="outline" className="h-7 bg-white px-2.5 text-xs">
                          <Link href={`/${role}/organizations/${orgId}/courses/${session.bootcampId}/mentorship?session=${session.bookingId}`}>
                            Details
                          </Link>
                        </Button>
                      </div>

                      {(!mentorJoined || !studentJoined) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {!mentorJoined && (
                            <Button size="sm" variant="outline" className="h-7 bg-white px-2.5 text-xs" onClick={() => copyText(session.mentor.email)}>
                              <Mail className="mr-1 h-3 w-3" />Mentor email
                            </Button>
                          )}
                          {!studentJoined && (
                            <Button size="sm" variant="outline" className="h-7 bg-white px-2.5 text-xs" onClick={() => copyText(session.student.email)}>
                              <Mail className="mr-1 h-3 w-3" />Student email
                            </Button>
                          )}
                          <Button size="sm" variant="outline" className="h-7 border-red-200 bg-white px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700">
                            Cancel
                          </Button>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </div>
          )}
        </section>

        {/* ── Sessions table ── */}
        <section className="overflow-hidden rounded-lg border border-[#e7e1da] bg-white">
          <div className="flex items-center justify-between px-4 pb-3 pt-4">
            <h2 className="text-sm font-semibold">Today&apos;s sessions</h2>
            <CourseBookingsButton
              selectedCourseId={selectedCourseId}
              courseOptions={courseOptions}
              role={role}
              orgId={orgId}
            />
          </div>

          {sessionsError && (
            <p role="alert" className="px-4 py-3 text-xs text-red-700">{sessionsError}</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="border-b border-[#eee9e3] text-slate-600">
                <tr>
                  {['Time', 'Course', 'Batch', 'Mentor', 'Student', 'Credits', 'Status', 'Attendance', ''].map((h) => (
                    <th key={h} className="px-3.5 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sessionsLoading && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">Loading sessions…</td>
                  </tr>
                )}
                {!sessionsLoading && !sessionsError && tableSessions.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-slate-500">No mentorship sessions found.</td>
                  </tr>
                )}
                {!sessionsLoading && tableSessions.map((row) => {
                  const status     = getSessionStatus(row)
                  const attendance = getAttendanceLabel(row)

                  const statusTone =
                    status === 'Completed'  ? 'bg-green-50 text-green-800' :
                    status === 'Missed'     ? 'bg-amber-50 text-amber-800' :
                    status === 'Cancelled'  ? 'bg-stone-100 text-stone-700' :
                                              'bg-sky-50 text-sky-800'

                  const attendanceTone =
                    attendance === 'Both joined'    ? 'bg-green-50 text-green-800' :
                    attendance.toLowerCase().includes('no-show') ? 'bg-red-50 text-red-700' :
                    attendance === 'Nobody joined'  ? 'bg-red-50 text-red-700' :
                                                      'bg-slate-50 text-slate-700'

                  const creditsLeft  = row.credits?.left  ?? 0
                  const creditsTotal = row.credits?.total ?? 0
                  const creditTone =
                    creditsLeft === 0   ? 'bg-red-50 text-red-700' :
                    creditsLeft === 1   ? 'bg-amber-100 text-amber-800' :
                                          'bg-green-50 text-green-800'

                  return (
                    <tr key={row.bookingId} className="border-b border-[#eee9e3] last:border-0 hover:bg-slate-50">
                      <td className="whitespace-nowrap px-3.5 py-3.5 font-medium">
                        {fmtTimeRange(row.slotStart, row.slotEnd)}
                      </td>
                      <td className="px-3.5 py-3.5">{row.courseName}</td>
                      <td className="px-3.5 py-3.5 text-slate-500">{row.batchName ?? '—'}</td>
                      <td className="px-3.5 py-3.5">{row.mentor?.name || '—'}</td>
                      <td className="px-3.5 py-3.5">{row.student?.name || '—'}</td>
                      <td className="px-3.5 py-3.5">
                        <span className={`whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold ${creditTone}`}>
                          <span className="mr-1">●</span>{creditsLeft} of {creditsTotal} left
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5">
                        <span className={`whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${statusTone}`}>
                          <span className="mr-1">●</span>{status}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5">
                        <span className={`whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold ${attendanceTone}`}>
                          <span className="mr-1">●</span>{attendance}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5">
                        {row.recording?.url ? (
                          <a
                            href={row.recording.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center rounded-md border border-[#e7e1da] bg-white px-3 hover:bg-stone-50"
                          >
                            Recording
                          </a>
                        ) : (
                          <span className="inline-flex h-8 items-center rounded-md border border-[#e7e1da] bg-white px-3 text-slate-400">
                            {row.recording?.status === 'processing' ? 'Processing' : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#eee9e3] px-4 py-3 text-xs text-slate-500">
            <span>
              {tableTotal > 0
                ? `Showing ${tableOffset + 1}–${Math.min(tableOffset + TABLE_LIMIT, tableTotal)} of ${tableTotal}`
                : `Showing ${tableSessions.length} session${tableSessions.length !== 1 ? 's' : ''}`}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={sessionsLoading || tableOffset === 0}
                onClick={() => setTableOffset(Math.max(0, tableOffset - TABLE_LIMIT))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={sessionsLoading || tableSessions.length < TABLE_LIMIT || tableOffset + TABLE_LIMIT >= tableTotal}
                onClick={() => setTableOffset(tableOffset + TABLE_LIMIT)}
              >
                Next
              </Button>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
