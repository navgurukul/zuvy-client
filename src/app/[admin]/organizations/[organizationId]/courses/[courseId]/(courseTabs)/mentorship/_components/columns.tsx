'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { Star, Video } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { OrganizationMentorSession } from '@/app/[admin]/hooks/useOrganizationMentorSessions'

export type MentorshipBookingStatus = 'Completed' | 'Missed' | 'Cancelled' | 'Upcoming' | 'In progress'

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

const statusStyle: Record<MentorshipBookingStatus, string> = {
  Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Missed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Cancelled: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Upcoming: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  'In progress': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
}

function Rating({ label, value }: { label: string; value: number | null }) {
  return <div>{label} {value === null ? '—' : <><Star className="ml-0.5 inline h-2.5 w-2.5 fill-amber-400 text-amber-400" /> {value}</>}</div>
}

export function createMentorshipColumns(onView: (booking: MentorshipBooking) => void, onCancel: (booking: MentorshipBooking) => void): ColumnDef<MentorshipBooking>[] {
  return [
    {
      accessorKey: 'date',
      header: 'Date and time',
      cell: ({ row }) => <div className="whitespace-nowrap font-semibold">{row.original.date}<div className="mt-0.5 text-[10px] font-normal text-slate-500 dark:text-muted-foreground">{row.original.time}</div></div>,
    },
    { accessorKey: 'mentor', header: 'Mentor', cell: ({ row }) => <span className="whitespace-nowrap font-medium">{row.original.mentor}</span> },
    {
      accessorKey: 'student',
      header: 'Student',
      cell: ({ row }) => <div><div className="whitespace-nowrap font-medium">{row.original.student}</div><div className="mt-0.5 max-w-[150px] truncate text-[10px] text-slate-500 dark:text-muted-foreground">{row.original.studentEmail}</div></div>,
    },
    {
      accessorKey: 'credits',
      header: 'Credits left',
      cell: ({ row }) => {
        const { credits, creditsAssigned } = row.original
        const tone = credits === 0 ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300' : credits === 1 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-300'
        return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold ${tone}`}><span>●</span>{credits} of {creditsAssigned} left</span>
      },
    },
    { accessorKey: 'batch', header: 'Batch', cell: ({ row }) => <span className="whitespace-nowrap">{row.original.batch}</span> },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${statusStyle[row.original.status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{row.original.status}</span>,
    },
    {
      accessorKey: 'attendance',
      header: 'Attendance',
      cell: ({ row }) => {
        const attendance = row.original.attendance
        const tone = attendance === 'Both joined' || attendance === 'In progress' ? 'bg-green-50 text-green-800 dark:bg-green-950/60 dark:text-green-300' : attendance.toLowerCase().includes('no-show') || attendance.includes('not joined') ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300' : attendance.includes('late') ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : attendance === 'Scheduled' ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
        return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold ${tone}`}><span>●</span>{attendance}</span>
      },
    },
    {
      id: 'ratings',
      header: 'Ratings',
      cell: ({ row }) => <div className="whitespace-nowrap text-[10px] text-slate-600 dark:text-muted-foreground"><Rating label="Student → Mentor" value={row.original.studentRating} /><Rating label="Mentor → Student" value={row.original.mentorRating} /></div>,
    },
    {
      id: 'recording',
      header: 'Recording',
      cell: ({ row }) => {
        const { recordingUrl, recordingStatus } = row.original
        const state = (recordingStatus || '').toUpperCase()
        return recordingUrl ? <button type="button" onClick={() => onView(row.original)} className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-green-800 underline dark:text-green-300"><Video className="h-3.5 w-3.5" />Watch</button> : state.includes('PROCESS') || state === 'PENDING' ? <span className="whitespace-nowrap text-slate-600 dark:text-muted-foreground">Processing</span> : <span className="whitespace-nowrap text-slate-600 dark:text-muted-foreground">Not held</span>
      },
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const canCancel = String(row.original.status).toLowerCase() === 'upcoming'
        return <div className="flex items-center gap-1.5"><Button type="button" variant="outline" size="sm" onClick={() => onView(row.original)} className="h-7 border-[#e7e1da] bg-white px-3 text-[10px] dark:border-border dark:bg-card">View</Button>{canCancel && <Button type="button" variant="outline" size="sm" onClick={() => onCancel(row.original)} className="h-7 border-[#e7e1da] bg-white px-2 text-[10px] text-red-600 dark:border-red-900 dark:bg-card dark:text-red-400 dark:hover:bg-red-950/50">Cancel</Button>}</div>
      },
    },
  ]
}
