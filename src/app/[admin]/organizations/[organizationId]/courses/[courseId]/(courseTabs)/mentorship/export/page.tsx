'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useSearchParams } from 'next/navigation'
import { ChevronLeft, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useBootcamps } from '@/app/[admin]/hooks/useBootcamps'
import { LIFECYCLE_STATE_BY_STATUS, useOrganizationMentorSessions } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import {
  MENTOR_SESSION_CSV_HEADERS,
  MENTOR_SESSION_CSV_PREVIEW_COLUMNS,
  toMentorSessionCsvRow,
  useDownloadMentorSessionsCsv,
} from '@/app/[admin]/hooks/useDownloadMentorSessionsCsv'
import { DownloadCsvDialog } from '@/app/[admin]/_components/DownloadCsvDialog'

/** Format a UTC ISO string as "DD Mon YYYY" */
function fmtDate(iso: string) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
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

/** The columns the preview shows: the first part of the file, in file order */
const PREVIEW_HEADERS = MENTOR_SESSION_CSV_HEADERS.slice(0, MENTOR_SESSION_CSV_PREVIEW_COLUMNS)
/** The columns that follow in the file, listed under the preview */
const MORE_HEADERS = MENTOR_SESSION_CSV_HEADERS.slice(MENTOR_SESSION_CSV_PREVIEW_COLUMNS)
const PREVIEW_ROWS = 5

/*
 * Layout and sizes follow the design (Download CSV). The preview is drawn like a
 * spreadsheet (grid lines, grey header and row numbers, 12px plain text) and is wider
 * than the page (min 1560px), so it scrolls sideways inside its frame. Every text
 * element sets its size: globals.css gives p/span/div 16px.
 */
const MUTED = 'text-[#506259] dark:text-muted-foreground'
const GRID_CELL = 'whitespace-nowrap border border-[#e2ded8] px-2 py-1.5 text-left text-xs dark:border-border'
const GRID_HEAD = `${GRID_CELL} bg-[#f3f4f6] font-semibold text-foreground dark:bg-muted`
const ROW_NUMBER = `${GRID_CELL} w-8 bg-[#f3f4f6] text-center ${MUTED} dark:bg-muted`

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

  // First rows for the preview; `total` is the number of rows the CSV will have
  const { sessions: previewSessions, total, loading } = useOrganizationMentorSessions(
    organizationId,
    PREVIEW_ROWS,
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
  const periodLabel = dateRangeLabel ?? dateFilterLabel[dateFilter] ?? 'Last 30 days'

  const filename = buildFilename(course?.name ?? 'course', dateFrom, dateTo)

  return (
    <main className="flex flex-col gap-5 pb-10 pt-4 text-left">

      {/* Back link */}
      <Link
        href={mentorshipHref}
        className="inline-flex w-fit items-center gap-1 text-sm font-medium text-foreground hover:text-[#2b5e2b] dark:hover:text-green-400"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Mentorship
      </Link>

      {/* Heading: title and filters left, Download CSV right */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-[22px] font-bold leading-tight text-foreground">
            Mentorship{course?.name ? ` · ${course.name}` : ''}
          </h1>
          <p className={`mt-1 text-sm ${MUTED}`}>
            Filters: {periodLabel} · {filterChips.join(' · ')}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setDialogOpen(true)}
          className="h-10 shrink-0 gap-2 border-[#ebe6e0] bg-white px-3.5 text-sm font-medium text-foreground hover:bg-[#edf8ef] dark:hover:bg-muted dark:border-border dark:bg-card"
        >
          <Download className="h-4 w-4" />
          Download CSV
        </Button>
      </div>

      {/* Preview: how the file opens in Google Sheets */}
      <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-[#ebe6e0] bg-white p-5 dark:border-border dark:bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-[17px] font-bold text-foreground">
            How the file opens in Google Sheets
          </h2>
          <span className={`text-[13px] ${MUTED}`}>
            File → Import → Upload, or drag the CSV into Drive. Sample rows.
          </span>
        </div>

        {/* Wider than the page: scrolls sideways inside this frame */}
        <div className="w-full min-w-0 max-w-full overflow-x-auto rounded-md border border-[#e2ded8] [scrollbar-width:thin] dark:border-border">
          <table className="min-w-[1560px] border-collapse">
            <thead>
              <tr>
                <th className={ROW_NUMBER} aria-label="Row" />
                {PREVIEW_HEADERS.map((header) => (
                  <th key={header} className={GRID_HEAD}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: PREVIEW_ROWS }).map((_, i) => (
                    <tr key={i}>
                      <td className={ROW_NUMBER}>{i + 2}</td>
                      {PREVIEW_HEADERS.map((header) => (
                        <td key={header} className={GRID_CELL}>
                          <Skeleton className="h-3 w-16" />
                        </td>
                      ))}
                    </tr>
                  ))
                : previewSessions.map((session, index) => (
                    <tr key={session.bookingId}>
                      {/* Row 1 is the header row in Sheets, so data starts at 2 */}
                      <td className={ROW_NUMBER}>{index + 2}</td>
                      {toMentorSessionCsvRow(session)
                        .slice(0, MENTOR_SESSION_CSV_PREVIEW_COLUMNS)
                        .map((value, column) => (
                          <td key={PREVIEW_HEADERS[column]} className={`${GRID_CELL} text-foreground`}>
                            {value || '—'}
                          </td>
                        ))}
                    </tr>
                  ))}
            </tbody>
          </table>
          {!loading && previewSessions.length === 0 && (
            <p className={`px-4 py-6 text-center text-sm ${MUTED}`}>
              No sessions match the current filters.
            </p>
          )}
        </div>

        <p className={`text-[13px] leading-normal ${MUTED}`}>
          Also included, to the right: {MORE_HEADERS.join(', ')}. Dates use YYYY-MM-DD and
          times HH:mm (24-hour) in your local time, so Sheets can sort and filter them.
        </p>
      </section>

      {/* Download dialog */}
      <DownloadCsvDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        courseName={course?.name}
        sessionCount={total ?? undefined}
        loading={loading}
        dateRangeLabel={periodLabel}
        filterChips={filterChips}
        filename={filename}
        downloading={downloading}
        error={error}
        onDownload={async () => {
          // Close only when the file was saved; on failure the dialog shows the error
          if (await downloadCsv({ filename })) setDialogOpen(false)
        }}
      />
    </main>
  )
}
