'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  CalendarDays, CheckCircle2, Download, AlertTriangle,
  UserRoundX, Video, ChevronRight,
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
import { useLiveMentorSessions, type LiveMentorSession } from '@/app/[admin]/hooks/useLiveMentorSessions'
import { useAdminJoinMentorSession } from '@/app/[admin]/hooks/useAdminJoinMentorSession'
import { useAdminCancelMentorSession, type AdminSessionCancellationAskedBy } from '@/app/[admin]/hooks/useAdminCancelMentorSession'
import { useAdminAnswerReschedule, type RescheduleDecision } from '@/app/[admin]/hooks/useAdminAnswerReschedule'
import { useMentorSessionDetails } from '@/app/[admin]/hooks/useMentorSessionDetails'
import { LiveMentorSessionsSection } from '@/app/[admin]/_components/LiveMentorSessionsSection'
import { CancelMentorSessionDialog, type CancelSessionDetails } from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/(courseTabs)/mentorship/_components/CancelMentorSessionDialog'
import { MentorSessionDetailsPanel } from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/(courseTabs)/mentorship/_components/MentorSessionDetailsPanel'
import { toMentorshipBooking, type MentorshipBooking } from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/(courseTabs)/mentorship/_components/columns'
import { toast } from '@/components/ui/use-toast'
import { getUser } from '@/store/store'

// ─── CourseBookingsButton ─────────────────────────────────────────────────────
// - Single course selected → clicking navigates directly to that course
// - All courses → clicking opens a dropdown to pick which course to open

interface CourseBookingsButtonProps {
  selectedCourseId: number | null
  courseOptions: OverviewCourse[]
  role: string
  orgId: string
  /** This page's URL (with its filters): the course page's Back link returns here */
  returnTo: string
}

function CourseBookingsButton({ selectedCourseId, courseOptions, role, orgId, returnTo }: CourseBookingsButtonProps) {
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
    `/${role}/organizations/${orgId}/courses/${courseId}/mentorship?returnTo=${encodeURIComponent(returnTo)}`

  // Single course selected — go directly
  if (selectedCourseId !== null) {
    return (
      <Link
        href={courseHref(selectedCourseId)}
        className="text-xs font-medium text-green-800 dark:text-green-300 underline underline-offset-2"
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
        className="flex items-center gap-1 text-xs font-medium text-green-800 dark:text-green-300 underline underline-offset-2"
      >
        Open a course&apos;s full bookings →
      </button>

      {open && (
        <div className="absolute right-0 top-5 z-20 min-w-[220px] rounded-lg border border-[#e7e1da] dark:border-border bg-white dark:bg-card shadow-lg">
          <p className="border-b border-[#eee9e3] dark:border-border px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-muted-foreground">
            Select a course
          </p>
          <ul className="max-h-64 overflow-y-auto py-1">
            {courseOptions.length === 0 && (
              <li className="px-3 py-2 text-xs text-slate-400 dark:text-muted-foreground">No courses found</li>
            )}
            {courseOptions.map((course) => (
              <li key={course.id}>
                <button
                  onClick={() => {
                    setOpen(false)
                    router.push(courseHref(course.id))
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted"
                >
                  <span className="truncate">{course.name}</span>
                  <ChevronRight className="h-3 w-3 shrink-0 text-slate-400 dark:text-muted-foreground" />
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
 * From/to days for a preset. "Last N months" end today. "All time" has no dates: the
 * sessions list and the CSV export ask for range=all instead.
 */
function getDateRange(preset: DateRangePreset, day: string, today: string) {
  switch (preset) {
    case 'last1m': return { from: subtractMonths(today, 1), to: today }
    case 'last3m': return { from: subtractMonths(today, 3), to: today }
    case 'all':    return { from: '', to: '' }
    case 'day':
    default:       return { from: day, to: day }
  }
}

/** "Fri 27 Nov" for a session's start, used when the table spans several days */
function fmtSessionDay(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(date)
}

/** View / Cancel in the sessions table (same as the course Bookings table) */
const ACTION_BUTTON = 'h-8 border-[#ebe6e0] bg-white px-2.5 text-[13px] font-medium dark:border-border dark:bg-card'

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
  // The filters live in the URL too (?course=&period=&date=, see updateFilters), so
  // coming Back from a course page or the CSV page shows the same view.
  const searchParams = useSearchParams()
  // selectedCourseId is null = "All courses", a number = specific course
  const [selectedCourseId,  setSelectedCourseId]  = useState<number | null>(() => Number(searchParams.get('course')) || null)
  const [attentionFilter,   setAttentionFilter]   = useState(false)
  const [tableOffset,       setTableOffset]       = useState(0)
  // Page size and page come from the URL (?limit=&page=), like the course Bookings
  // table; DataTablePagination reads and writes them and reports the offset.
  const tableLimit = Number(searchParams.get('limit') || POSITION) || Number(POSITION)
  /** This page's URL with its filters: where the course page's and CSV page's Back return */
  const currentHref = searchParams.toString() ? `${pathname}?${searchParams.toString()}` : pathname

  // ── Date state ──────────────────────────────────────────────────────────────
  // `date` is the day picked from the calendar (default today); `rangePreset`
  // switches the table, the session counts and the CSV to a longer period.
  const defaultDate = todayIST()
  const [date, setDate] = useState(() => {
    const day = searchParams.get('date') ?? ''
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : defaultDate
  })
  const [rangePreset, setRangePreset] = useState<DateRangePreset>(() => {
    const period = searchParams.get('period')
    return period === 'last1m' || period === 'last3m' || period === 'all' ? period : 'day'
  })

  /**
   * Change the course and/or period: updates the page, writes them to the URL (left
   * out when default: all courses, today) and goes back to page 1 of the table.
   */
  const updateFilters = (changes: { courseId?: number | null; preset?: DateRangePreset; date?: string }) => {
    const next = {
      courseId: changes.courseId !== undefined ? changes.courseId : selectedCourseId,
      preset:   changes.preset ?? rangePreset,
      date:     changes.date ?? date,
    }
    setSelectedCourseId(next.courseId)
    setRangePreset(next.preset)
    setDate(next.date)
    setTableOffset(0)
    const params = new URLSearchParams(searchParams.toString())
    if (next.courseId) params.set('course', String(next.courseId))
    else params.delete('course')
    if (next.preset !== 'day') params.set('period', next.preset)
    else params.delete('period')
    if (next.preset === 'day' && next.date !== defaultDate) params.set('date', next.date)
    else params.delete('date')
    if (params.has('page')) params.set('page', '1')
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }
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
    refetch: refetchAllCoursesOverview,
  } = useAdminMentorOverview(orgId, date)

  // ── Overview — filtered by selected course (for stats) ───────────────────────
  // Only fetched once a course is picked: with none, it would be the same request
  // as the all-courses overview above
  const {
    overview: filteredOverview,
    refetch: refetchFilteredOverview,
  } = useAdminMentorOverview(orgId, date, selectedCourseId ?? undefined, Boolean(selectedCourseId))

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

  // ── Session details (View / Details) and Cancel ──────────────────────────────
  // Same panel and dialog as the course Mentorship tab. Each session's course is
  // kept with it: the cancel endpoint is per course.
  const { details: sessionDetails, fetchDetails, clearDetails } = useMentorSessionDetails()
  const [sessionToView, setSessionToView] = useState<{ booking: MentorshipBooking; bootcampId: number } | null>(null)
  const panelTimeline = sessionDetails && sessionToView && sessionDetails.bookingId === sessionToView.booking.id
    ? sessionDetails.timeline
    : null
  // The button that is loading a session: "Opening…" shows only there, not on the
  // same booking's button in the other list (Live now vs the table)
  const [opening, setOpening] = useState<{ bookingId: number; from: 'live' | 'table'; action: 'details' | 'cancel' } | null>(null)

  /** The table row / live card has only a summary, so load the full session first */
  const openSessionDetails = useCallback(async (bookingId: number, bootcampId: number, from: 'live' | 'table') => {
    setOpening({ bookingId, from, action: 'details' })
    const details = await fetchDetails(bookingId)
    setOpening(null)
    if (details) setSessionToView({ booking: toMentorshipBooking(details), bootcampId })
    else toast.error({ title: "Couldn't open session details", description: 'Please try again in a moment.' })
  }, [fetchDetails])

  const closeSessionDetails = useCallback(() => {
    setSessionToView(null)
    clearDetails()
  }, [clearDetails])

  const { cancelSession, isCancelling, error: cancelError } = useAdminCancelMentorSession()
  const [sessionToCancel, setSessionToCancel] = useState<{ session: CancelSessionDetails; bootcampId: number } | null>(null)

  /**
   * Live now Cancel: a live card has no credits or batch, so load the session first
   * (the cancel window shows them); if that fails, open it with what the card has.
   */
  const openLiveCancel = useCallback(async (session: LiveMentorSession) => {
    setOpening({ bookingId: session.bookingId, from: 'live', action: 'cancel' })
    const details = await fetchDetails(session.bookingId)
    setOpening(null)
    setSessionToCancel({
      bootcampId: session.bootcampId,
      session: {
        bookingId: session.bookingId,
        mentor: session.mentor.name,
        student: session.student.name,
        slotStart: session.slotStart,
        slotEnd: session.slotEnd,
        courseName: details?.courseName ?? session.bootcampName,
        batchName: details?.batchName ?? session.batchName ?? null,
        creditsLeft: details?.creditsLeft,
        creditsAssigned: details?.creditsAssigned,
      },
    })
  }, [fetchDetails])

  const confirmCancellation = useCallback(async (bookingId: number, askedBy: AdminSessionCancellationAskedBy, cancellationCategory: string, reason: string) => {
    if (!sessionToCancel) return
    const succeeded = await cancelSession(sessionToCancel.bootcampId, bookingId, { askedBy, cancellationCategory, reason })
    if (succeeded) {
      setSessionToCancel(null)
      // The table, its counts, Live now and the stat cards all change
      await Promise.all([refetchSessions(), refetchLive(), refetchAllCoursesOverview(), refetchFilteredOverview()])
    }
  }, [sessionToCancel, cancelSession, refetchSessions, refetchLive, refetchAllCoursesOverview, refetchFilteredOverview])

  const { answerReschedule, answering } = useAdminAnswerReschedule()
  const answerRescheduleFor = useCallback(async (booking: MentorshipBooking, decision: RescheduleDecision) => {
    if (!sessionToView) return
    if (await answerReschedule(sessionToView.bootcampId, booking.id, decision)) {
      closeSessionDetails()
      await Promise.all([refetchSessions(), refetchAllCoursesOverview(), refetchFilteredOverview()])
    }
  }, [sessionToView, answerReschedule, closeSessionDetails, refetchSessions, refetchAllCoursesOverview, refetchFilteredOverview])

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

  // ── CSV download — the export page, with this page's course and period ──────
  // It loads every matching session (not only the table page) and previews the file.
  const exportHref = useMemo(() => {
    const params = new URLSearchParams()
    if (selectedCourseId) {
      params.set('bootcampId', String(selectedCourseId))
      const course = courseOptions.find((c) => c.id === selectedCourseId)
      if (course?.name) params.set('course', course.name)
    }
    if (rangePreset === 'all') params.set('range', 'all')
    else {
      params.set('from', dateRange.from)
      params.set('to', dateRange.to)
    }
    params.set('returnTo', currentHref)
    return `/${role}/organizations/${orgId}/mentorship/export?${params.toString()}`
  }, [selectedCourseId, courseOptions, rangePreset, dateRange, role, orgId, currentHref])

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <main className="min-h-full bg-[#fbfaf8] dark:bg-background px-4 py-6 text-[#17232b] dark:text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px] space-y-[18px]">

        {/* ── Header ── */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[25px] text-left font-bold leading-tight">Mentorship</h1>
            <p className="mt-1 text-[13px] text-slate-600 dark:text-muted-foreground">
              All courses in your organisation with mentorship turned on.
            </p>
          </div>
          <div className="flex gap-2">
            {/* Date: the calendar icon picks a day; the dropdown picks a period */}
            <div className="relative flex h-9 items-center rounded-md border border-[#ebe6e0] dark:border-border bg-[#fbfaf8] dark:bg-background text-sm text-[#212c26] dark:text-foreground">
              <button
                type="button"
                aria-label="Pick a day from the calendar"
                title="Pick a day"
                onClick={openDatePicker}
                className="flex h-full items-center rounded-l-md pl-3 pr-2 text-[#506259] dark:text-muted-foreground hover:text-[#212c26] dark:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b5e2b]"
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
                onChange={(e) => updateFilters({ date: e.target.value || defaultDate, preset: 'day' })}
                className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
              />
              <Select
                value={isDayView ? (isTodayView ? 'today' : 'day') : rangePreset}
                onValueChange={(value) => {
                  if (value === 'today') updateFilters({ date: defaultDate, preset: 'day' })
                  else if (value !== 'day') updateFilters({ preset: value as DateRangePreset })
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
            <Button asChild variant="outline" size="sm" className="h-9 bg-white dark:bg-card text-xs">
              <Link href={exportHref}>
                <Download className="mr-2 h-4 w-4" />
                Download CSV
              </Link>
            </Button>
          </div>
        </header>

        {/* ── Course filter pills ── */}
        <section aria-label="Filter by course" className="flex flex-wrap items-center gap-2 text-xs">
          <span className="mr-1 text-slate-600 dark:text-muted-foreground">Course</span>
          {/* "All courses" pill */}
          <button
            onClick={() => updateFilters({ courseId: null })}
            className={`rounded-full border px-3 py-2 transition-colors
              ${selectedCourseId === null
                ? 'border-[#28622f] bg-[#28622f] font-semibold text-white'
                : 'border-[#e7e1da] dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted'}`}
          >
            All courses ({courseOptions.length})
          </button>
          {/* One pill per course */}
          {courseOptions.map((course) => (
            <button
              key={course.id}
              onClick={() => updateFilters({ courseId: course.id })}
              className={`rounded-full border px-3 py-2 transition-colors
                ${selectedCourseId === course.id
                  ? 'border-[#28622f] bg-[#28622f] font-semibold text-white'
                  : 'border-[#e7e1da] dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted'}`}
            >
              {course.name}
            </button>
          ))}
        </section>

        {/* ── Stat cards ── */}
        <section aria-label={`Summary · ${periodLabel}`} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {[
            { label: `Sessions${statSuffix}`,  value: periodStatsLoading ? '…' : stats.sessions,         Icon: CalendarDays,  color: 'text-green-800 dark:text-green-300', alert: false },
            { label: 'Live now',               value: liveLoading        ? '…' : stats.liveNow,          Icon: Video,         color: 'text-blue-600 dark:text-blue-400',  alert: false },
            { label: 'Need attention now',     value: liveLoading        ? '…' : stats.needAttentionNow, Icon: AlertTriangle, color: 'text-red-600 dark:text-red-400',   alert: true  },
            { label: `Completed${statSuffix}`, value: periodStatsLoading ? '…' : stats.completed,        Icon: CheckCircle2,  color: 'text-green-600 dark:text-green-400', alert: false },
            { label: `No-shows${statSuffix}`,  value: periodStatsLoading ? '…' : stats.noShows,          Icon: UserRoundX,    color: 'text-slate-600 dark:text-muted-foreground', alert: false },
          ].map(({ label, value, Icon, color, alert }) => (
            <article
              key={label}
              onClick={alert ? () => setAttentionFilter((f) => !f) : undefined}
              className={`relative min-h-[102px] rounded-lg border bg-white dark:bg-card px-3.5 py-3.5 transition-shadow
                ${alert ? 'cursor-pointer select-none hover:shadow-md' : ''}
                ${alert && attentionFilter
                  ? 'border-red-400 dark:border-red-700 ring-2 ring-red-200 dark:ring-red-900'
                  : alert ? 'border-red-300 dark:border-red-800' : 'border-[#e7e1da] dark:border-border'}`}
            >
              <Icon className={`mb-2 h-[17px] w-[17px] ${color}`} />
              {alert && (
                <span className={`absolute right-3 top-4 flex items-center gap-1 text-[10px] font-semibold
                  ${attentionFilter ? 'text-red-600 dark:text-red-400' : 'text-red-400'}`}>
                  {attentionFilter ? 'Filtering ✓' : 'Show only these'}
                </span>
              )}
              <div className={`text-[22px] font-bold leading-none ${alert ? 'text-red-700 dark:text-red-300' : ''}`}>
                {value}
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-muted-foreground">{label}</p>
            </article>
          ))}
        </section>

        {/* ── Attention banner ── */}
        {attentionFilter && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-sm">
            <p className="text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-foreground">
                Showing {attentionSessions.length} that need attention.
              </span>{' '}
              Mentor or student hasn&apos;t joined 5+ min after start.
            </p>
            <div className="flex shrink-0 gap-2">
              <Link href={attentionHref}>
                <Button size="sm" variant="outline" className="h-8 bg-white dark:bg-card text-xs font-semibold">
                  Open focused view
                </Button>
              </Link>
              <Button
                size="sm"
                variant="outline"
                className="h-8 bg-white dark:bg-card text-xs font-semibold"
                onClick={() => setAttentionFilter(false)}
              >
                Clear filter
              </Button>
            </div>
          </div>
        )}

        {/* ── Live now (same section as the course Mentorship tab) ── */}
        <LiveMentorSessionsSection
          sessions={displayedLive}
          total={liveTotal}
          needsAttentionCount={needsAttentionCount}
          loading={liveLoading}
          stale={liveStale}
          onRefresh={refetchLive}
          joiningBookingId={joiningBookingId}
          onJoin={(bookingId) => void joinSession(bookingId)}
          opening={opening?.from === 'live' ? opening : null}
          onDetails={(session) => void openSessionDetails(session.bookingId, session.bootcampId, 'live')}
          onCancel={(session) => void openLiveCancel(session)}
          headerExtra={attentionFilter && (
            <span className="rounded-full border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
              Filter: Need attention
            </span>
          )}
          emptyMessage={attentionFilter ? 'No sessions need attention right now' : undefined}
        />

        {/* ── Sessions table ── */}
        <section className="overflow-hidden rounded-lg border border-[#e7e1da] dark:border-border bg-white dark:bg-card">
          <div className="flex items-center justify-between px-4 pb-3 pt-4">
            <h2 className="text-sm font-semibold">
              {isTodayView ? "Today's sessions" : `Sessions · ${periodLabel}`}
            </h2>
            <CourseBookingsButton
              selectedCourseId={selectedCourseId}
              courseOptions={courseOptions}
              role={role}
              orgId={orgId}
              returnTo={currentHref}
            />
          </div>

          {sessionsError && (
            <p role="alert" className="px-4 py-3 text-xs text-red-700 dark:text-red-300">{sessionsError}</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-xs">
              <thead className="border-b border-[#eee9e3] dark:border-border text-slate-600 dark:text-muted-foreground">
                <tr>
                  {[isDayView ? 'Time' : 'Date and time', 'Course', 'Batch', 'Mentor', 'Student', 'Credits', 'Status', 'Attendance', 'Recording', ''].map((h) => (
                    <th key={h} className="px-3.5 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sessionsLoading && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-500 dark:text-muted-foreground">Loading sessions…</td>
                  </tr>
                )}
                {!sessionsLoading && !sessionsError && tableSessions.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-500 dark:text-muted-foreground">No mentorship sessions found.</td>
                  </tr>
                )}
                {!sessionsLoading && tableSessions.map((row) => {
                  const status     = getSessionStatus(row)
                  const attendance = getAttendanceLabel(row)

                  const statusTone =
                    status === 'Completed'  ? 'bg-green-50 dark:bg-green-950/60 text-green-800 dark:text-green-300' :
                    status === 'Missed'     ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300' :
                    status === 'Cancelled'  ? 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300' :
                                              'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'

                  const attendanceTone =
                    attendance === 'Both joined'    ? 'bg-green-50 dark:bg-green-950/60 text-green-800 dark:text-green-300' :
                    attendance.toLowerCase().includes('no-show') ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300' :
                    attendance === 'Nobody joined'  ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300' :
                                                      'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'

                  const creditsLeft  = row.credits?.left  ?? 0
                  const creditsTotal = row.credits?.total ?? 0
                  const creditTone =
                    creditsLeft === 0   ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300' :
                    creditsLeft === 1   ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300' :
                                          'bg-green-50 dark:bg-green-950/60 text-green-800 dark:text-green-300'

                  return (
                    <tr key={row.bookingId} className="border-b border-[#eee9e3] dark:border-border last:border-0 hover:bg-slate-50 dark:hover:bg-muted">
                      <td className="whitespace-nowrap px-3.5 py-3.5 font-medium">
                        {/* Over several days, each row needs its date too */}
                        {!isDayView && <div>{fmtSessionDay(row.slotStart)}</div>}
                        <div className={isDayView ? '' : 'mt-0.5 text-[11px] font-normal text-slate-500 dark:text-muted-foreground'}>
                          {fmtTimeRange(row.slotStart, row.slotEnd)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5">{row.courseName}</td>
                      <td className="px-3.5 py-3.5 text-slate-500 dark:text-muted-foreground">{row.batchName ?? '—'}</td>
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
                            className="inline-flex h-8 items-center rounded-md border border-[#e7e1da] dark:border-border bg-white dark:bg-card px-3 hover:bg-stone-50 dark:hover:bg-muted"
                          >
                            Recording
                          </a>
                        ) : (
                          <span className="inline-flex h-8 items-center rounded-md border border-[#e7e1da] dark:border-border bg-white dark:bg-card px-3 text-slate-400 dark:text-muted-foreground">
                            {row.recording?.status === 'processing' ? 'Processing' : '—'}
                          </span>
                        )}
                      </td>
                      {/* View opens the session panel; Cancel only while the server allows it */}
                      <td className="px-3.5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={opening?.from === 'table' && opening.bookingId === row.bookingId}
                            onClick={() => void openSessionDetails(row.bookingId, row.bootcampId, 'table')}
                            className={ACTION_BUTTON}
                          >
                            {opening?.from === 'table' && opening.bookingId === row.bookingId ? 'Opening…' : 'View'}
                          </Button>
                          {row.canCancel && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setSessionToCancel({
                                bootcampId: row.bootcampId,
                                session: {
                                  bookingId: row.bookingId,
                                  mentor: row.mentor?.name ?? '—',
                                  student: row.student?.name ?? '—',
                                  slotStart: row.slotStart,
                                  slotEnd: row.slotEnd,
                                  courseName: row.courseName,
                                  batchName: row.batchName,
                                  creditsLeft: row.credits?.left,
                                  creditsAssigned: row.credits?.total,
                                },
                              })}
                              className={`${ACTION_BUTTON} border-red-300 dark:border-red-900 text-[#b12020] hover:text-[#b12020] dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-400`}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination: server-side (limit/offset/total), same bar as the course Bookings table */}
          <div className="border-t border-[#eee9e3] dark:border-border px-4 pb-2 pt-3">
            <span className="text-[13px] text-slate-500 dark:text-muted-foreground">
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

      <CancelMentorSessionDialog
        open={Boolean(sessionToCancel)}
        session={sessionToCancel?.session ?? null}
        submitting={isCancelling}
        error={cancelError}
        onOpenChange={(open) => { if (!open) setSessionToCancel(null) }}
        onConfirm={confirmCancellation}
      />
      <MentorSessionDetailsPanel
        booking={sessionToView?.booking ?? null}
        timeline={panelTimeline}
        open={Boolean(sessionToView)}
        onOpenChange={(open) => { if (!open) closeSessionDetails() }}
        onCancel={(booking) => {
          if (!sessionToView) return
          const session = booking.session
          setSessionToCancel({
            bootcampId: sessionToView.bootcampId,
            session: {
              bookingId: booking.id,
              mentor: booking.mentor,
              student: booking.student,
              slotStart: booking.slotStart,
              slotEnd: booking.slotEnd,
              courseName: session.courseName,
              batchName: session.batchName,
              creditsLeft: session.creditsLeft,
              creditsAssigned: session.creditsAssigned,
            },
          })
          closeSessionDetails()
        }}
        onAnswerReschedule={(booking, decision) => void answerRescheduleFor(booking, decision)}
        answeringReschedule={answering}
      />
    </main>
  )
}
