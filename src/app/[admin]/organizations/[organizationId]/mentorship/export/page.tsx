'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useSearchParams } from 'next/navigation'
import { ChevronLeft, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useOrganizationMentorSessions } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { DownloadCsvDialog } from '@/app/[admin]/_components/DownloadCsvDialog'

function fmtDate(iso: string) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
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

/** Inline CSV download — builds from the loaded sessions */
function downloadOrgCsv(
  sessions: ReturnType<typeof useOrganizationMentorSessions>['sessions'],
  organizationId: string,
) {
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const rows = sessions.map((s) => [
    s.bookingId,
    s.courseName,
    s.batchName,
    s.mentor?.name,
    s.mentor?.email,
    s.student?.name,
    s.student?.email,
    s.creditsUsed,
    s.creditsLeft,
    s.slotStart ? new Date(s.slotStart).toISOString().slice(0, 10) : '',
    fmtTime(s.slotStart),
    fmtTime(s.slotEnd),
    getStatus(s.lifecycleState, s.status),
    (s.attendanceStatus ?? '').replaceAll('_', ' ').toLowerCase(),
  ])
  const csv = [TABLE_HEADERS, ...rows]
    .map((row) => row.map(escape).join(','))
    .join('\r\n')
  const url = URL.createObjectURL(
    new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = `mentorship-${organizationId}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function OrgMentorshipExportPage() {
  const { organizationId } = useParams<{ organizationId: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const dateFrom = searchParams.get('from') ?? ''
  const dateTo = searchParams.get('to') ?? ''
  const selectedCourse = searchParams.get('course') ?? 'All courses'

  const mentorshipHref = pathname.replace(/\/export$/, '')

  const { sessions: allSessions, total, loading } = useOrganizationMentorSessions(
    organizationId,
    1000,
    0,
  )

  const filteredSessions = useMemo(
    () =>
      selectedCourse === 'All courses'
        ? allSessions
        : allSessions.filter((s) => s.courseName === selectedCourse),
    [allSessions, selectedCourse],
  )

  const previewSessions = filteredSessions.slice(0, 5)

  const dateRangeLabel =
    dateFrom && dateTo ? `${fmtDate(dateFrom)} – ${fmtDate(dateTo)}` : undefined

  const filterChips = [
    selectedCourse !== 'All courses' ? selectedCourse : 'All courses',
  ]

  const filename = `mentorship-${organizationId}${dateFrom ? `_${dateFrom.slice(0, 10)}` : ''}${dateTo ? `_${dateTo.slice(0, 10)}` : ''}`

  const handleDownload = async () => {
    setDownloading(true)
    try {
      downloadOrgCsv(filteredSessions, organizationId)
      setDialogOpen(false)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <main className="min-h-full px-4 py-6 text-left sm:px-6 lg:px-8">
      <div className="space-y-5">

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
            Mentorship
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Filters: {dateRangeLabel ?? 'All time'} · {filterChips.join(' · ')}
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

      {/* Preview table section */}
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
                {/* Row-number column */}
                <th className="w-8 px-3 py-2.5 text-muted-foreground" />
                {TABLE_HEADERS.map((h) => (
                  <th
                    key={h}
                    className="whitespace-nowrap px-3 py-2.5 font-semibold text-foreground"
                  >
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
                      <tr
                        key={session.bookingId}
                        className="border-b border-border last:border-0"
                      >
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {index + 2}
                        </td>
                        <td className="px-3 py-2.5 font-mono">{session.bookingId}</td>
                        <td className="max-w-[140px] truncate px-3 py-2.5">
                          {session.courseName}
                        </td>
                        <td className="max-w-[120px] truncate px-3 py-2.5">
                          {session.batchName ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">
                          {session.mentor?.name ?? '—'}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2.5 text-blue-600 underline underline-offset-2">
                          {session.mentor?.email ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium">
                          {session.student?.name ?? '—'}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2.5 text-blue-600 underline underline-offset-2">
                          {session.student?.email ?? '—'}
                        </td>
                        <td className="px-3 py-2.5">{session.creditsUsed ?? '—'}</td>
                        <td className="px-3 py-2.5">{session.creditsLeft ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {session.slotStart
                            ? new Date(session.slotStart).toISOString().slice(0, 10)
                            : '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {fmtTime(session.slotStart)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {fmtTime(session.slotEnd)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${statusStyle[status] ?? ''}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="max-w-[120px] truncate px-3 py-2.5 text-muted-foreground">
                          {(session.attendanceStatus ?? '')
                            .replaceAll('_', ' ')
                            .toLowerCase() || '—'}
                        </td>
                      </tr>
                    )
                  })}
            </tbody>
          </table>
        </div>

        {!loading && previewSessions.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Also included, to the right: Booked at, Cancelled by, Cancel requested
            by, Cancel reason, Cancellation note, Recording status, Mentor notes,
            Areas to improve, Student feedback. Dates use YYYY-MM-DD HH:mm in the
            org&apos;s time zone so Sheets can sort and filter them.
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
        sessionCount={filteredSessions.length}
        loading={loading}
        dateRangeLabel={dateRangeLabel ?? 'All time'}
        filterChips={filterChips}
        filename={filename}
        downloading={downloading}
        onDownload={handleDownload}
      />
      </div>
    </main>
  )
}
