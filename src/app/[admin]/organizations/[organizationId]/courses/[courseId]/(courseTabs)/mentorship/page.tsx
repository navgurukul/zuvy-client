'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CalendarDays, CheckCircle2, Clock3, Download, Star, Users, XCircle, Settings, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBootcamps } from '@/app/[admin]/hooks/useBootcamps'
import { useBatchList } from '@/app/[admin]/hooks/useBatchList'
import { useCourseMentors } from '@/app/[admin]/hooks/useCourseMentors'
import { LIFECYCLE_STATE_BY_STATUS, useOrganizationMentorSessions } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { useOrganizationMentorSessionMetrics } from '@/app/[admin]/hooks/useOrganizationMentorSessionMetrics'
import { useAdminCancelMentorSession, type AdminSessionCancellationAskedBy } from '@/app/[admin]/hooks/useAdminCancelMentorSession'
import type { OrganizationMentorSession } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { useCourseLiveMentorSessions } from '@/app/[admin]/hooks/useCourseLiveMentorSessions'
import { CancelMentorSessionDialog, type CancelSessionDetails } from './_components/CancelMentorSessionDialog'
import { MentorshipBookingsTable } from './_components/MentorshipBookingsTable'
import { toMentorshipBooking, type MentorshipBooking } from './_components/columns'
import { MentorSessionDetailsPanel } from './_components/MentorSessionDetailsPanel'
import { useMentorSessionDetails } from '@/app/[admin]/hooks/useMentorSessionDetails'
import { toast } from '@/components/ui/use-toast'
import { POSITION } from '@/utils/constant'
import { LiveMentorSessionsSection, type LiveSessionOpening } from '@/app/[admin]/_components/LiveMentorSessionsSection'
import type { CourseLiveMentorSession } from '@/app/[admin]/hooks/useCourseLiveMentorSessions'
import { useAdminJoinMentorSession } from '@/app/[admin]/hooks/useAdminJoinMentorSession'
import { useAdminAnswerReschedule, type RescheduleDecision } from '@/app/[admin]/hooks/useAdminAnswerReschedule'
import { getCourseData, getUser } from '@/store/store'

function MentorshipPageSkeleton() {
  return (
    <main aria-label="Loading mentorship" className="space-y-5 pb-10 pt-4 text-left">
      {/* Header: title left, button right */}
      <section className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-36" />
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

/**
 * Date range presets: a slot-start lower bound only, so upcoming sessions in the
 * course stay visible ("Last 30 days" = booked for any time from 30 days ago on).
 */
const DATE_RANGE_DAYS: Record<string, number | undefined> = {
  last7: 7,
  last30: 30,
  allTime: undefined,
}

function getDateRange(preset: string) {
  const days = preset in DATE_RANGE_DAYS ? DATE_RANGE_DAYS[preset] : DATE_RANGE_DAYS.last30
  return {
    from: days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString() : '',
    to: '',
  }
}

/** The Mentorship tab of a course that can't show bookings: mentorship off, or not shared with Ops */
function MentorshipOffNotice({ title, body, showSettings }: { title: string; body: string; showSettings: boolean }) {
  const { organizationId, courseId } = useParams<{ organizationId: string; courseId: string }>()
  const pathname = usePathname()
  const settingsHref = `/${pathname.split('/')[1]}/organizations/${organizationId}/courses/${courseId}/settings`
  return (
    <main className="space-y-4 pb-10 pt-4 text-left">
      <section>
        <h1 className="text-xl font-semibold text-foreground">Mentorship</h1>
        <p className="mt-1 text-sm text-muted-foreground">See who booked, what&apos;s live right now, and every session recording for this course.</p>
      </section>
      <div className="flex min-h-[420px] items-center justify-center">
        <Card className="w-full max-w-xl border-border shadow-sm">
          <CardContent className="flex flex-col items-center px-8 py-11 text-center">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <UserCheck className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
            </div>
            <h2 className="font-heading text-xl font-semibold text-foreground">{title}</h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">{body}</p>
            {showSettings && (
              <Button asChild className="mt-6">
                <Link href={settingsHref}><Settings className="mr-2 h-4 w-4" />Go to Settings</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

export default function MentorshipPage() {
  const { courseId } = useParams<{ courseId: string }>()
  const pathname = usePathname()
  const { user } = getUser()
  const { Permissions } = getCourseData()
  const isOps = pathname.split('/')[1]?.toLowerCase() === 'ops' || user?.rolesList?.[0]?.toLowerCase() === 'ops'
  // From the course (GET /bootcamp/:id). Admins keep the tab when it's off and see the
  // notice instead of the bookings, which the server refuses for such a course.
  const mentorship = getCourseData((state) => state.mentorshipByCourseId[Number(courseId)])
  const courseLoaded = getCourseData((state) => Number(state.courseData?.id) === Number(courseId))
  // Not known yet: wait for the course, so an off course never loads the bookings first
  if (!isOps && mentorship === undefined && !courseLoaded) return <MentorshipPageSkeleton />
  if (!isOps && mentorship === false) {
    return (
      <MentorshipOffNotice
        title="Mentorship is off for this course"
        body="Students can't book mentors in this course. Turn on Mentorship in Settings, and bookings, live sessions and recordings will show here."
        showSettings={Boolean(Permissions?.viewSetting)}
      />
    )
  }
  return <MentorshipContent />
}

function MentorshipContent() {
  const { organizationId, courseId } = useParams<{ organizationId: string; courseId: string }>()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = getUser()
  const currentRole = pathname.split('/')[1]?.toLowerCase()
  const isAdminRoute = currentRole === 'admin'
  const isOpsRoute = currentRole === 'ops' || user?.rolesList?.[0]?.toLowerCase() === 'ops'
  // Ops see a course's mentorship (when View Mentorship is on) but can't act on it: joining
  // and cancelling are Admin / Super Admin only on the server, so no Join or Cancel buttons
  const canManageSessions = !isOpsRoute
  const { courses, loading: coursesLoading } = useBootcamps({ limit: 1000, searchTerm: '', offset: 0 })
  const course = courses.find((item) => String(item.id) === String(courseId))
  // Every role filters on the server, scoped to this course (bootcampId): the
  // course-admin endpoints allow non-admin roles as long as a course is given.
  const { batchData } = useBatchList(courseId)
  const { mentors } = useCourseMentors(organizationId, courseId)
  const { Permissions } = getCourseData()
  const [offset, setOffset] = useState(0)
  const pageLimit = Number(searchParams.get('limit') || POSITION) || Number(POSITION)
  const [recordingsOnly, setRecordingsOnly] = useState(false)
  const [selectedBatchId, setSelectedBatchId] = useState('')
  const [selectedMentorId, setSelectedMentorId] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('last30')
  const [bookingsSearch, setBookingsSearch] = useState(() => searchParams.get('search') ?? '')
  const dateRange = useMemo(() => getDateRange(dateFilter), [dateFilter])
  // Counts follow the selected date range, like the table
  const { metrics, loading: metricsLoading, error: metricsError, refetchMetrics } = useOrganizationMentorSessionMetrics(organizationId, courseId, true, dateRange.from || undefined)
  const { sessions: apiSessions, total: sessionsTotal, loading: sessionsLoading, error: sessionsError, refetchSessions } = useOrganizationMentorSessions(
    organizationId,
    pageLimit,
    offset,
    {
      bootcampId: courseId,
      batchId: selectedBatchId || undefined,
      hasRecording: recordingsOnly || undefined,
      mentorId: selectedMentorId || undefined,
      lifecycleState: LIFECYCLE_STATE_BY_STATUS[statusFilter],
      search: bookingsSearch || undefined,
      from: dateRange.from || undefined,
    },
  )
  const { cancelSession, isCancelling, error: cancelError } = useAdminCancelMentorSession()
  const [sessionToCancel, setSessionToCancel] = useState<CancelSessionDetails | null>(null)
  const [sessionToView, setSessionToView] = useState<MentorshipBooking | null>(null)
  // Full details (incl. the server's timeline) for the session in the panel
  const { details: sessionDetails, fetchDetails, clearDetails } = useMentorSessionDetails()
  // A Live now card's Details/Cancel that is loading the session. Its own state, so a
  // table row's View (which loads the timeline too) doesn't show "Opening…" on a card.
  const [liveOpening, setLiveOpening] = useState<LiveSessionOpening | null>(null)
  const panelTimeline = sessionDetails && sessionToView && sessionDetails.bookingId === sessionToView.id
    ? sessionDetails.timeline
    : null

  /** Bookings table: the row has everything, so open now; the full timeline fills in when it loads */
  const openBookingDetails = useCallback((booking: MentorshipBooking) => {
    setSessionToView(booking)
    void fetchDetails(booking.id)
  }, [fetchDetails])

  /** Live now card: a live session has no credits/recording/feedback, so load the full session first */
  const openLiveSessionDetails = useCallback(async (bookingId: number) => {
    setLiveOpening({ bookingId, action: 'details' })
    const details = await fetchDetails(bookingId)
    setLiveOpening(null)
    if (details) {
      setSessionToView(toMentorshipBooking(details))
    } else {
      toast.error({ title: "Couldn't open session details", description: 'Please try again in a moment.' })
    }
  }, [fetchDetails])

  /** Every Cancel opens the same window, which shows the course, batch and credits */
  const cancelDetailsFor = (booking: MentorshipBooking): CancelSessionDetails => ({
    bookingId: booking.id,
    mentor: booking.mentor,
    student: booking.student,
    slotStart: booking.slotStart,
    slotEnd: booking.slotEnd,
    courseName: booking.session.courseName || course?.name,
    batchName: booking.session.batchName,
    creditsLeft: booking.session.creditsLeft,
    creditsAssigned: booking.session.creditsAssigned,
  })

  /** Live now Cancel: a card has no credits or batch, so load the session first (falls back to the card) */
  const openLiveCancel = useCallback(async (session: CourseLiveMentorSession) => {
    setLiveOpening({ bookingId: session.bookingId, action: 'cancel' })
    const details = await fetchDetails(session.bookingId)
    setLiveOpening(null)
    setSessionToCancel({
      bookingId: session.bookingId,
      mentor: session.mentor.name,
      student: session.student.name,
      slotStart: session.slotStart,
      slotEnd: session.slotEnd,
      courseName: details?.courseName ?? session.bootcampName,
      batchName: details?.batchName ?? session.batchName ?? null,
      creditsLeft: details?.creditsLeft,
      creditsAssigned: details?.creditsAssigned,
    })
  }, [fetchDetails])

  // ?session=<bookingId> (the org page's Live now "Details" link) opens that session's panel
  const sessionParam = searchParams.get('session')
  const openedSessionParamRef = useRef<string | null>(null)
  useEffect(() => {
    if (!sessionParam || openedSessionParamRef.current === sessionParam) return
    openedSessionParamRef.current = sessionParam
    const bookingId = Number(sessionParam)
    if (bookingId) void openLiveSessionDetails(bookingId)
  }, [sessionParam, openLiveSessionDetails])

  const closeSessionDetails = useCallback(() => {
    setSessionToView(null)
    clearDetails()
    // Drop ?session= so a refresh or Back doesn't reopen the panel
    if (searchParams.get('session')) {
      const params = new URLSearchParams(searchParams.toString())
      params.delete('session')
      openedSessionParamRef.current = null
      router.replace(params.size ? `${pathname}?${params.toString()}` : pathname, { scroll: false })
    }
  }, [clearDetails, pathname, router, searchParams])
  const resetBookingsPage = () => {
    setOffset(0)
    if (!searchParams.has('page')) return
    const params = new URLSearchParams(searchParams.toString())
    params.delete('page')
    router.replace(params.size ? `${pathname}?${params.toString()}` : pathname, { scroll: false })
  }
  useEffect(() => {
    setSelectedBatchId('')
    setSelectedMentorId('')
    resetBookingsPage()
  }, [courseId])
  const bookings = useMemo(() => apiSessions.map(toMentorshipBooking), [apiSessions])
  const hasNextPage = sessionsTotal !== null ? offset + pageLimit < sessionsTotal : apiSessions.length === pageLimit

  // Live Now — real API (orgId required, bootcampId scopes to this course)
  const { sessions: liveSessions, total: liveTotal, needsAttentionCount, loading: liveLoadingFinal, stale: liveStaleFinal, refetch: refetchLive } = useCourseLiveMentorSessions(organizationId, courseId)

  // Admins join through a registered Zoom link (no registration form / waiting room)
  const { joinSession, joiningBookingId } = useAdminJoinMentorSession(courseId)

  const goToExportPage = () => {
    const params = new URLSearchParams()
    params.set('dateFilter', dateFilter)
    if (statusFilter !== 'All') params.set('status', statusFilter)
    if (selectedBatchId) params.set('batchId', selectedBatchId)
    if (selectedMentorId) params.set('mentorId', selectedMentorId)
    if (recordingsOnly) params.set('hasRecording', 'true')
    if (bookingsSearch) params.set('search', bookingsSearch)
    if (dateRange.from) params.set('from', dateRange.from)
    router.push(`${pathname}/export?${params.toString()}`)
  }

  const confirmCancellation = useCallback(async (bookingId: number, askedBy: AdminSessionCancellationAskedBy, cancellationCategory: string, reason: string) => {
    const succeeded = await cancelSession(courseId, bookingId, { askedBy, cancellationCategory, reason })
    if (succeeded) {
      setSessionToCancel(null)
      // Counts change too (a cancelled session moves to the Cancelled tab)
      await Promise.all([refetchSessions(), refetchLive(), refetchMetrics()])
    }
  }, [cancelSession, courseId, refetchSessions, refetchLive, refetchMetrics])

  const { answerReschedule, answering } = useAdminAnswerReschedule()
  const answerRescheduleFor = useCallback(async (booking: MentorshipBooking, decision: RescheduleDecision) => {
    if (await answerReschedule(courseId, booking.id, decision)) {
      closeSessionDetails()
      // The row leaves Action needed (and may move to a new date)
      await Promise.all([refetchSessions(), refetchMetrics()])
    }
  }, [answerReschedule, closeSessionDetails, courseId, refetchSessions, refetchMetrics])

  // Full-page skeleton only on the first load; later refetches (date range, cancel) keep the page up
  if ((isAdminRoute || isOpsRoute) && !metrics && (metricsLoading || !metricsError)) return <MentorshipPageSkeleton />

  if (isOpsRoute && metrics && metrics.viewMentorship !== true) {
    return (
      <MentorshipOffNotice
        title="Mentorship isn't shared with Ops for this course"
        body="An admin can turn on View Mentorship in the course Settings. Bookings, live sessions and recordings will then show here."
        showSettings={Boolean(Permissions?.viewSetting)}
      />
    )
  }

  if ((isAdminRoute || isOpsRoute) && metricsError && !metrics) {
    return (
      <div className="space-y-3 px-6 py-6 text-left">
        <p role="alert" className="text-sm text-red-600">{metricsError}</p>
        <Button variant="outline" size="sm" onClick={() => void refetchMetrics()}>Retry</Button>
      </div>
    )
  }

  return (
    <main className="space-y-4 pb-10 pt-4 text-left">
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Mentorship</h1>
          <p className="mt-1 text-sm text-muted-foreground">See who booked, what&apos;s live right now, and every session recording for this course.</p>
        </div>
        <Button variant="outline" size="sm" onClick={goToExportPage}><Download className="mr-2 h-4 w-4" />Download CSV</Button>
      </section>

      <section aria-label="Mentorship overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Total bookings', value: metrics?.totalSessions ?? '—', icon: CalendarDays, color: 'text-emerald-700' },
          { label: 'Upcoming', value: metrics?.scheduledSessions ?? '—', icon: Clock3, color: 'text-blue-600' },
          { label: 'Completed', value: metrics?.completedSessions ?? '—', icon: CheckCircle2, color: 'text-green-600' },
          { label: 'No-shows', value: metrics ? metrics.studentNoShows + metrics.mentorNoShows : '—', icon: Users, color: 'text-red-500' },
          { label: 'Cancelled', value: metrics?.cancelledSessions ?? '—', icon: XCircle, color: 'text-slate-500' },
          { label: 'Avg rating (from students)', value: metrics?.averageStudentRating ?? '—', icon: Star, color: 'text-amber-500' },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="shadow-none"><CardContent className="p-4">
            <Icon className={`mb-2 h-4 w-4 ${color}`} />
            <div className="text-xl font-semibold leading-none">{value}</div>
            <div className="mt-1 text-xs text-muted-foreground">{label}</div>
          </CardContent></Card>
        ))}
      </section>
      {metricsError && <p role="alert" className="text-xs text-red-600">{metricsError}</p>}

      {/* ── Live Now ── */}
      <LiveMentorSessionsSection
        sessions={liveSessions}
        total={liveTotal}
        needsAttentionCount={needsAttentionCount}
        loading={liveLoadingFinal}
        stale={liveStaleFinal}
        onRefresh={refetchLive}
        joiningBookingId={joiningBookingId}
        onJoin={canManageSessions ? (bookingId) => void joinSession(bookingId) : undefined}
        opening={liveOpening}
        onDetails={(session) => void openLiveSessionDetails(session.bookingId)}
        onCancel={canManageSessions ? (session) => void openLiveCancel(session) : undefined}
      />

      <MentorshipBookingsTable
        bookings={bookings}
        total={sessionsTotal ?? 0}
        pageLimit={pageLimit}
        onPageChange={setOffset}
        courseName={course?.name}
        organizationId={organizationId}
        courseId={courseId}
        search={bookingsSearch}
        onSearchChange={setBookingsSearch}
        dateFilter={dateFilter}
        onDateFilterChange={setDateFilter}
        from={dateRange.from}
        metrics={metrics}
        mentors={mentors}
        batches={batchData}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onResetPage={resetBookingsPage}
        selectedBatchId={selectedBatchId}
        onSelectedBatchChange={setSelectedBatchId}
        selectedMentorId={selectedMentorId}
        onSelectedMentorChange={setSelectedMentorId}
        recordingsOnly={recordingsOnly}
        onRecordingsOnlyChange={setRecordingsOnly}
        onView={openBookingDetails}
        onCancel={canManageSessions ? (booking) => setSessionToCancel(cancelDetailsFor(booking)) : undefined}
        loading={sessionsLoading || coursesLoading}
        error={sessionsError}
      />
      <CancelMentorSessionDialog
        open={Boolean(sessionToCancel)}
        session={sessionToCancel}
        submitting={isCancelling}
        error={cancelError}
        onOpenChange={(open) => { if (!open) setSessionToCancel(null) }}
        onConfirm={confirmCancellation}
      />
      <MentorSessionDetailsPanel
        booking={sessionToView}
        timeline={panelTimeline}
        open={Boolean(sessionToView)}
        onOpenChange={(open) => { if (!open) closeSessionDetails() }}
        onCancel={canManageSessions ? (booking) => {
          setSessionToCancel(cancelDetailsFor(booking))
          closeSessionDetails()
        } : undefined}
        onAnswerReschedule={canManageSessions ? (booking, decision) => void answerRescheduleFor(booking, decision) : undefined}
        answeringReschedule={answering}
      />
    </main>
  )
}
