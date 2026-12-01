'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useSearchParams } from 'next/navigation'
import { ChevronLeft, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useBootcamps } from '@/app/[admin]/hooks/useBootcamps'
import { LIFECYCLE_STATE_BY_STATUS, useOrganizationMentorSessions } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { useDownloadMentorSessionsCsv } from '@/app/[admin]/hooks/useDownloadMentorSessionsCsv'
import { DownloadCsvDialog } from '@/app/[admin]/_components/DownloadCsvDialog'
import { getMentorSessionAttendanceLabel } from '@/utils/mentorSessionAttendance'

/** Format a UTC ISO string as "DD Mon YYYY" */
function fmtDate(iso: string) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

/** YYYY-MM-DD in local time, matching the CSV (toISOString() would give the UTC day) */
function fmtIsoDay(iso: string) {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return '—'
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function fmtTime(iso: string) {
  if (!iso) return ''
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

const getStatus = (lifecycleState: string, status: string) => {
  const state = `${lifecycleState} ${status}`.toUpperCase()
  if (state.includes('COMPLET')) return 'Completed'
  if (state.includes('MISSED') || state.includes('NO_SHOW')) return 'Missed'
  if (state.includes('CANCEL')) return 'Cancelled'
  if (state.includes('PROGRESS') || state.includes('LIVE')) return 'In progress'
  return 'Upcoming'
}

const statusStyle: Record<string, string> = {
  Completed: 'bg-emerald-50 text-emerald-700',
  Missed: 'bg-slate-100 text-slate-600',
  Cancelled: 'bg-slate-100 text-slate-600',
  Upcoming: 'bg-blue-50 text-blue-700',
  'In progress': 'bg-emerald-50 text-emerald-700',
}

/** Build a suggested filename like mentorship-sessions_react-bootcamp_2026-09-19_2026-10-19 */
function buildFilename(courseName: string, dateFrom: string, dateTo: string) {
  const slug = courseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const from = dateFrom ? dateFrom.slice(0, 10) : ''
  const to = dateTo ? dateTo.slice(0, 10) : ''
  const datePart = from && to ? `_${from}_${to}` : ''
  return `mentorship-sessions_${slug}${datePart}`
}

export default function MentorshipExportPage() {
  const { organizationId, courseId } = useParams<{
    organizationId: string
    courseId: string
  }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [dialogOpen, setDialogOpen] = useState(false)

  // Read filter state from query params passed by the mentorship page
  const dateFilter = searchParams.get('dateFilter') ?? 'last30'
  const statusFilter = searchParams.get('status') ?? 'All'
  const selectedBatchId = searchParams.get('batchId') ?? ''
  const selectedMentorId = searchParams.get('mentorId') ?? ''
  const hasRecording = searchParams.get('hasRecording') === 'true'
  const search = searchParams.get('search') ?? ''
  const dateFrom = searchParams.get('from') ?? ''
  const dateTo = searchParams.get('to') ?? ''

  const mentorshipHref = pathname.replace(/\/export$/, '')

  const { courses } = useBootcamps({ limit: 1000, searchTerm: '', offset: 0 })
  const course = courses.find((c) => String(c.id) === String(courseId))

  // Same course scope and filters as the Mentorship page, for every role
  const filters = useMemo(() => ({
    bootcampId: courseId,
    batchId: selectedBatchId || undefined,
    mentorId: selectedMentorId || undefined,
    hasRecording: hasRecording || undefined,
    lifecycleState: LIFECYCLE_STATE_BY_STATUS[statusFilter],
    search: search || undefined,
    from: dateFrom || undefined,
    to: dateTo || undefined,
  }), [courseId, selectedBatchId, selectedMentorId, hasRecording, statusFilter, search, dateFrom, dateTo])

  // First 5 matching rows for the preview; `total` is the number of rows the CSV will have
  const { sessions: previewSessions, total, loading } = useOrganizationMentorSessions(
    organizationId,
    5,
    0,
    filters,
  )

  const { downloadCsv, downloading, error } = useDownloadMentorSessionsCsv(organizationId, filters)

  // Filter chips for the dialog
  const filterChips: string[] = []
  filterChips.push(selectedMentorId ? 'Filtered mentor' : 'All mentors')
  filterChips.push(selectedBatchId ? 'Filtered batch' : 'All batches')
  filterChips.push(statusFilter !== 'All' ? statusFilter : 'All statuses')
  if (hasRecording) filterChips.push('Has recording')
  if (search) filterChips.push(`Search: ${search}`)

  const dateRangeLabel =
    dateFrom && dateTo ? `${fmtDate(dateFrom)} – ${fmtDate(dateTo)}` : undefined

  const dateFilterLabel: Record<string, string> = {
    last7: 'Last 7 days',
    last30: 'Last 30 days',
    allTime: 'All time',
  }

  const filename = buildFilename(course?.name ?? 'course', dateFrom, dateTo)

  const TABLE_HEADERS = [
    'Booking ID',
    'Course',
    'Batch',
    'Mentor name',
    'Mentor email',
    'Student name',
    'Student email',
    'Credits used',
    'Credits left',
    'Session date',
    'Start',
    'End',
    'Status',
    'Join status',
  ]

  return (
    <main className="space-y-5 pb-10 pt-4 text-left">

      {/* Back link */}
      <Link
        href={mentorshipHref}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Mentorship
      </Link>

      {/* Heading row: title+filters left, button right */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold leading-tight text-foreground">
            Mentorship{course?.name ? ` · ${course.name}` : ''}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Filters:{' '}
            {dateRangeLabel ? dateRangeLabel : dateFilterLabel[dateFilter] ?? 'Last 30 days'}{' '}
            · {filterChips.join(' · ')}
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setDialogOpen(true)}
          className="mt-1 shrink-0 bg-[#28622f] text-white hover:bg-[#204f26]"
        >
          <Download className="mr-2 h-4 w-4" />
          Download CSV
        </Button>
      </div>

      {/* Preview table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            How the file opens in Google Sheets
          </h2>
          {!loading && total != null && total > 0 && (
            <p className="text-xs text-muted-foreground">
              File → Import → Upload, or drag the CSV into Drive. Sample rows.
            </p>
          )}
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[1100px] text-left text-xs">
            <thead className="border-b border-border bg-muted/50">
              <tr>
                <th className="w-8 px-3 py-2.5 text-muted-foreground" />
                {TABLE_HEADERS.map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5 font-semibold text-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      <td className="px-3 py-2.5 text-muted-foreground">{i + 2}</td>
                      {TABLE_HEADERS.map((h) => (
                        <td key={h} className="px-3 py-2.5">
                          <Skeleton className="h-3.5 w-20" />
                        </td>
                      ))}
                    </tr>
                  ))
                : previewSessions.map((session, index) => {
                    const status = getStatus(session.lifecycleState, session.status)
                    return (
                      <tr key={session.bookingId} className="border-b border-border last:border-0">
                        <td className="px-3 py-2.5 text-muted-foreground">{index + 2}</td>
                        <td className="px-3 py-2.5 font-mono">{session.bookingId}</td>
                        <td className="max-w-[140px] truncate px-3 py-2.5">{session.courseName}</td>
                        <td className="max-w-[120px] truncate px-3 py-2.5">{session.batchName ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">{session.mentor?.name ?? '—'}</td>
                        <td className="max-w-[180px] truncate px-3 py-2.5 text-blue-600 underline underline-offset-2">{session.mentor?.email ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">{session.student?.name ?? '—'}</td>
                        <td className="max-w-[180px] truncate px-3 py-2.5 text-blue-600 underline underline-offset-2">{session.student?.email ?? '—'}</td>
                        <td className="px-3 py-2.5">{session.creditsUsed ?? '—'}</td>
                        <td className="px-3 py-2.5">{session.creditsLeft ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {fmtIsoDay(session.slotStart)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">{fmtTime(session.slotStart)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">{fmtTime(session.slotEnd)}</td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${statusStyle[status] ?? ''}`}>
                            {status}
                          </span>
                        </td>
                        <td className="max-w-[120px] truncate px-3 py-2.5 text-muted-foreground">
                          {getMentorSessionAttendanceLabel(session)}
                        </td>
                      </tr>
                    )
                  })}
            </tbody>
          </table>
        </div>

        {!loading && previewSessions.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Also included, to the right: Booked at, Cancelled by, Cancel requested by, Cancel reason,
            Cancellation note, Recording status, Mentor notes, Areas to improve, Student feedback.
            Dates use YYYY-MM-DD HH:mm in the org&apos;s time zone so Sheets can sort and filter them.
          </p>
        )}

        {!loading && previewSessions.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No sessions match the current filters.
          </p>
        )}
      </div>

      {/* Download dialog */}
      <DownloadCsvDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        courseName={course?.name}
        sessionCount={total ?? undefined}
        loading={loading}
        dateRangeLabel={dateRangeLabel ?? (dateFilterLabel[dateFilter] ?? 'Last 30 days')}
        filterChips={filterChips}
        filename={filename}
        downloading={downloading}
        error={error}
        onDownload={async () => {
          // Close only when the file was saved; on failure the dialog shows the error
          if (await downloadCsv()) setDialogOpen(false)
        }}
      />
    </main>
  )
}
