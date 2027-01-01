'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { CalendarDays, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DataTablePagination } from '@/app/_components/datatable/data-table-pagination'
import { SearchBox } from '@/utils/searchBox'
import type { Suggestion } from '@/utils/searchType'
import { api } from '@/utils/axios.config'
import type { OrganizationMentorSessionMetrics } from '@/app/[admin]/hooks/useOrganizationMentorSessionMetrics'
import type { CourseMentor } from '@/app/[admin]/hooks/useCourseMentors'
import type { BatchListItem } from '@/app/[admin]/hooks/hookType'
import { LIFECYCLE_STATE_BY_STATUS } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { createMentorshipColumns, type MentorshipBooking } from './columns'

const dateFilterLabels: Record<string, string> = {
  last7: 'Last 7 days',
  last30: 'Last 30 days',
  allTime: 'All time',
}

type Props = {
  bookings: MentorshipBooking[]
  total: number
  pageLimit: number
  onPageChange: (offset: number) => void
  courseName?: string
  organizationId: string | number
  courseId: string | number
  search: string
  onSearchChange: (search: string) => void
  dateFilter: string
  onDateFilterChange: (value: string) => void
  from: string
  metrics: OrganizationMentorSessionMetrics | null
  mentors: CourseMentor[]
  batches: BatchListItem[]
  statusFilter: string
  onStatusFilterChange: (status: string) => void
  onResetPage: () => void
  selectedBatchId: string
  onSelectedBatchChange: (id: string) => void
  selectedMentorId: string
  onSelectedMentorChange: (id: string) => void
  mentorIdScope?: string | number
  recordingsOnly: boolean
  onRecordingsOnlyChange: (value: boolean) => void
  onView: (booking: MentorshipBooking) => void
  /** Left out for view-only users (Ops): no Cancel button */
  onCancel?: (booking: MentorshipBooking) => void
  loading?: boolean
  error?: string | null
}

export function MentorshipBookingsTable({
  bookings, total, pageLimit, onPageChange, courseName, organizationId, courseId, search, onSearchChange, metrics, mentors, batches,
  statusFilter, onStatusFilterChange, onResetPage, selectedBatchId, onSelectedBatchChange,
  selectedMentorId, onSelectedMentorChange, recordingsOnly, onRecordingsOnlyChange,
  mentorIdScope,
  dateFilter, onDateFilterChange, from,
  onView, onCancel, loading = false, error,
}: Props) {
  const [searchDraft, setSearchDraft] = useState(search)
  useEffect(() => setSearchDraft(search), [search])
  const effectiveMentorId = mentorIdScope ?? (selectedMentorId || undefined)

  // Suggestions use the same course scope and filters as the table
  const fetchSuggestionsApi = useCallback(async (query: string): Promise<Suggestion[]> => {
    const lifecycleState = LIFECYCLE_STATE_BY_STATUS[statusFilter]
    const response = await api.get<{ data?: MentorshipBooking['session'][] }>(
      '/course-admin/mentor-sessions',
      {
        params: {
          orgId: organizationId,
          bootcampId: courseId,
          ...(selectedBatchId ? { batchId: selectedBatchId } : {}),
          ...(recordingsOnly ? { hasRecording: true } : {}),
          ...(effectiveMentorId ? { mentorId: effectiveMentorId } : {}),
          ...(lifecycleState ? { lifecycleState } : {}),
          ...(from ? { from } : {}),
          search: query,
          limit: 10,
          offset: 0,
        },
      },
    )
    return (response.data.data ?? []).map((session) => ({
      id: session.bookingId,
      name: `${session.mentor.name} · ${session.student.name}`,
      mentorEmail: session.mentor.email,
      studentEmail: session.student.email,
      searchValue: query,
    }))
  }, [courseId, effectiveMentorId, from, organizationId, recordingsOnly, selectedBatchId, statusFilter])

  const fetchSearchResultsApi = useCallback(async (query: string) => {
    onResetPage()
    onSearchChange(query.trim())
  }, [onResetPage, onSearchChange])

  const defaultFetchApi = useCallback(async () => {
    setSearchDraft('')
    onResetPage()
    onSearchChange('')
  }, [onResetPage, onSearchChange])

  // The server already applies every filter, so the rows are shown as returned
  const columns = useMemo(() => createMentorshipColumns(onView, onCancel), [onView, onCancel])
  const table = useReactTable({ data: bookings, columns, getCoreRowModel: getCoreRowModel() })
  const clearFilters = () => {
    onResetPage()
    onDateFilterChange('allTime')
    onStatusFilterChange('All')
    onSelectedBatchChange('')
    onSelectedMentorChange('')
    onRecordingsOnlyChange(false)
    onSearchChange('')
    setSearchDraft('')
  }

  return <Card className="shadow-none">
    <CardContent className="p-4">
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div className="text-left"><h2 className="font-heading text-lg font-bold leading-tight text-foreground">Bookings</h2><p className="mt-0.5 text-[13px] text-[#506259] dark:text-muted-foreground">Browse mentorship sessions and attendance.</p></div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter bookings by status">
          {[{ label: 'All', value: 'All' }, { label: 'Upcoming', value: 'Upcoming' }, { label: 'Completed', value: 'Completed' }, { label: 'Missed', value: 'Missed' }, { label: 'Cancelled', value: 'Cancelled' }].map(({ label, value }) => {
            // Course-wide counts for the selected date range; hidden until metrics load
            const count = metrics
              ? value === 'All' ? metrics.totalSessions
                : value === 'Upcoming' ? metrics.scheduledSessions
                  : value === 'Completed' ? metrics.completedSessions
                    : value === 'Missed' ? metrics.noShowSessions
                      : metrics.cancelledSessions
              : ''
            return <Button key={value} size="sm" variant={statusFilter === value ? 'default' : 'outline'} className="h-8 gap-1.5 rounded-full px-3 text-[13px] font-medium" onClick={() => { onResetPage(); onStatusFilterChange(value) }}>{label}<span className="text-[13px] opacity-75">{count}</span></Button>
          })}
        </div>
      </div>

      {/* Filters: 40px tall, 14px text (design .sel). SelectValue renders a <span>, which
          globals.css sizes at 16px, hence the explicit [&>span] sizes on the triggers. */}
      <div className="mt-3 grid gap-2 lg:grid-cols-[minmax(240px,1fr)_160px_170px_170px_auto]">
        <div className="min-w-0">
          <SearchBox
            placeholder="Search student or mentor"
            fetchSuggestionsApi={fetchSuggestionsApi}
            fetchSearchResultsApi={fetchSearchResultsApi}
            defaultFetchApi={defaultFetchApi}
            getSuggestionLabel={(suggestion) => (
              <div>
                <div className="font-medium">{suggestion.name}</div>
                <div className="text-xs text-muted-foreground">{suggestion.mentorEmail} · {suggestion.studentEmail}</div>
              </div>
            )}
            getSuggestionValue={(suggestion) => String(suggestion.searchValue ?? '')}
            inputWidth="w-full"
            value={searchDraft}
            onSearchChange={setSearchDraft}
          />
        </div>
        <div className="flex h-10 mt-2 items-center gap-2 rounded-md border border-[#ebe6e0] bg-[#fbfaf8] pl-3 text-sm dark:border-border dark:bg-background">
          <CalendarDays className="h-4 w-4 shrink-0 text-[#506259] dark:text-muted-foreground" />
          <Select value={dateFilter} onValueChange={(value) => { onResetPage(); onDateFilterChange(value) }}>
            <SelectTrigger aria-label="Date range" className="h-9 min-w-0 flex-1 border-0 bg-transparent pl-0 pr-3 text-sm font-normal text-[#212c26] shadow-none focus:ring-0 dark:text-foreground [&>span]:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="[&_span]:text-sm">
              <SelectItem value="last30">Last 30 days</SelectItem>
              <SelectItem value="last7">Last 7 days</SelectItem>
              <SelectItem value="allTime">All time</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {!mentorIdScope && <Select value={selectedMentorId || 'all'} onValueChange={(value) => { onResetPage(); onSelectedMentorChange(value === 'all' ? '' : value) }}>
          <SelectTrigger aria-label="Filter mentor" className="h-10 mt-2 border-[#ebe6e0] bg-[#fbfaf8] text-sm font-normal text-[#212c26] dark:border-border dark:bg-background dark:text-foreground [&>span]:truncate [&>span]:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="[&_span]:text-sm">
            <SelectItem value="all">All mentors</SelectItem>
            {mentors.map((mentor) => <SelectItem key={mentor.id} value={String(mentor.id)}>{mentor.name}</SelectItem>)}
          </SelectContent>
        </Select>}
        <Select value={selectedBatchId || 'all'} onValueChange={(value) => { onResetPage(); onSelectedBatchChange(value === 'all' ? '' : value) }}>
          <SelectTrigger aria-label="Filter batch" className="h-10 mt-2 border-[#ebe6e0] bg-[#fbfaf8] text-sm font-normal text-[#212c26] dark:border-border dark:bg-background dark:text-foreground [&>span]:truncate [&>span]:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="[&_span]:text-sm">
            <SelectItem value="all">All batches</SelectItem>
            {batches.map((batch) => <SelectItem key={batch.id} value={String(batch.id)}>{batch.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <label htmlFor="recordings" className="flex h-10 mt-2 items-center gap-2 rounded-md border border-[#ebe6e0] bg-[#fbfaf8] px-3 text-sm text-[#212c26] dark:border-border dark:bg-background dark:text-foreground"><Checkbox id="recordings" checked={recordingsOnly} onCheckedChange={(value) => { onResetPage(); onRecordingsOnlyChange(value === true) }} /><span className="cursor-pointer whitespace-nowrap text-sm">Has recording</span></label>
      </div>

      <div className="mt-3 overflow-x-auto">
    {/* Design: th 13px medium #506259, 48px tall; td 14px with 14px / 16px padding */}
    <table className="w-full min-w-[1240px] border-collapse text-left text-sm">
      <thead><tr className="border-b border-[#ebe6e0] text-[#506259] dark:border-border dark:text-muted-foreground">{table.getHeaderGroups().flatMap((group) => group.headers).map((header) => <th key={header.id} className="h-12 whitespace-nowrap px-4 text-[13px] font-medium">{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr></thead>
      <tbody>
        {loading ? <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-slate-500 dark:text-muted-foreground">Loading bookings…</td></tr>
          : error ? <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-red-600 dark:text-red-400">{error}</td></tr>
            : table.getRowModel().rows.length ? table.getRowModel().rows.map((row) => <tr key={row.id} className="border-b border-[#ebe6e0] last:border-0 hover:bg-[#efebe6]/25 dark:border-border dark:hover:bg-muted/40">{row.getVisibleCells().map((cell) => <td key={cell.id} className="px-4 py-3.5 align-middle text-sm">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)
              : <tr><td colSpan={columns.length} className="px-4 py-3">
                <div className="px-4 py-8 text-center">
                  <div className="flex min-h-[145px] flex-col items-center justify-center rounded-md border border-dashed border-[#e4d9ce] px-4 py-5 dark:border-border">
                    <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#f2efeb] text-[#52625d] dark:bg-muted dark:text-muted-foreground">
                      {metrics?.totalSessions === 0 ? <CalendarDays className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                    </span>
                    <p className="text-xs font-semibold text-foreground">
                      {metrics?.totalSessions === 0 ? 'No sessions booked yet' : 'No sessions match these filters'}
                    </p>
                    <p className="mt-1 max-w-sm text-[11px] leading-4 text-muted-foreground">
                      {metrics?.totalSessions === 0
                        ? 'When students book a mentor in this course, each booking shows up here.'
                        : 'Try a wider date range or clear the mentor and status filters.'}
                    </p>
                    {metrics?.totalSessions !== 0 && (
                      <Button size="sm" variant="outline" className="mt-3 h-7 bg-white px-3 text-[11px]" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    )}
                  </div>
                </div>
              </td></tr>}
      </tbody>
    </table>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-[#ebe6e0] pt-3.5 dark:border-border"><span className="text-[13px] text-[#506259] dark:text-muted-foreground">Showing {bookings.length} of {total} bookings{courseName ? ` for ${courseName}` : ''}</span><span className="text-[13px] text-[#506259] dark:text-muted-foreground">{dateFilterLabels[dateFilter]}</span></div>
      <DataTablePagination
        totalStudents={total}
        lastPage={Math.max(1, Math.ceil(total / pageLimit))}
        pages={Math.max(1, Math.ceil(total / pageLimit))}
        fetchStudentData={onPageChange}
      />
    </CardContent>
  </Card>
}
