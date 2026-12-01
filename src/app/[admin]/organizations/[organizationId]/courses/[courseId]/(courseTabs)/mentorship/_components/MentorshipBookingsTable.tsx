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
import { createMentorshipColumns, type MentorshipBooking } from './columns'

const dateFilterLabels: Record<string, string> = {
  last7: 'Last 7 days',
  last30: 'Last 30 days',
  last90: 'Last 90 days',
  thisMonth: 'This month',
  lastMonth: 'Last month',
  next7: 'Next 7 days',
  next30: 'Next 30 days',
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
  to: string
  isAdminRoute: boolean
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
  recordingsOnly: boolean
  onRecordingsOnlyChange: (value: boolean) => void
  onView: (booking: MentorshipBooking) => void
  onCancel: (booking: MentorshipBooking) => void
  loading?: boolean
  error?: string | null
}

export function MentorshipBookingsTable({
  bookings, total, pageLimit, onPageChange, courseName, organizationId, courseId, search, onSearchChange, isAdminRoute, metrics, mentors, batches,
  statusFilter, onStatusFilterChange, onResetPage, selectedBatchId, onSelectedBatchChange,
  selectedMentorId, onSelectedMentorChange, recordingsOnly, onRecordingsOnlyChange,
  dateFilter, onDateFilterChange, from, to,
  onView, onCancel, loading = false, error,
}: Props) {
  const [searchDraft, setSearchDraft] = useState(search)
  const [batchFilter, setBatchFilter] = useState('All batches')
  const [mentorFilter, setMentorFilter] = useState('All mentors')
  useEffect(() => setSearchDraft(search), [search])

  const fetchSuggestionsApi = useCallback(async (query: string): Promise<Suggestion[]> => {
    const response = await api.get<{ data?: MentorshipBooking['session'][] }>(
      '/course-admin/mentor-sessions',
      {
        params: {
          orgId: organizationId,
          ...(isAdminRoute ? { bootcampId: courseId } : {}),
          ...(selectedBatchId ? { batchId: selectedBatchId } : {}),
          ...(recordingsOnly ? { hasRecording: true } : {}),
          ...(selectedMentorId ? { mentorId: selectedMentorId } : {}),
          ...(statusFilter !== 'All' ? { lifecycleState: statusFilter === 'Upcoming' ? 'SCHEDULED' : statusFilter === 'Missed' ? 'MISSED' : statusFilter.toUpperCase() } : {}),
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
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
  }, [courseId, from, isAdminRoute, organizationId, recordingsOnly, selectedBatchId, selectedMentorId, statusFilter, to])

  const fetchSearchResultsApi = useCallback(async (query: string) => {
    onResetPage()
    onSearchChange(query.trim())
  }, [onResetPage, onSearchChange])

  const defaultFetchApi = useCallback(async () => {
    setSearchDraft('')
    onResetPage()
    onSearchChange('')
  }, [onResetPage, onSearchChange])

  const visibleBookings = useMemo(() => bookings.filter((booking) => {
    return (statusFilter === 'All' || booking.status === statusFilter)
      && (isAdminRoute || batchFilter === 'All batches' || booking.batch === batchFilter)
      && (isAdminRoute ? !selectedMentorId || booking.mentorId === selectedMentorId : mentorFilter === 'All mentors' || booking.mentor === mentorFilter)
      && (!recordingsOnly || booking.recording)
  }), [batchFilter, bookings, isAdminRoute, mentorFilter, recordingsOnly, selectedBatchId, selectedMentorId, statusFilter])
  const columns = useMemo(() => createMentorshipColumns(onView, onCancel), [onView, onCancel])
  const table = useReactTable({ data: visibleBookings, columns, getCoreRowModel: getCoreRowModel() })
  const clearFilters = () => {
    onResetPage()
    onDateFilterChange('allTime')
    onStatusFilterChange('All')
    onSelectedBatchChange('')
    onSelectedMentorChange('')
    onRecordingsOnlyChange(false)
    onSearchChange('')
    setSearchDraft('')
    setBatchFilter('All batches')
    setMentorFilter('All mentors')
  }

  return <Card className="shadow-none">
    <CardContent className="p-4">
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div><h2 className="font-semibold text-base">Bookings</h2><p className="mt-0.5 text-xs text-muted-foreground">Browse mentorship sessions and attendance.</p></div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter bookings by status">
          {[{ label: 'All', value: 'All' }, { label: 'Upcoming', value: 'Upcoming' }, { label: 'Completed', value: 'Completed' }, { label: 'No-shows', value: 'Missed' }, { label: 'Cancelled', value: 'Cancelled' }].map(({ label, value }) => {
            const count = isAdminRoute && metrics
              ? value === 'All' ? metrics.totalSessions
                : value === 'Upcoming' ? metrics.scheduledSessions
                  : value === 'Completed' ? metrics.completedSessions
                    : value === 'Missed' ? metrics.studentNoShows + metrics.mentorNoShows
                      : metrics.cancelledSessions
              : value === 'All' ? bookings.length : bookings.filter((booking) => booking.status === value).length
            return <Button key={value} size="sm" variant={statusFilter === value ? 'default' : 'outline'} className="h-7 rounded-full px-3 text-[11px]" onClick={() => { onResetPage(); onStatusFilterChange(value) }}>{label} <span className="ml-1 opacity-75">{count}</span></Button>
          })}
        </div>
      </div>

      <div className="mt-3 grid gap-2 lg:grid-cols-[minmax(240px,1fr)_140px_150px_140px_145px]">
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
        <div className="flex h-9 items-center gap-2 rounded-md border border-[#e7e1da] bg-[#fbfaf8] px-2 text-xs dark:border-border dark:bg-background">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-muted-foreground" />
          <Select value={dateFilter} onValueChange={(value) => { onResetPage(); onDateFilterChange(value) }}>
            <SelectTrigger aria-label="Date range" className="h-8 w-[118px] border-0 bg-transparent px-1 text-xs shadow-none focus:ring-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="last7">Last 7 days</SelectItem>
              <SelectItem value="last30">Last 30 days</SelectItem>
              <SelectItem value="last90">Last 90 days</SelectItem>
              <SelectItem value="thisMonth">This month</SelectItem>
              <SelectItem value="lastMonth">Last month</SelectItem>
              <SelectItem value="next7">Next 7 days</SelectItem>
              <SelectItem value="next30">Next 30 days</SelectItem>
              <SelectItem value="allTime">All time</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {isAdminRoute ? (
          <Select value={selectedMentorId || 'all'} onValueChange={(value) => { onResetPage(); onSelectedMentorChange(value === 'all' ? '' : value) }}>
            <SelectTrigger aria-label="Filter mentor" className="h-9 border-[#e7e1da] bg-[#fbfaf8] text-xs dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All mentors</SelectItem>
              {mentors.map((mentor) => <SelectItem key={mentor.id} value={String(mentor.id)}>{mentor.name}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <Select value={mentorFilter === 'All mentors' ? 'all' : mentorFilter} onValueChange={(value) => setMentorFilter(value === 'all' ? 'All mentors' : value)}>
            <SelectTrigger aria-label="Filter mentor" className="h-9 border-[#e7e1da] bg-[#fbfaf8] text-xs dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All mentors</SelectItem>
              {Array.from(new Set(bookings.map((booking) => booking.mentor))).map((mentor) => <SelectItem key={mentor} value={mentor}>{mentor}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {isAdminRoute ? (
          <Select value={selectedBatchId || 'all'} onValueChange={(value) => { onResetPage(); onSelectedBatchChange(value === 'all' ? '' : value) }}>
            <SelectTrigger aria-label="Filter batch" className="h-9 border-[#e7e1da] bg-[#fbfaf8] text-xs dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All batches</SelectItem>
              {batches.map((batch) => <SelectItem key={batch.id} value={String(batch.id)}>{batch.name}</SelectItem>)}
            </SelectContent>
          </Select>
        ) : (
          <Select value={batchFilter === 'All batches' ? 'all' : batchFilter} onValueChange={(value) => setBatchFilter(value === 'all' ? 'All batches' : value)}>
            <SelectTrigger aria-label="Filter batch" className="h-9 border-[#e7e1da] bg-[#fbfaf8] text-xs dark:border-border dark:bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All batches</SelectItem>
              {Array.from(new Set(bookings.map((booking) => booking.batch).filter((batch) => batch !== '—'))).map((batch) => <SelectItem key={batch} value={batch}>{batch}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <label htmlFor="recordings" className="flex h-9 items-center gap-2 rounded-md border border-[#e7e1da] bg-[#fbfaf8] px-3 text-xs dark:border-border dark:bg-background"><Checkbox id="recordings" checked={recordingsOnly} onCheckedChange={(value) => { if (isAdminRoute) onResetPage(); onRecordingsOnlyChange(value === true) }} /><span className="cursor-pointer whitespace-nowrap">Has recording</span></label>
      </div>

      <div className="mt-3 overflow-x-auto">
    <table className="w-full min-w-[1160px] border-collapse text-left text-[11px]">
      <thead><tr className="border-b border-[#e9e3dd] text-slate-600 dark:border-border dark:text-muted-foreground">{table.getHeaderGroups().flatMap((group) => group.headers).map((header) => <th key={header.id} className="whitespace-nowrap px-3 py-3 font-medium">{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</th>)}</tr></thead>
      <tbody>
        {loading ? <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-slate-500 dark:text-muted-foreground">Loading bookings…</td></tr>
          : error ? <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-red-600 dark:text-red-400">{error}</td></tr>
            : table.getRowModel().rows.length ? table.getRowModel().rows.map((row) => <tr key={row.id} className="border-b border-[#eee9e3] last:border-0 hover:bg-[#fbfaf8] dark:border-border dark:hover:bg-muted/40">{row.getVisibleCells().map((cell) => <td key={cell.id} className="px-3 py-3">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)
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
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground"><span>Showing {visibleBookings.length} bookings{courseName ? ` for ${courseName}` : ''}</span><span>{dateFilterLabels[dateFilter]}</span></div>
      <DataTablePagination
        totalStudents={total}
        lastPage={Math.max(1, Math.ceil(total / pageLimit))}
        pages={Math.max(1, Math.ceil(total / pageLimit))}
        fetchStudentData={onPageChange}
      />
    </CardContent>
  </Card>
}
