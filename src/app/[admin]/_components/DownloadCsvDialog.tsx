'use client'

import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Human-readable course name shown in the dialog */
  courseName?: string
  /** Number of sessions that match the current filters. undefined = still loading */
  sessionCount?: number
  /** True while the session count / data is still being fetched */
  loading?: boolean
  /** Pre-formatted date range string, e.g. "19 Sep – 19 Oct 2026" */
  dateRangeLabel?: string
  /** Filter summary chips, e.g. ["All mentors", "All batches", "All statuses"] */
  filterChips?: string[]
  /** Suggested filename (without extension) */
  filename?: string
  /** Whether the download is in progress */
  downloading?: boolean
  /** Error message from the last download attempt */
  error?: string | null
  onDownload: () => void
}

/** Column chips shown in the dialog — mirrors the design */
const COLUMN_CHIPS = [
  'Booking ID',
  'Course',
  'Batch',
  'Mentor',
  'Student',
  'Emails',
  'Credits used and left',
  'Date and times',
  'Status',
  'Join times',
  'Cancellation',
  'Ratings',
  'Feedback',
  'Recording URL',
]

export function DownloadCsvDialog({
  open,
  onOpenChange,
  courseName,
  sessionCount,
  loading = false,
  dateRangeLabel,
  filterChips = ['All', 'All', 'All'],
  filename,
  downloading = false,
  error,
  onDownload,
}: Props) {
  const isEmpty = !loading && sessionCount === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[500px] gap-0 rounded-xl border-border bg-background p-7 text-foreground shadow-xl sm:max-w-[500px]">

        {/* Title — centered */}
        <DialogTitle className="text-center text-base font-semibold text-foreground">
          Download session data
        </DialogTitle>

        {/* Session count line — centered */}
        <div className="mt-2 text-center text-sm leading-relaxed text-muted-foreground">
          {loading ? (
            <Skeleton className="mx-auto h-4 w-72" />
          ) : (
            <p>
              <span className="font-semibold text-foreground">
                {sessionCount ?? 0} sessions
              </span>{' '}
              match your filters. All of them are included, not only the page
              you are viewing.
            </p>
          )}
        </div>

        {/* Summary rows */}
        <div className="mt-5 divide-y divide-border rounded-md border border-border">
          {/* Course row */}
          {courseName && (
            <div className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="text-muted-foreground">Course</span>
              {loading ? (
                <Skeleton className="h-4 w-32" />
              ) : (
                <span className="font-medium text-foreground">{courseName}</span>
              )}
            </div>
          )}

          {/* Dates row */}
          <div className="flex items-center justify-between px-4 py-2.5 text-sm">
            <span className="text-muted-foreground">Dates</span>
            {loading ? (
              <Skeleton className="h-4 w-40" />
            ) : (
              <span className="font-medium text-foreground">
                {dateRangeLabel ?? 'All time'}
              </span>
            )}
          </div>

          {/* Filters row */}
          <div className="flex items-center justify-between px-4 py-2.5 text-sm">
            <span className="text-muted-foreground">Mentor · Batch · Status</span>
            {loading ? (
              <Skeleton className="h-4 w-36" />
            ) : (
              <span className="font-medium text-foreground">
                {filterChips.join(' · ')}
              </span>
            )}
          </div>

          {/* File row */}
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
            <span className="shrink-0 text-muted-foreground">File</span>
            {loading ? (
              <Skeleton className="h-4 w-48" />
            ) : (
              <span className="break-all text-right font-mono text-xs text-foreground">
                {filename ? `${filename}.csv` : '—'}
              </span>
            )}
          </div>
        </div>

        {/* Column chips */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {loading
            ? Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-20 rounded-md" />
              ))
            : COLUMN_CHIPS.map((chip) => (
                <span
                  key={chip}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground"
                >
                  {chip}
                </span>
              ))}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}

        {/* Empty-state notice */}
        {isEmpty && (
          <p className="mt-3 text-center text-xs text-muted-foreground">
            No sessions match the current filters. Adjust the filters to
            download data.
          </p>
        )}

        {/* Actions */}
        <div className="mt-6 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={downloading}
            onClick={() => onOpenChange(false)}
            className="h-9 border-border bg-background px-5 text-sm"
          >
            Cancel
          </Button>

          {isEmpty ? (
            /* Disabled with tooltip when 0 sessions */
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  {/* span required so tooltip works on a disabled button */}
                  <span className="inline-flex">
                    <Button
                      type="button"
                      disabled
                      className="h-9 cursor-not-allowed bg-[#28622f] px-5 text-sm font-semibold text-white opacity-50 hover:bg-[#28622f]"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download CSV
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  No sessions to download for these filters.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : (
            <Button
              type="button"
              disabled={downloading || loading}
              onClick={onDownload}
              className="h-9 bg-[#28622f] px-5 text-sm font-semibold text-white hover:bg-[#204f26] disabled:opacity-60"
            >
              <Download className="mr-2 h-4 w-4" />
              {downloading ? 'Downloading…' : 'Download CSV'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
