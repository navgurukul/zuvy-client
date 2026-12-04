'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  CalendarDays, CheckCircle2, Download, AlertTriangle,
  UserRoundX, Video, CircleDot, ChevronDown, RefreshCw, Mail, VideoOff, ChevronRight,
} from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTablePagination } from '@/app/_components/datatable/data-table-pagination'
import { POSITION } from '@/utils/constant'
import { useAdminMentorOverview } from '@/app/[admin]/hooks/useAdminMentorOverview'
import type { OverviewCourse } from '@/app/[admin]/hooks/useAdminMentorOverview'
import { useAdminMentorSessions } from '@/app/[admin]/hooks/useAdminMentorSessions'
import type { AdminMentorSession } from '@/app/[admin]/hooks/useAdminMentorSessions'
import { useAdminMentorExport } from '@/app/[admin]/hooks/useAdminMentorExport'
import { useLiveMentorSessions } from '@/app/[admin]/hooks/useLiveMentorSessions'
import type { LiveMentorSession } from '@/app/[admin]/hooks/useLiveMentorSessions'
import { useAdminJoinMentorSession } from '@/app/[admin]/hooks/useAdminJoinMentorSession'
import { getLiveJoinStatusDisplay, getLiveParticipantPresence, LIVE_TONE_CLASSES } from '@/utils/liveMentorSessionStatus'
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

/**
 * Card status from the server's joinStatus, and each person's line from joined /
 * inMeeting / leftAt. Never from notJoined: it only fills 5 min after the start, so
 * before that both people read as joined.
 */
function getLiveCardProps(session: LiveMentorSession) {
  const { status, label: statusLabel, tone } = getLiveJoinStatusDisplay(session)
  const mentorPresence  = getLiveParticipantPresence(session.mentor)
  const studentPresence = getLiveParticipantPresence(session.student)
  const canNudge = status !== 'starting_soon' && status !== 'ended'

  const slotStart   = new Date(session.slotStart)
  const minutesLate = session.minutesSinceStart ?? Math.floor((Date.now() - slotStart.getTime()) / 60_000)
  const elapsed     = minutesLate < 0 ? `in ${Math.abs(minutesLate)} min` : `${minutesLate} min in`
  const time        = fmtTimeRange(session.slotStart, session.slotEnd)
  const initials    = (name: string) => name.split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()

  return {
    status,
    tone,
    statusLabel,
    elapsed,
    time,
    mentorPresence,
    studentPresence,
    nudgeMentor:  canNudge && mentorPresence.presence !== 'in_meeting',
    nudgeStudent: canNudge && studentPresence.presence !== 'in_meeting',
    initials,
  }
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

// ─── Date range presets (all days are YYYY-MM-DD in IST, as the API expects) ──

/** 'day' = one day picked from the calendar (default: today) */
type DateRangePreset = 'day' | 'last1m' | 'last3m' | 'all'

const DATE_RANGE_LABEL: Record<Exclude<DateRangePreset, 'day'>, string> = {
  last1m: 'Last 1 month',
  last3m: 'Last 3 months',
  all: 'All time',
}

/**
 * The CSV export accepts at most this many days (server EXPORT_MAX_RANGE_DAYS) and has
 * no "all" range, so "All time" downloads the widest window it allows. The sessions
 * list has no cap: "All time" there is range=all.
 */
const EXPORT_MAX_RANGE_DAYS = 366
/** The "All time" CSV reaches this far ahead, for upcoming sessions; the rest is the past */
const ALL_TIME_UPCOMING_DAYS = 60

const parseDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
const toDay = (date: Date) => date.toISOString().slice(0, 10)

function addDays(day: string, days: number) {
  const date = parseDay(day)
  date.setUTCDate(date.getUTCDate() + days)
  return toDay(date)
}

/** Same day `months` earlier, clamped to the month's last day (31 Mar - 1 month = 28/29 Feb) */
function subtractMonths(day: string, months: number) {
  const date = parseDay(day)
  const targetMonth = date.getUTCMonth() - months
  const lastDayOfTarget = new Date(Date.UTC(date.getUTCFullYear(), targetMonth + 1, 0)).getUTCDate()
  return toDay(new Date(Date.UTC(date.getUTCFullYear(), targetMonth, Math.min(date.getUTCDate(), lastDayOfTarget))))
}

/** "Today, 4 Dec" or "Wed, 2 Dec" */
function fmtDayLabel(day: string, today: string) {
  const date = parseDay(day)
  const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
  if (day === today) return `Today, ${dayMonth}`
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(date)
  return `${weekday}, ${dayMonth}`
}

/**
 * From/to days for a preset. "Last N months" end today. For "All time" this is the
 * CSV window only (the export's 366-day maximum: the next 60 days plus the ~10 months
 * before); the sessions list asks for range=all instead, with no date bound.
 */
function getDateRange(preset: DateRangePreset, day: string, today: string) {
  switch (preset) {
    case 'last1m': return { from: subtractMonths(today, 1), to: today }
    case 'last3m': return { from: subtractMonths(today, 3), to: today }
    case 'all': {
      const to = addDays(today, ALL_TIME_UPCOMING_DAYS)
      return { from: addDays(to, -(EXPORT_MAX_RANGE_DAYS - 1)), to }
    }
    case 'day':
    default:       return { from: day, to: day }
  }
}

/** "3 Feb 2026" for a YYYY-MM-DD day */
function fmtFullDay(day: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(parseDay(day))
}

/** "Fri 27 Nov" for a session's start, used when the table spans several days */
function fmtSessionDay(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(date)
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OrganizationMentorshipPage() {
  const { organizationId } = useParams<{ organizationId: string }>()
  const pathname  = usePathname()
  const router    = useRouter()
  const role      = pathname.split('/')[1] || 'admin'
  const { user }  = getUser()
  const orgId     = organizationId || String(user?.orgId ?? '')

  const attentionHref   = `/${role}/organizations/${orgId}/mentorship/attention`

  // ── UI state ────────────────────────────────────────────────────────────────
  // selectedCourseId is null = "All courses", a number = specific course
  const [selectedCourseId,  setSelectedCourseId]  = useState<number | null>(null)
  const [attentionFilter,   setAttentionFilter]   = useState(false)
  const [tableOffset,       setTableOffset]       = useState(0)
  // Page size and page come from the URL (?limit=&page=), like the course Bookings
  // table; DataTablePagination reads and writes them and reports the offset.
  const searchParams = useSearchParams()
  const tableLimit = Number(searchParams.get('limit') || POSITION) || Number(POSITION)
  /** Back to page 1 after a filter change (course, day or period) */
  const resetTablePage = () => {
    setTableOffset(0)
    if ((searchParams.get('page') ?? '1') === '1') return
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', '1')
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  // ── Date state ──────────────────────────────────────────────────────────────
  // `date` is the day picked from the calendar (default today); `rangePreset`
  // switches the table, the session counts and the CSV to a longer period.
  const defaultDate = todayIST()
  const [date, setDate] = useState(defaultDate)
  const [rangePreset, setRangePreset] = useState<DateRangePreset>('day')
  const isDayView = rangePreset === 'day'
  const dateRange = useMemo(() => getDateRange(rangePreset, date, defaultDate), [rangePreset, date, defaultDate])
  const periodLabel = isDayView ? fmtDayLabel(date, defaultDate) : DATE_RANGE_LABEL[rangePreset]
  const isTodayView = isDayView && date === defaultDate

  // The calendar opens only from its icon (a hidden native date input does the picking)
  const dateInputRef = useRef<HTMLInputElement>(null)
  const openDatePicker = () => {
    const input = dateInputRef.current
    if (!input) return
    try {
      if (typeof input.showPicker === 'function') input.showPicker()
      else input.click()
    } catch {
      input.focus()
      input.click()
    }
  }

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
    // One day or a period (YYYY-MM-DD in IST); "All time" is range=all, with no date bound
    ...(rangePreset === 'all'
      ? { range: 'all' as const }
      : { from: dateRange.from, to: dateRange.to }),
    bootcampId: selectedCourseId ?? undefined,
    limit:  tableLimit,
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

  // Admins join through a registered Zoom link (no registration form / waiting room)
  const { joinSession, joiningBookingId } = useAdminJoinMentorSession()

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

  // Stats — one day: from the overview (filtered by course when one is picked).
  // A longer period: sessions / completed / no-shows come from the table's counts
  // for that period (the overview only counts single days). Live now and Need
  // attention are always right now.
  const stats = isDayView
    ? {
        sessions:         activeOverview?.stats.sessionsToday    ?? 0,
        liveNow:          activeOverview?.stats.liveNow          ?? liveTotal,
        needAttentionNow: activeOverview?.stats.needAttentionNow ?? needsAttentionCount,
        completed:        activeOverview?.stats.completedToday   ?? counts.completed,
        noShows:          activeOverview?.stats.noShowsToday     ?? counts.no_show,
      }
    : {
        sessions:         counts.all,
        liveNow:          activeOverview?.stats.liveNow          ?? liveTotal,
        needAttentionNow: activeOverview?.stats.needAttentionNow ?? needsAttentionCount,
        completed:        counts.completed,
        noShows:          counts.no_show,
      }
  const periodStatsLoading = isDayView ? overviewLoading : sessionsLoading
  const statSuffix = isTodayView ? ' today' : ''

  const { downloadCsv: exportCsv, exporting, error: exportError } = useAdminMentorExport()

  // ── CSV download — calls the export API (all pages, server-ordered columns) ──
  // Same window as the table; for "All time", the export's widest window (labelled on the page)
  const downloadCsv = () => exportCsv({
    orgId,
    from: dateRange.from,
    to:   dateRange.to,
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
            {/* Date: the calendar icon picks a day; the dropdown picks a period */}
            <div className="relative flex h-9 items-center rounded-md border border-[#ebe6e0] bg-[#fbfaf8] text-sm text-[#212c26]">
              <button
                type="button"
                aria-label="Pick a day from the calendar"
                title="Pick a day"
                onClick={openDatePicker}
                className="flex h-full items-center rounded-l-md pl-3 pr-2 text-[#506259] hover:text-[#212c26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5e2b]"
              >
                <CalendarDays className="h-4 w-4" />
              </button>
              {/* Never clicked directly (pointer-events-none): it only anchors the native calendar */}
              <input
                ref={dateInputRef}
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                value={date}
                max={addDays(defaultDate, 365)}
                onChange={(e) => {
                  setDate(e.target.value || defaultDate)
                  setRangePreset('day')
                  resetTablePage()
                }}
                className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
              />
              <Select
                value={isDayView ? (isTodayView ? 'today' : 'day') : rangePreset}
                onValueChange={(value) => {
                  if (value === 'today') {
                    setDate(defaultDate)
                    setRangePreset('day')
                  } else if (value !== 'day') {
                    setRangePreset(value as DateRangePreset)
                  }
                  resetTablePage()
                }}
              >
                <SelectTrigger
                  aria-label="Date range"
                  className="h-full min-w-[150px] gap-2 rounded-l-none border-0 bg-transparent pl-1.5 pr-3 text-sm font-normal shadow-none focus:ring-0 focus:ring-offset-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2b5e2b] [&>span]:text-sm"
                >
                  <SelectValue>{periodLabel}</SelectValue>
                </SelectTrigger>
                {/* Item labels are <span>s, which globals.css would size at 16px */}
                <SelectContent align="end" className="[&_span]:text-sm">
                  <SelectItem value="today">Today</SelectItem>
                  {/* A day picked from the calendar shows here while it's selected */}
                  {isDayView && !isTodayView && <SelectItem value="day">{periodLabel}</SelectItem>}
                  <SelectItem value="last1m">{DATE_RANGE_LABEL.last1m}</SelectItem>
                  <SelectItem value="last3m">{DATE_RANGE_LABEL.last3m}</SelectItem>
                  <SelectItem value="all">{DATE_RANGE_LABEL.all}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-9 bg-white text-xs"
              onClick={downloadCsv}
              disabled={exporting}
              title={rangePreset === 'all'
                ? `Downloads ${fmtFullDay(dateRange.from)} – ${fmtFullDay(dateRange.to)} (one export can include at most 366 days)`
                : undefined}
            >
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
            onClick={() => { setSelectedCourseId(null); resetTablePage() }}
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
              onClick={() => { setSelectedCourseId(course.id); resetTablePage() }}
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
        <section aria-label={`Summary · ${periodLabel}`} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {[
            { label: `Sessions${statSuffix}`,  value: periodStatsLoading ? '…' : stats.sessions,         Icon: CalendarDays,  color: 'text-green-800', alert: false },
            { label: 'Live now',               value: liveLoading        ? '…' : stats.liveNow,          Icon: Video,         color: 'text-blue-600',  alert: false },
            { label: 'Need attention now',     value: liveLoading        ? '…' : stats.needAttentionNow, Icon: AlertTriangle, color: 'text-red-600',   alert: true  },
            { label: `Completed${statSuffix}`, value: periodStatsLoading ? '…' : stats.completed,        Icon: CheckCircle2,  color: 'text-green-600', alert: false },
            { label: `No-shows${statSuffix}`,  value: periodStatsLoading ? '…' : stats.noShows,          Icon: UserRoundX,    color: 'text-slate-600', alert: false },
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
                  const { status, tone, statusLabel, elapsed, time, mentorPresence, studentPresence, nudgeMentor, nudgeStudent, initials } = getLiveCardProps(session)
                  const canShowCancel = status !== 'in_progress' && status !== 'ended'
                  const toneClasses = LIVE_TONE_CLASSES[tone]
                  const dotColor   = toneClasses.dot
                  const labelColor = toneClasses.label

                  return (
                    <article key={session.bookingId} className={`min-w-0 rounded-lg border bg-white p-3 ${toneClasses.card}`}>
                      <div className="flex items-center justify-between gap-1">
                        <span className={`flex items-center gap-1 text-[11px] font-semibold ${labelColor}`}>
                          <span className={dotColor}>●</span>{statusLabel}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">{elapsed}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{time}</p>

                      <div className="mt-2 space-y-1.5">
                        {([
                          { person: session.mentor,  role: 'Mentor',  presence: mentorPresence,  avatarClass: 'bg-green-100 text-green-700' },
                          { person: session.student, role: 'Student', presence: studentPresence, avatarClass: 'bg-blue-100 text-blue-700'  },
                        ] as const).map(({ person, role, presence, avatarClass }) => (
                          <div key={person.id} className="flex items-start gap-1.5">
                            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[8px] font-bold ${avatarClass}`}>
                              {initials(person.name)}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-x-1">
                                <span className="truncate text-xs font-semibold text-slate-800">{person.name}</span>
                                <span className="shrink-0 text-[10px] text-slate-400">· {role}</span>
                              </div>
                              <p className={`text-[10px] leading-tight ${presence.presence === 'in_meeting' ? 'text-slate-400' : presence.presence === 'left' ? 'font-medium text-amber-600' : role === 'Mentor' ? 'font-medium text-red-500' : 'font-medium text-amber-500'}`}>
                                {presence.label}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-2.5 flex items-center gap-1.5">
                        <Button
                          size="sm"
                          disabled={!session.meetingLink || joiningBookingId === session.bookingId}
                          className="h-7 bg-[#28622f] px-3 text-xs font-medium hover:bg-[#204f26]"
                          onClick={() => void joinSession(session.bookingId)}
                        >
                          {joiningBookingId === session.bookingId ? 'Joining…' : 'Join session'}
                        </Button>
                        {/* Opens the session's full details on its course Mentorship page */}
                        <Button asChild size="sm" variant="outline" className="h-7 bg-white px-2.5 text-xs">
                          <Link href={`/${role}/organizations/${orgId}/courses/${session.bootcampId}/mentorship?session=${session.bookingId}`}>
                            Details
                          </Link>
                        </Button>
                      </div>

                      {(nudgeMentor || nudgeStudent || canShowCancel) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {nudgeMentor && (
                            <Button size="sm" variant="outline" className="h-7 bg-white px-2.5 text-xs" onClick={() => copyText(session.mentor.email)}>
                              <Mail className="mr-1 h-3 w-3" />Mentor email
                            </Button>
                          )}
                          {nudgeStudent && (
                            <Button size="sm" variant="outline" className="h-7 bg-white px-2.5 text-xs" onClick={() => copyText(session.student.email)}>
                              <Mail className="mr-1 h-3 w-3" />Student email
                            </Button>
                          )}
                          {canShowCancel && (
                            <Button size="sm" variant="outline" className="h-7 border-red-200 bg-white px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700">
                              Cancel
                            </Button>
                          )}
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
            <h2 className="text-sm font-semibold">
              {isTodayView ? "Today's sessions" : `Sessions · ${periodLabel}`}
              {/* The table is every session; the CSV export is capped at 366 days, so say what it covers */}
              {rangePreset === 'all' && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  CSV covers {fmtFullDay(dateRange.from)} – {fmtFullDay(dateRange.to)}
                </span>
              )}
            </h2>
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
                  {[isDayView ? 'Time' : 'Date and time', 'Course', 'Batch', 'Mentor', 'Student', 'Credits', 'Status', 'Attendance', ''].map((h) => (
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
                        {/* Over several days, each row needs its date too */}
                        {!isDayView && <div>{fmtSessionDay(row.slotStart)}</div>}
                        <div className={isDayView ? '' : 'mt-0.5 text-[11px] font-normal text-slate-500'}>
                          {fmtTimeRange(row.slotStart, row.slotEnd)}
                        </div>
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

          {/* Pagination: server-side (limit/offset/total), same bar as the course Bookings table */}
          <div className="border-t border-[#eee9e3] px-4 pb-2 pt-3">
            <span className="text-[13px] text-slate-500">
              {tableTotal > 0
                ? `Showing ${Math.min(tableOffset + 1, tableTotal)}–${Math.min(tableOffset + tableLimit, tableTotal)} of ${tableTotal}`
                : `Showing ${tableSessions.length} session${tableSessions.length !== 1 ? 's' : ''}`}
            </span>
            <DataTablePagination
              totalStudents={tableTotal}
              lastPage={Math.max(1, Math.ceil(tableTotal / tableLimit))}
              pages={Math.max(1, Math.ceil(tableTotal / tableLimit))}
              fetchStudentData={setTableOffset}
            />
          </div>
        </section>
      </div>
    </main>
  )
}
