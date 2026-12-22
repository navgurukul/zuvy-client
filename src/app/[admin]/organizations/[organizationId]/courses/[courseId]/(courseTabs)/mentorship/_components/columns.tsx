'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { Star, Video } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { OrganizationMentorSession } from '@/app/[admin]/hooks/useOrganizationMentorSessions'
import { getMentorSessionAttendanceLabel } from '@/utils/mentorSessionAttendance'

export type MentorshipBookingStatus = 'Completed' | 'Missed' | 'Cancelled' | 'Upcoming' | 'In progress' | 'Action needed'

export type MentorshipBooking = {
  id: number
  mentorId: string
  date: string
  time: string
  mentor: string
  mentorEmail: string
  student: string
  studentEmail: string
  credits: number
  creditsAssigned: number
  batch: string
  status: MentorshipBookingStatus
  attendance: string
  mentorRating: number | null
  studentRating: number | null
  recording: boolean
  recordingUrl?: string | null
  recordingStatus?: string | null
  slotStart: string
  slotEnd: string
  session: OrganizationMentorSession
}

/** A session from the API as a table row / details panel booking (course tab and org Mentorship page) */
export function toMentorshipBooking(session: OrganizationMentorSession): MentorshipBooking {
  const slotStart = new Date(session.slotStart)
  const slotEnd = new Date(session.slotEnd)
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(slotStart)
  const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
  const state = `${session.lifecycleState} ${session.status}`.toUpperCase()
  // A pending reschedule request (server sessionStatus) waits for an answer
  const status: MentorshipBooking['status'] = session.sessionStatus === 'action_needed' ? 'Action needed' : state.includes('COMPLET') ? 'Completed' : state.includes('MISSED') || state.includes('NO_SHOW') ? 'Missed' : state.includes('CANCEL') ? 'Cancelled' : state.includes('PROGRESS') || state.includes('LIVE') ? 'In progress' : 'Upcoming'
  const attendance = getMentorSessionAttendanceLabel(session)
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

const statusStyle: Record<MentorshipBookingStatus, string> = {
  Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Missed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Cancelled: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Upcoming: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  'In progress': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  'Action needed': 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
}

/*
 * Sizes follow the design (Course Mentorship tab): cells 14px, secondary lines and
 * ratings 13px, chips and badges 12px. Every text element sets its size explicitly,
 * because globals.css gives p/span/div/button 16px and would override inheritance.
 */
const MUTED = 'text-[#506259] dark:text-muted-foreground'

/** Status / credit / attendance dot (a sized element, not the "●" glyph, so its size is fixed) */
function Dot() {
  return <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-current" />
}

function Rating({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex items-center gap-1 whitespace-nowrap text-[13px] leading-5">
      <span className={`text-[13px] ${MUTED}`}>{label}</span>
      {value === null
        ? <span className={`text-[13px] ${MUTED}`}>—</span>
        : <span className="inline-flex items-center gap-0.5 text-[13px] text-foreground"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{value}</span>}
    </div>
  )
}

const chipClass = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-[3px] text-xs font-semibold'
const actionButtonClass = 'h-8 border-[#ebe6e0] bg-white px-2.5 text-[13px] font-medium dark:border-border dark:bg-card'

/** onCancel left out = view-only (Ops): no Cancel button */
export function createMentorshipColumns(onView: (booking: MentorshipBooking) => void, onCancel?: (booking: MentorshipBooking) => void): ColumnDef<MentorshipBooking>[] {
  return [
    {
      accessorKey: 'date',
      header: 'Date and time',
      cell: ({ row }) => (
        <div className="whitespace-nowrap text-sm font-medium text-foreground">
          {row.original.date}
          <div className={`text-[13px] font-normal ${MUTED}`}>{row.original.time}</div>
        </div>
      ),
    },
    { accessorKey: 'mentor', header: 'Mentor', cell: ({ row }) => <span className="whitespace-nowrap text-sm text-foreground">{row.original.mentor}</span> },
    {
      accessorKey: 'student',
      header: 'Student',
      cell: ({ row }) => (
        <div className="min-w-0">
          <div className="whitespace-nowrap text-sm font-medium text-foreground">{row.original.student}</div>
          <div className={`max-w-[200px] truncate text-[13px] ${MUTED}`} title={row.original.studentEmail}>{row.original.studentEmail}</div>
        </div>
      ),
    },
    {
      accessorKey: 'credits',
      header: 'Credits left',
      cell: ({ row }) => {
        const { credits, creditsAssigned } = row.original
        const tone = credits === 0 ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300' : credits === 1 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-300'
        return <span className={`${chipClass} ${tone}`}><Dot />{credits} of {creditsAssigned} left</span>
      },
    },
    { accessorKey: 'batch', header: 'Batch', cell: ({ row }) => <span className="whitespace-nowrap text-sm text-foreground">{row.original.batch}</span> },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[row.original.status]}`}><Dot />{row.original.status}</span>,
    },
    {
      accessorKey: 'attendance',
      header: 'Attendance',
      cell: ({ row }) => {
        const attendance = row.original.attendance
        const tone = attendance === 'Both joined' || attendance === 'In progress' ? 'bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-300' : attendance.toLowerCase().includes('no-show') || attendance.includes('not joined') ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300' : attendance.includes('late') ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : attendance === 'Scheduled' ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
        return <span className={`${chipClass} ${tone}`}><Dot />{attendance}</span>
      },
    },
    {
      id: 'ratings',
      header: 'Ratings',
      cell: ({ row }) => <div className="space-y-0.5"><Rating label="Student → Mentor" value={row.original.studentRating} /><Rating label="Mentor → Student" value={row.original.mentorRating} /></div>,
    },
    {
      id: 'recording',
      header: 'Recording',
      cell: ({ row }) => {
        const { recordingUrl, recordingStatus } = row.original
        const state = (recordingStatus || '').toUpperCase()
        return recordingUrl
          ? <button type="button" onClick={() => onView(row.original)} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-[#2b5e2b] underline-offset-2 hover:underline dark:text-green-300"><Video className="h-4 w-4" />Watch</button>
          : <span className={`whitespace-nowrap text-[13px] ${MUTED}`}>{state.includes('PROCESS') || state === 'PENDING' ? 'Processing' : 'Not held'}</span>
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const canCancel = Boolean(onCancel) && String(row.original.status).toLowerCase() === 'upcoming'
        return (
          <div className="flex items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => onView(row.original)} className={actionButtonClass}>View</Button>
            {canCancel && <Button type="button" variant="outline" size="sm" onClick={() => onCancel?.(row.original)} className={`${actionButtonClass} border-red-300 text-[#b12020] hover:text-[#b12020] dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/50`}>Cancel</Button>}
          </div>
        )
      },
    },
  ]
}
