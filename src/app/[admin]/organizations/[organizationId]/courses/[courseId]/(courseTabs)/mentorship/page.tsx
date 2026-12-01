'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CalendarDays, CheckCircle2, Clock3, Download, Mail, RefreshCw, Star, Users, XCircle, AlertTriangle, Video, VideoOff, Settings, UserCheck } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBootcamps } from '@/app/[admin]/hooks/useBootcamps'
import { useBatchList } from '@/app/[admin]/hooks/useBatchList'
import { useCourseMentors } from '@/app/[admin]/hooks/useCourseMentors'
import { useOrganizationMentorSessions } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { useOrganizationMentorSessionMetrics } from '@/app/[admin]/hooks/useOrganizationMentorSessionMetrics'
import { useDownloadMentorSessionsCsv } from '@/app/[admin]/hooks/useDownloadMentorSessionsCsv'
import { useAdminCancelMentorSession } from '@/app/[admin]/hooks/useAdminCancelMentorSession'
import type { OrganizationMentorSession } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { useCourseLiveMentorSessions } from '@/app/[admin]/hooks/useCourseLiveMentorSessions'
import type { CourseLiveMentorSession } from '@/app/[admin]/hooks/useCourseLiveMentorSessions'
import { CancelMentorSessionDialog, type CancelSessionDetails } from './_components/CancelMentorSessionDialog'
import { MentorshipBookingsTable } from './_components/MentorshipBookingsTable'
import { type MentorshipBooking } from './_components/columns'
import { MentorSessionDetailsPanel } from './_components/MentorSessionDetailsPanel'
import { POSITION } from '@/utils/constant'
import { getCourseData, getUser } from '@/store/store'

const toneStyles: Record<string, string> = {
  red: 'border-red-300 ring-2 ring-red-100 dark:ring-red-900/40',
  amber: 'border-amber-300 ring-2 ring-amber-100 dark:ring-amber-900/40',
  green: 'border-border',
  blue: 'border-border',
}

function MentorshipPageSkeleton() {
  return (
    <main aria-label="Loading mentorship" className="space-y-4 pb-10 pt-4 text-left">
      <section className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28" />
      </section>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card key={index} className="shadow-none"><CardContent className="space-y-2 p-4">
            <Skeleton className="h-4 w-4 rounded-full" />
            <Skeleton className="h-6 w-12" />
            <Skeleton className="h-3 w-24" />
          </CardContent></Card>
        ))}
      </section>
      <Card className="shadow-none"><CardContent className="space-y-4 p-4">
        <div className="flex items-center justify-between"><Skeleton className="h-5 w-28" /><Skeleton className="h-9 w-24" /></div>
        <Skeleton className="h-32 w-full" />
      </CardContent></Card>
      <Card className="shadow-none"><CardContent className="space-y-4 p-4">
        <div className="flex items-center justify-between"><Skeleton className="h-5 w-24" /><Skeleton className="h-8 w-64 max-w-full" /></div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </CardContent></Card>
    </main>
  )
}

function toBooking(session: OrganizationMentorSession): MentorshipBooking {
  const slotStart = new Date(session.slotStart)
  const slotEnd = new Date(session.slotEnd)
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(slotStart)
  const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
  const state = `${session.lifecycleState} ${session.status}`.toUpperCase()
  const status: MentorshipBooking['status'] = state.includes('COMPLET') ? 'Completed' : state.includes('MISSED') || state.includes('NO_SHOW') ? 'Missed' : state.includes('CANCEL') ? 'Cancelled' : state.includes('PROGRESS') || state.includes('LIVE') ? 'In progress' : 'Upcoming'
  const attendanceState = (session.attendanceStatus || '').toUpperCase()
  const studentAttendance = (session.studentAttendance?.status || '').toUpperCase()
  const mentorAttendance = (session.mentorAttendance?.status || '').toUpperCase()
  const lateByMinutes = Math.max(session.studentAttendance?.lateByMinutes || 0, session.mentorAttendance?.lateByMinutes || 0)
  const attendance = attendanceState === 'NOT_APPLICABLE' ? '—'
    : attendanceState.includes('NO_SHOW') || studentAttendance.includes('NO_SHOW') || mentorAttendance.includes('NO_SHOW') ? (attendanceState.includes('MENTOR') || mentorAttendance.includes('NO_SHOW') ? 'Mentor no-show' : 'Student no-show')
      : attendanceState.includes('NOT_JOINED') || mentorAttendance.includes('NOT_JOINED') || studentAttendance.includes('NOT_JOINED') ? (attendanceState.includes('MENTOR') || mentorAttendance.includes('NOT_JOINED') ? 'Mentor not joined' : 'Student not joined')
        : lateByMinutes > 0 ? `Joined late (${lateByMinutes} min)`
          : attendanceState.includes('BOTH') || (session.mentorAttendance?.joinedAt && session.studentAttendance?.joinedAt) || (['JOINED', 'PRESENT', 'ATTENDED'].includes(studentAttendance) && ['JOINED', 'PRESENT', 'ATTENDED'].includes(mentorAttendance)) ? 'Both joined'
            : attendanceState.includes('IN_PROGRESS') ? 'In progress'
              : attendanceState === 'PENDING' ? 'Scheduled'
                : attendanceState.replaceAll('_', ' ').toLowerCase() || 'Scheduled'
  return {
    id: session.bookingId,
    mentorId: String(session.mentor?.id ?? ''),
    date,
    time: `${timeFormatter.format(slotStart)}–${timeFormatter.format(slotEnd)}`,
    mentor: session.mentor?.name || '—',
    mentorEmail: session.mentor?.email || '',
    student: session.student?.name || '—',
    studentEmail: session.student?.email || '',
    credits: session.creditsLeft ?? 0,
    creditsAssigned: session.creditsAssigned ?? 0,
    batch: session.batchName || '—',
    status,
    attendance,
    mentorRating: session.mentorRating ?? null,
    studentRating: session.studentRating ?? null,
    recording: Boolean(session.recordingUrl),
    recordingUrl: session.recordingUrl,
    recordingStatus: session.recordingStatus ?? null,
    slotStart: session.slotStart,
    slotEnd: session.slotEnd,
    session,
  }
}

/** Derive tone, label, and time strings from a live session */
function getLiveCardProps(session: CourseLiveMentorSession) {
  const state = (session.lifecycleState ?? '').toUpperCase()
  const isStartingSoon = state === 'STARTING_SOON' || session.phase === 'starting_soon'
  const mentorJoined = Boolean(session.mentor.joinedAt) && !session.notJoined.includes('mentor')
  const studentJoined = Boolean(session.student.joinedAt) && !session.notJoined.includes('student')

  let tone: string
  let statusLabel: string
  if (!mentorJoined && studentJoined) { tone = 'red'; statusLabel = 'Mentor not joined' }
  else if (mentorJoined && !studentJoined) { tone = 'amber'; statusLabel = 'Student not joined' }
  else if (isStartingSoon) { tone = 'blue'; statusLabel = 'Starting soon' }
  else { tone = 'green'; statusLabel = 'In progress' }

  const slotStart = new Date(session.slotStart)
  const slotEnd = new Date(session.slotEnd)
  const minutesAgo = Math.floor((Date.now() - slotStart.getTime()) / 60_000)
  const started = minutesAgo < 0 ? `Starts in ${Math.abs(minutesAgo)} min` : `Started ${minutesAgo} min ago`
  const fmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
  const time = `${fmt.format(slotStart)}–${fmt.format(slotEnd)}`

  const initials = (name: string) => name.split(' ').map((n) => n[0] ?? '').join('').slice(0, 2).toUpperCase()

  return { tone, statusLabel, started, time, mentorJoined, studentJoined, initials }
}

function getDateRange(preset: string) {
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const endOfDay = (date: Date) => {
    date.setHours(23, 59, 59, 999)
    return date
  }

  if (preset === 'allTime') return { from: '', to: '' }

  switch (preset) {
    case 'last7':
      start.setDate(start.getDate() - 6)
      return { from: start.toISOString(), to: endOfDay(new Date()).toISOString() }
    case 'last90':
      start.setDate(start.getDate() - 89)
      return { from: start.toISOString(), to: endOfDay(new Date()).toISOString() }
    case 'thisMonth':
      return {
        from: new Date(today.getFullYear(), today.getMonth(), 1).toISOString(),
        to: endOfDay(new Date(today.getFullYear(), today.getMonth() + 1, 0)).toISOString(),
      }
    case 'lastMonth':
      return {
        from: new Date(today.getFullYear(), today.getMonth() - 1, 1).toISOString(),
        to: endOfDay(new Date(today.getFullYear(), today.getMonth(), 0)).toISOString(),
      }
    case 'next7': {
      const end = new Date(start)
      end.setDate(end.getDate() + 6)
      return { from: start.toISOString(), to: endOfDay(end).toISOString() }
    }
    case 'next30': {
      const end = new Date(start)
      end.setDate(end.getDate() + 29)
      return { from: start.toISOString(), to: endOfDay(end).toISOString() }
    }
    case 'last30':
    default:
      start.setDate(start.getDate() - 29)
      return { from: start.toISOString(), to: endOfDay(new Date()).toISOString() }
  }
}

export default function MentorshipPage() {
  const { organizationId, courseId } = useParams<{ organizationId: string; courseId: string }>()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = getUser()
  const currentRole = pathname.split('/')[1]?.toLowerCase()
  const isAdminRoute = currentRole === 'admin'
  const isOpsRoute = currentRole === 'ops' || user?.rolesList?.[0]?.toLowerCase() === 'ops'
  const { courses, loading: coursesLoading } = useBootcamps({ limit: 1000, searchTerm: '', offset: 0 })
  const course = courses.find((item) => String(item.id) === String(courseId))
  const { batchData } = useBatchList(courseId, { enabled: isAdminRoute })
  const { mentors } = useCourseMentors(organizationId, courseId, isAdminRoute)
  const { metrics, loading: metricsLoading, error: metricsError, refetchMetrics } = useOrganizationMentorSessionMetrics(organizationId, courseId, isAdminRoute || isOpsRoute)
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
  const lifecycleStateFilter = isAdminRoute
    ? ({ Upcoming: 'SCHEDULED', Completed: 'COMPLETED', Missed: 'NO_SHOW', Cancelled: 'CANCELLED' } as Record<string, string>)[statusFilter]
    : undefined
  const { sessions: apiSessions, total: sessionsTotal, loading: sessionsLoading, error: sessionsError, refetchSessions } = useOrganizationMentorSessions(
    organizationId,
    pageLimit,
    offset,
    isAdminRoute ? courseId : undefined,
    isAdminRoute ? selectedBatchId || undefined : undefined,
    isAdminRoute && recordingsOnly ? true : undefined,
    isAdminRoute ? selectedMentorId || undefined : undefined,
    lifecycleStateFilter,
    bookingsSearch,
    dateRange.from,
    dateRange.to,
  )
  const { cancelSession, isCancelling, error: cancelError } = useAdminCancelMentorSession()
  const [sessionToCancel, setSessionToCancel] = useState<CancelSessionDetails | null>(null)
  const [cancelDialogVariant, setCancelDialogVariant] = useState<'default' | 'session-panel'>('default')
  const [sessionToView, setSessionToView] = useState<MentorshipBooking | null>(null)
  const resetBookingsPage = () => {
    setOffset(0)
    if (searchParams.get('page') === '1') return
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', '1')
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }
  useEffect(() => {
    setSelectedBatchId('')
    setSelectedMentorId('')
    resetBookingsPage()
  }, [courseId])
  const courseSessions = useMemo(() => course ? apiSessions.filter((session) => session.courseName === course.name) : [], [apiSessions, course])
  const bookings = useMemo(() => courseSessions.map(toBooking), [courseSessions])

  // Live Now — real API (orgId required, bootcampId scopes to this course)
  const { sessions: liveSessions, total: liveTotal, needsAttentionCount, loading: liveLoadingFinal, stale: liveStaleFinal, refetch: refetchLive } = useCourseLiveMentorSessions(organizationId, courseId)

  const [liveRefreshedAt, setLiveRefreshedAt] = useState('')
  const [copiedEmailKey, setCopiedEmailKey] = useState<string | null>(null)
  const copyFeedbackTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (copyFeedbackTimeout.current) clearTimeout(copyFeedbackTimeout.current)
  }, [])

  const handleRefreshLive = async () => {
    await refetchLive()
    setLiveRefreshedAt('Updated just now')
  }

  const { downloadCsv, downloading: exporting, error: exportError } = useDownloadMentorSessionsCsv(organizationId, courseId, lifecycleStateFilter)

  const copyEmail = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedEmailKey(key)
      if (copyFeedbackTimeout.current) clearTimeout(copyFeedbackTimeout.current)
      copyFeedbackTimeout.current = setTimeout(() => setCopiedEmailKey(null), 1500)
    } catch { /* Clipboard may be unavailable in preview. */ }
  }

  const confirmCancellation = useCallback(async (bookingId: number, askedBy: 'student' | 'mentor' | 'admin', cancellationCategory: string, reason: string) => {
    const succeeded = await cancelSession(courseId, bookingId, { askedBy, cancellationCategory, reason })
    if (succeeded) {
      setSessionToCancel(null)
      setCancelDialogVariant('default')
      await Promise.all([refetchSessions(), refetchLive()])
    }
  }, [cancelSession, refetchSessions, refetchLive])

  if ((isAdminRoute || isOpsRoute) && (metricsLoading || (!metrics && !metricsError))) return <MentorshipPageSkeleton />

  if (isOpsRoute && metrics && metrics.viewMentorship !== true) {
    const settingsHref = `/${pathname.split('/')[1]}/organizations/${organizationId}/courses/${courseId}/settings`
    return (
      <div className="px-6 py-3">
        <p className="text-sm text-muted-foreground text-left">No Mentorship tab: mentorship is off for this course.</p>
        <div className="flex min-h-[420px] items-center justify-center">
          <Card className="w-full max-w-xl border-border shadow-sm">
            <CardContent className="flex flex-col items-center px-8 py-11 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-green-50">
                <UserCheck className="h-7 w-7 text-green-800" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-xl font-semibold text-foreground">Mentorship isn&apos;t turned on for this course</h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                Turn it on in Settings so students can book mentors. Bookings, live sessions and recordings will then appear here.
              </p>
              {Permissions?.viewSetting && (
                <Button asChild className="mt-6">
                  <Link href={settingsHref}><Settings className="mr-2 h-4 w-4" />Go to Settings</Link>
                </Button>
              )}
              <p className="mt-5 max-w-md text-xs leading-5 text-muted-foreground">
                Shown when someone opens /mentorship directly. The button appears only with the View Settings permission.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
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
          <p className="mt-1 text-sm text-muted-foreground">See who booked, what's live right now, and every session recording for this course.</p>
        </div>
        <Button variant="outline" size="sm" disabled={exporting} onClick={downloadCsv}><Download className="mr-2 h-4 w-4" />{exporting ? 'Preparing CSV…' : 'Download CSV'}</Button>
      </section>
      {exportError && <p role="alert" className="text-xs text-red-600">{exportError}</p>}

      <section aria-label="Mentorship overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Total bookings', value: isAdminRoute ? metrics?.totalSessions ?? '—' : '124', icon: CalendarDays, color: 'text-emerald-700' },
          { label: 'Upcoming', value: isAdminRoute ? metrics?.scheduledSessions ?? '—' : '18', icon: Clock3, color: 'text-blue-600' },
          { label: 'Completed', value: isAdminRoute ? metrics?.completedSessions ?? '—' : '86', icon: CheckCircle2, color: 'text-green-600' },
          { label: 'No-shows', value: isAdminRoute ? (metrics ? metrics.studentNoShows + metrics.mentorNoShows : '—') : '9', icon: Users, color: 'text-red-500' },
          { label: 'Cancelled', value: isAdminRoute ? metrics?.cancelledSessions ?? '—' : '11', icon: XCircle, color: 'text-slate-500' },
          { label: 'Avg rating (from students)', value: isAdminRoute ? metrics?.averageStudentRating ?? '—' : '4.6', icon: Star, color: 'text-amber-500' },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label} className="shadow-none"><CardContent className="p-4">
            <Icon className={`mb-2 h-4 w-4 ${color}`} />
            <div className="text-xl font-semibold leading-none">{value}</div>
            <div className="mt-1 text-xs text-muted-foreground">{label}</div>
          </CardContent></Card>
        ))}
      </section>
      {isAdminRoute && metricsError && <p role="alert" className="text-xs text-red-600">{metricsError}</p>}

      {/* ── Live Now ── */}
      <Card className="shadow-none">
        <CardContent className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {!liveLoadingFinal && liveSessions.length === 0
                ? <VideoOff className="h-3.5 w-3.5 text-muted-foreground" />
                : <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              }
              <h2 className="font-semibold text-base">Live now</h2>
              {!liveLoadingFinal && liveSessions.length === 0
                ? <span className="text-xs text-muted-foreground">· Nothing live</span>
                : <span className="text-xs text-muted-foreground">
                    {liveLoadingFinal
                      ? 'Loading…'
                      : `${liveTotal} session${liveTotal !== 1 ? 's' : ''} · ${needsAttentionCount} need attention${liveRefreshedAt ? ` · ${liveRefreshedAt}` : ''}`}
                  </span>
              }
            </div>
            <Button variant="outline" size="sm" onClick={handleRefreshLive} disabled={liveLoadingFinal}>
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${liveLoadingFinal ? 'animate-spin' : ''}`} />Refresh
            </Button>
          </div>

          {liveStaleFinal && (
            <div className="mb-3 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Could not refresh live sessions — showing data that may be out of date. Click Refresh to try again.
            </div>
          )}

          {liveLoadingFinal && (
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

          {!liveLoadingFinal && liveSessions.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-10 flex flex-col items-center gap-3 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Video className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">No sessions are live right now</p>
              </div>
            </div>
          )}

          {!liveLoadingFinal && liveSessions.length > 0 && (
            <div className="max-h-[500px] overflow-y-auto pr-1 scrollbar-thin">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {liveSessions.map((session) => {
                const { tone, statusLabel, started, time, mentorJoined, studentJoined, initials } = getLiveCardProps(session)
                const dotColor = tone === 'red' ? 'text-red-500' : tone === 'amber' ? 'text-amber-500' : tone === 'green' ? 'text-green-600' : 'text-sky-500'
                const labelColor = tone === 'red' ? 'text-red-600' : tone === 'amber' ? 'text-amber-600' : tone === 'green' ? 'text-green-700' : 'text-sky-600'
                return (
                  <article key={session.bookingId} className={`rounded-lg border bg-card p-3 ${toneStyles[tone]}`}>

                    {/* Row 1 — status + elapsed */}
                    <div className="flex items-center justify-between gap-1">
                      <span className={`flex items-center gap-1 text-[11px] font-semibold ${labelColor}`}>
                        <span className={dotColor}>●</span>
                        {statusLabel}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{started}</span>
                    </div>

                    {/* Row 2 — time + bootcamp */}
                    <p className="mt-1 truncate text-left text-[11px] text-muted-foreground">
                      {time}{session.bootcampName && <> · <span className="font-medium text-foreground">{session.bootcampName}</span></>}
                    </p>

                    {/* Person rows */}
                    <div className="mt-2 space-y-1.5">
                      {([
                        { person: session.mentor, role: 'Mentor', joined: mentorJoined, avatarClass: 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400' },
                        { person: session.student, role: 'Student', joined: studentJoined, avatarClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-400' },
                      ] as const).map(({ person, role, joined, avatarClass }) => (
                        <div key={person.id} className="flex items-start gap-1.5">
                          <Avatar className="mt-0.5 h-5 w-5 shrink-0">
                            <AvatarFallback className={`text-[8px] font-bold ${avatarClass}`}>{initials(person.name)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 text-left">
                            <div className="flex flex-wrap items-baseline gap-x-1">
                              <span className="truncate text-xs font-semibold text-foreground">{person.name}</span>
                              <span className="shrink-0 text-[10px] text-muted-foreground">· {role}</span>
                            </div>
                            <p className={`text-left text-[10px] leading-tight ${joined ? 'text-muted-foreground' : role === 'Mentor' ? 'font-medium text-red-500' : 'font-medium text-amber-500'}`}>
                              {joined
                                ? `Joined ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(person.joinedAt ?? ''))}`
                                : 'Not joined yet'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Primary actions */}
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <Button
                        size="sm"
                        disabled={!session.hostMeetingLink && !session.meetingLink}
                        className="h-6 bg-[#28622f] px-2.5 text-[11px] font-medium hover:bg-[#204f26]"
                        onClick={() => {
                          const meetingLink = session.hostMeetingLink || session.meetingLink
                          if (meetingLink) window.open(meetingLink, '_blank')
                        }}
                      >
                        Join session
                      </Button>
                      <Button size="sm" variant="outline" className="h-6 bg-white px-2 text-[11px]">Details</Button>
                      {!mentorJoined && (
                        <Button size="sm" variant="outline" className="h-6 w-[136px] shrink-0 justify-center bg-white px-2 text-[11px]" onClick={() => copyEmail(session.mentor.email, `${session.bookingId}:mentor`)}>
                          <Mail className="mr-1 h-3 w-3" />{copiedEmailKey === `${session.bookingId}:mentor` ? 'Copied!' : 'Copy Mentor email'}
                        </Button>
                      )}
                      {!studentJoined && (
                        <Button size="sm" variant="outline" className="h-6 w-[136px] shrink-0 justify-center bg-white px-2 text-[11px]" onClick={() => copyEmail(session.student.email, `${session.bookingId}:student`)}>
                          <Mail className="mr-1 h-3 w-3" />{copiedEmailKey === `${session.bookingId}:student` ? 'Copied!' : 'Copy Student email'}
                        </Button>
                      )}
                      {tone !== 'green' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 border-red-200 bg-white px-2 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => {
                            setCancelDialogVariant('default')
                            setSessionToCancel({
                              bookingId: session.bookingId,
                              mentor: session.mentor.name,
                              student: session.student.name,
                              slotStart: session.slotStart,
                              slotEnd: session.slotEnd,
                              courseName: session.bootcampName,
                            })
                          }}
                        >
                          Cancel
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
        to={dateRange.to}
        isAdminRoute={isAdminRoute}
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
        onView={(booking) => setSessionToView(booking)}
        onCancel={(booking) => { setCancelDialogVariant('default'); setSessionToCancel({ bookingId: booking.id, mentor: booking.mentor, student: booking.student, slotStart: booking.slotStart, slotEnd: booking.slotEnd }) }}
        loading={sessionsLoading || coursesLoading}
        error={sessionsError}
      />
      <CancelMentorSessionDialog
        open={Boolean(sessionToCancel)}
        session={sessionToCancel}
        variant={cancelDialogVariant}
        submitting={isCancelling}
        error={cancelError}
        onOpenChange={(open) => { if (!open) { setSessionToCancel(null); setCancelDialogVariant('default') } }}
        onConfirm={confirmCancellation}
      />
      <MentorSessionDetailsPanel
        booking={sessionToView}
        open={Boolean(sessionToView)}
        onOpenChange={(open) => { if (!open) setSessionToView(null) }}
        onCancel={(booking) => {
          const session = booking.session
          setCancelDialogVariant('session-panel')
          setSessionToCancel({
            bookingId: booking.id,
            mentor: booking.mentor,
            student: booking.student,
            slotStart: booking.slotStart,
            slotEnd: booking.slotEnd,
            courseName: session.courseName,
            batchName: session.batchName,
            creditsLeft: session.creditsLeft,
            creditsAssigned: session.creditsAssigned,
          })
          setSessionToView(null)
        }}
      />
    </main>
  )
}
