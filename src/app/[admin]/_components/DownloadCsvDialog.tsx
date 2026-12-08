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

/*
 * Layout and sizes follow the design (Download CSV): 520px, left aligned, near the
 * top; 18px title; 14px label/value rows with dividers; 12px grey column chips;
 * 40px buttons. Every text element sets its size, because globals.css gives
 * p/span/div/button 16px.
 */
const MUTED = 'text-[#506259] dark:text-muted-foreground'
const ROW = 'flex items-start justify-between gap-3 border-b border-[#ebe6e0] py-2 text-sm dark:border-border'
const LABEL = `shrink-0 whitespace-nowrap text-sm ${MUTED}`
const VALUE = 'min-w-0 text-right text-sm text-foreground'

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
  const count = sessionCount ?? 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/80"
        className="top-[120px] flex max-h-[calc(100vh-136px)] max-w-[520px] translate-y-0 flex-col gap-4 overflow-y-auto rounded-lg border-[#ebe6e0] bg-[#fbfaf8] p-6 text-left text-foreground shadow-lg dark:border-border dark:bg-background sm:max-w-[520px]"
      >
        <div className="flex flex-col gap-1.5">
          <DialogTitle className="text-left text-lg font-semibold text-foreground">
            Download session data
          </DialogTitle>
          {loading ? (
            <Skeleton className="h-4 w-72" />
          ) : (
            <p className={`text-left text-sm leading-normal ${MUTED}`}>
              <span className="text-sm font-bold text-foreground">
                {count} session{count === 1 ? '' : 's'}
              </span>{' '}
              match your filters. All of them are included, not only the page
              you are viewing.
            </p>
          )}
        </div>

        {/* Summary rows */}
        <div>
          {courseName && (
            <div className={ROW}>
              <span className={LABEL}>Course</span>
              {loading ? <Skeleton className="h-4 w-32" /> : <span className={VALUE}>{courseName}</span>}
            </div>
          )}
          <div className={ROW}>
            <span className={LABEL}>Dates</span>
            {loading ? <Skeleton className="h-4 w-40" /> : <span className={VALUE}>{dateRangeLabel ?? 'All time'}</span>}
          </div>
          <div className={ROW}>
            <span className={LABEL}>Mentor · Batch · Status</span>
            {loading ? <Skeleton className="h-4 w-36" /> : <span className={VALUE}>{filterChips.join(' · ')}</span>}
          </div>
          <div className={`${ROW} border-b-0`}>
            <span className={LABEL}>File</span>
            {loading ? (
              <Skeleton className="h-4 w-48" />
            ) : (
              <span className="min-w-0 break-all text-right font-mono text-xs text-foreground">
                {filename ? `${filename}.csv` : '—'}
              </span>
            )}
          </div>
        </div>

        {/* Column chips */}
        <div className="flex flex-wrap gap-1.5" aria-label="Columns in the file">
          {loading
            ? Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-20 rounded-md" />
              ))
            : COLUMN_CHIPS.map((chip) => (
                <span
                  key={chip}
                  className="inline-block rounded-md bg-[#efebe6] px-2 py-[3px] text-xs font-medium text-foreground dark:bg-muted"
                >
                  {chip}
                </span>
              ))}
        </div>

        {error && (
          <p role="alert" className="text-left text-sm text-destructive">
            {error}
          </p>
        )}

        {isEmpty && (
          <p className={`text-left text-sm ${MUTED}`}>
            No sessions match the current filters. Adjust the filters to
            download data.
          </p>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={downloading}
            onClick={() => onOpenChange(false)}
            className="h-10 border-[#ebe6e0] bg-white px-3.5 text-sm font-medium text-foreground hover:bg-[#edf8ef] dark:border-border dark:bg-card"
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
                      className="h-10 cursor-not-allowed gap-2 bg-[#2b5e2b] px-4 text-sm font-medium text-white opacity-50 hover:bg-[#2b5e2b]"
                    >
                      <Download className="h-4 w-4" />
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
              className="h-10 gap-2 bg-[#2b5e2b] px-4 text-sm font-medium text-white hover:bg-[#1f4721] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Downloading…' : 'Download CSV'}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
