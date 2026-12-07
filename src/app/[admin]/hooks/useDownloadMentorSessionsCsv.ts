'use client'

import { useCallback, useState } from 'react'
import { api } from '@/utils/axios.config'
import { fileNameFromDisposition } from '@/app/[admin]/hooks/useAdminMentorExport'
import { getMentorSessionAttendanceLabel } from '@/utils/mentorSessionAttendance'
import {
  buildMentorSessionParams,
  type MentorSessionFilters,
  type OrganizationMentorSession,
} from '@/app/[admin]/hooks/useOrganizationMentorSessions'

// Local time, like the bookings table (not UTC), so a 9:00 AM session exports as 09:00
const pad = (value: number) => String(value).padStart(2, '0')
const toLocalDate = (value?: string | null) => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const csvDate = (value?: string | null, withTime = false) => {
  const date = toLocalDate(value)
  if (!date) return ''
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return withTime ? `${day} ${csvTime(value)}` : day
}

const csvTime = (value?: string | null) => {
  const date = toLocalDate(value)
  return date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : ''
}

// The server's labels for its tab status, so the preview reads like the server-written file
const SESSION_STATUS_LABEL: Record<string, string> = {
  upcoming: 'Upcoming', action_needed: 'Action needed', completed: 'Completed', missed: 'Missed', cancelled: 'Cancelled',
}

const getStatus = (session: OrganizationMentorSession) => {
  if (session.sessionStatus && SESSION_STATUS_LABEL[session.sessionStatus]) return SESSION_STATUS_LABEL[session.sessionStatus]
  const state = `${session.lifecycleState} ${session.status}`.toUpperCase()
  if (state.includes('COMPLET')) return 'Completed'
  if (state.includes('MISSED') || state.includes('NO_SHOW')) return 'Missed'
  if (state.includes('CANCEL')) return 'Cancelled'
  if (state.includes('PROGRESS') || state.includes('LIVE')) return 'In progress'
  return 'Upcoming'
}

// Same labels as the bookings table
const getJoinStatus = (session: OrganizationMentorSession) => getMentorSessionAttendanceLabel(session)

/** "admin" is how the server records an Ops cancellation */
const WHO_LABEL: Record<string, string> = { admin: 'Ops', ops: 'Ops', mentor: 'Mentor', student: 'Student' }
const who = (value?: string | null) => (value ? WHO_LABEL[value.toLowerCase()] ?? value : '')

const feedbackText = (feedback: OrganizationMentorSession['studentFeedback']) =>
  typeof feedback === 'string' ? feedback : feedback?.notes ?? ''

/**
 * Columns of the bookings CSV, in file order. The first 19 are the ones the Download
 * CSV page previews ("How the file opens in Google Sheets"); the rest follow to the right.
 */
export const MENTOR_SESSION_CSV_HEADERS = [
  'Booking ID', 'Course', 'Batch', 'Mentor name', 'Mentor email', 'Student name', 'Student email',
  'Credits used', 'Credits left', 'Session date', 'Start', 'End', 'Status', 'Join status',
  'Mentor joined at', 'Student joined at', 'Mentor rating', 'Student rating', 'Recording URL',
  'Booked at', 'Cancelled by', 'Cancel requested by', 'Cancel reason', 'Cancellation note',
  'Recording status', 'Mentor notes', 'Areas to improve', 'Student feedback',
] as const
/** How many leading columns the preview shows */
export const MENTOR_SESSION_CSV_PREVIEW_COLUMNS = 19

/**
 * One preview row, as plain text: dates YYYY-MM-DD and times HH:mm (24-hour), so it
 * reads like the file. The file itself is written by the server (in IST).
 */
export function toMentorSessionCsvRow(session: OrganizationMentorSession): string[] {
  const cells = [
    session.bookingId,
    session.courseName,
    session.batchName,
    session.mentor?.name,
    session.mentor?.email,
    session.student?.name,
    session.student?.email,
    session.creditsUsed,
    session.creditsLeft,
    csvDate(session.slotStart),
    csvTime(session.slotStart),
    csvTime(session.slotEnd),
    getStatus(session),
    getJoinStatus(session),
    csvDate(session.mentorAttendance?.joinedAt, true),
    csvDate(session.studentAttendance?.joinedAt, true),
    session.mentorRating,
    session.studentRating,
    session.recordingUrl,
    csvDate(session.bookedAt, true),
    who(session.cancelledBy),
    who(session.cancellationAskedBy),
    session.cancellationCategory,
    session.cancellationReason,
    session.recordingStatus,
    session.mentorNotes ?? (typeof session.mentorFeedback === 'object' ? session.mentorFeedback?.notes : null),
    session.areasToImprove ?? (typeof session.mentorFeedback === 'object' ? session.mentorFeedback?.areasOfImprovement : null),
    feedbackText(session.studentFeedback),
  ]
  return cells.map((value) => (value === null || value === undefined ? '' : String(value)))
}

const saveFile = (file: Blob, filename: string) => {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

/** Exports the bookings matching the page's current filters (everything except paging) */
export function useDownloadMentorSessionsCsv(
  orgId?: string | number,
  filters: MentorSessionFilters = {},
) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search } = filters

  /**
   * Resolves true when the file was saved, so callers can close their dialog only on
   * success. `filename` (without .csv) is the name the page showed the user; it wins
   * over the server's name.
   */
  const downloadCsv = useCallback(async (options: { filename?: string } = {}): Promise<boolean> => {
    if (!orgId || !bootcampId) {
      setError('Organization and course are required to export bookings.')
      return false
    }

    setDownloading(true)
    setError(null)
    try {
      // The server writes the CSV (format=csv): the browser never loads every
      // session, and the file has the same 28 columns (IST) as the org export
      const response = await api.get<Blob>('/course-admin/mentor-sessions/export', {
        params: { ...buildMentorSessionParams(orgId, { bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search }), format: 'csv' },
        responseType: 'blob',
      })
      // The name the page showed the user wins; else the server's
      const filename = (options.filename ? `${options.filename}.csv` : null)
        || fileNameFromDisposition(response.headers['content-disposition'])
        || `mentorship-bookings-${bootcampId}.csv`
      saveFile(response.data, filename)
      return true
    } catch (requestError) {
      // A blob request gets its error body as a Blob too: read the server's message
      const body = (requestError as { response?: { data?: unknown } })?.response?.data
      let message: string | undefined
      if (body instanceof Blob) {
        try { message = JSON.parse(await body.text())?.message } catch { /* not JSON */ }
      }
      message = message || (requestError as { message?: string })?.message
      setError(message || 'Unable to download the bookings CSV.')
      return false
    } finally {
      setDownloading(false)
    }
  }, [orgId, bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search])

  return { downloadCsv, downloading, error }
}
