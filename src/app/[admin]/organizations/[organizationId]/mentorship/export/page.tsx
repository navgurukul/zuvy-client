'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, usePathname, useSearchParams } from 'next/navigation'
import { ChevronLeft, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  exportCellText,
  downloadAdminMentorExportCsv,
  EXPORT_PREVIEW_ROWS,
  useAdminMentorExport,
} from '@/app/[admin]/hooks/useAdminMentorExport'
import { DownloadCsvDialog } from '@/app/[admin]/_components/DownloadCsvDialog'
import { safeReturnTo } from '@/utils/returnTo'

/*
 * Org-level Download CSV page, opened from the org Mentorship page with its filters:
 *   ?bootcampId=&course=   one course (course is its name, for labels); none = all courses
 *   ?range=all             all time, or ?from=&to= (YYYY-MM-DD in IST, inclusive)
 * It loads only the preview rows and the real row count; the dialog downloads the CSV
 * the server writes (format=csv), so an all-time export never sits in the browser.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/
const PREVIEW_ROWS = EXPORT_PREVIEW_ROWS
/** Columns shown in the preview; the rest are listed under it */
const PREVIEW_COLUMNS = 19

/** "4 Dec 2026" for a YYYY-MM-DD day */
function fmtDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)))
}

function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

/*
 * Same look as the course Download CSV page: a spreadsheet-style grid (grid lines, grey
 * header and row numbers, 12px text) that scrolls sideways inside its frame. Every
 * text element sets its size: globals.css gives p/span/div 16px.
 */
const MUTED = 'text-[#506259] dark:text-muted-foreground'
const GRID_CELL = 'whitespace-nowrap border border-[#e2ded8] px-2 py-1.5 text-left text-xs dark:border-border'
const GRID_HEAD = `${GRID_CELL} bg-[#f3f4f6] font-semibold text-foreground dark:bg-muted`
const ROW_NUMBER = `${GRID_CELL} w-8 bg-[#f3f4f6] text-center ${MUTED} dark:bg-muted`

export default function OrgMentorshipExportPage() {
  const { organizationId } = useParams<{ organizationId: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [dialogOpen, setDialogOpen] = useState(false)

  // Back to the Mentorship page as it was (its filters), else its plain URL
  const mentorshipHref = safeReturnTo(searchParams.get('returnTo')) ?? pathname.replace(/\/export$/, '')

  // Filters from the org Mentorship page (default: today, all courses, like that page)
  const bootcampId = Number(searchParams.get('bootcampId')) || undefined
  const courseParam = searchParams.get('course')
  const allTime = searchParams.get('range') === 'all'
  const fromParam = searchParams.get('from') ?? ''
  const toParam = searchParams.get('to') ?? ''
  const today = todayIST()
  const from = DAY.test(fromParam) ? fromParam : DAY.test(toParam) ? toParam : today
  const to = DAY.test(toParam) ? toParam : from

  const params = useMemo(() => ({
    orgId: organizationId,
    bootcampId,
    ...(allTime ? { range: 'all' as const } : { from, to }),
  }), [organizationId, bootcampId, allTime, from, to])

  const { data, loading, error, reload } = useAdminMentorExport(params)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const courseName = data?.filters.courseName ?? courseParam ?? (bootcampId ? undefined : 'All courses')
  const dateLabel = allTime ? 'All time' : from === to ? fmtDay(from) : `${fmtDay(from)} – ${fmtDay(to)}`
  const filterChips = ['All mentors', 'All batches', 'All statuses']

  const columns = data?.columns ?? []
  const previewColumns = columns.slice(0, PREVIEW_COLUMNS)
  const moreColumns = columns.slice(PREVIEW_COLUMNS)
  const previewRows = data?.sessions.slice(0, PREVIEW_ROWS) ?? []
  const count = data?.count ?? 0

  return (
    <main className="min-h-full bg-[#fbfaf8] px-4 py-6 text-left text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full min-w-0 max-w-[1500px] flex-col gap-5">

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
              Mentorship{courseName ? ` · ${courseName}` : ''}
            </h1>
            <p className={`mt-1 text-sm ${MUTED}`}>
              Filters: {dateLabel} · {filterChips.join(' · ')}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDialogOpen(true)}
            disabled={loading || !data}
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
              {loading
                ? 'Loading sessions…'
                : data
                  ? `File → Import → Upload, or drag the CSV into Drive. First ${Math.min(PREVIEW_ROWS, count)} of ${count} row${count === 1 ? '' : 's'}.`
                  : ''}
            </span>
          </div>

          {error ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#e2ded8] px-4 py-6 dark:border-border">
              <p role="alert" className="text-sm text-destructive">{error}</p>
              <Button type="button" variant="outline" onClick={() => void reload()} className="h-9 px-3 text-sm">
                Try again
              </Button>
            </div>
          ) : (
            /* Wider than the page: scrolls sideways inside this frame */
            <div className="w-full min-w-0 max-w-full overflow-x-auto rounded-md border border-[#e2ded8] [scrollbar-width:thin] dark:border-border">
              <table className="min-w-[1560px] border-collapse">
                <thead>
                  <tr>
                    <th className={ROW_NUMBER} aria-label="Row" />
                    {loading
                      ? Array.from({ length: PREVIEW_COLUMNS }).map((_, i) => (
                          <th key={i} className={GRID_HEAD}><Skeleton className="h-3 w-20" /></th>
                        ))
                      : previewColumns.map((column) => (
                          <th key={column.key} className={GRID_HEAD}>{column.label}</th>
                        ))}
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: PREVIEW_ROWS }).map((_, i) => (
                        <tr key={i}>
                          <td className={ROW_NUMBER}>{i + 2}</td>
                          {Array.from({ length: PREVIEW_COLUMNS }).map((__, column) => (
                            <td key={column} className={GRID_CELL}><Skeleton className="h-3 w-16" /></td>
                          ))}
                        </tr>
                      ))
                    : previewRows.map((row, index) => (
                        <tr key={row.bookingId}>
                          {/* Row 1 is the header row in Sheets, so data starts at 2 */}
                          <td className={ROW_NUMBER}>{index + 2}</td>
                          {previewColumns.map((column) => (
                            <td key={column.key} className={`${GRID_CELL} text-foreground`}>
                              {exportCellText(row, column.key) || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                </tbody>
              </table>
              {!loading && data && previewRows.length === 0 && (
                <p className={`px-4 py-6 text-center text-sm ${MUTED}`}>
                  No sessions match the current filters.
                </p>
              )}
            </div>
          )}

          {moreColumns.length > 0 && (
            <p className={`text-[13px] leading-normal ${MUTED}`}>
              Also included, to the right: {moreColumns.map((column) => column.label).join(', ')}.
              Dates use YYYY-MM-DD and times HH:mm (24-hour) in IST, so Sheets can sort and filter them.
            </p>
          )}
        </section>

        {/* Download dialog: the server writes the file (every matching session) */}
        <DownloadCsvDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          courseName={courseName ?? undefined}
          sessionCount={data ? count : undefined}
          loading={loading}
          dateRangeLabel={dateLabel}
          filterChips={filterChips}
          filename={data?.fileName.replace(/\.csv$/i, '')}
          error={downloadError ?? error}
          downloading={downloading}
          onDownload={async () => {
            if (!data || !params) return
            setDownloading(true)
            setDownloadError(null)
            try {
              // The server writes the file (every matching session); the page only
              // loaded the preview rows
              await downloadAdminMentorExportCsv(params, data.fileName)
              setDialogOpen(false)
            } catch {
              setDownloadError('Unable to download the CSV. Try again.')
            } finally {
              setDownloading(false)
            }
          }}
        />
      </div>
    </main>
  )
}
