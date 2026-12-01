'use client'

import { useCallback, useState } from 'react'
import { api } from '@/utils/axios.config'
import { getMentorSessionAttendanceLabel } from '@/utils/mentorSessionAttendance'
import {
  buildMentorSessionParams,
  type MentorSessionFilters,
  type OrganizationMentorSession,
} from '@/app/[admin]/hooks/useOrganizationMentorSessions'

type ExportResponse = {
  data?: OrganizationMentorSession[]
}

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

const getStatus = (session: OrganizationMentorSession) => {
  const state = `${session.lifecycleState} ${session.status}`.toUpperCase()
  if (state.includes('COMPLET')) return 'Completed'
  if (state.includes('MISSED') || state.includes('NO_SHOW')) return 'Missed'
  if (state.includes('CANCEL')) return 'Cancelled'
  if (state.includes('PROGRESS') || state.includes('LIVE')) return 'In progress'
  return 'Upcoming'
}

// Same labels as the bookings table
const getJoinStatus = (session: OrganizationMentorSession) => getMentorSessionAttendanceLabel(session)

const createCsv = (sessions: OrganizationMentorSession[]) => {
  const headers = ['Booking ID', 'Course', 'Batch', 'Mentor name', 'Mentor email', 'Student name', 'Student email', 'Credits used', 'Credits left', 'Session date', 'Start', 'End', 'Status', 'Join status', 'Mentor joined at', 'Student joined at', 'Mentor rating', 'Student rating', 'Recording URL']
  const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`
  const rows = sessions.map((session) => [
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
  ])
  const csv = [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n')
  return new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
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

  /** Resolves true when the file was saved, so callers can close their dialog only on success */
  const downloadCsv = useCallback(async (): Promise<boolean> => {
    if (!orgId || !bootcampId) {
      setError('Organization and course are required to export bookings.')
      return false
    }

    setDownloading(true)
    setError(null)
    try {
      const response = await api.get<Blob>('/course-admin/mentor-sessions/export', {
        params: buildMentorSessionParams(orgId, { bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search }),
        responseType: 'blob',
      })
      let file = response.data
      const contentType = String(response.headers['content-type'] || file.type || '').toLowerCase()
      if (contentType.includes('json')) {
        const payload = JSON.parse(await file.text()) as ExportResponse | OrganizationMentorSession[]
        const sessions = Array.isArray(payload) ? payload : payload.data
        if (!Array.isArray(sessions)) throw new Error('The export response did not include session rows.')
        file = createCsv(sessions)
      }

      const disposition = String(response.headers['content-disposition'] || '')
      const filename = disposition.match(/filename\*?=(?:UTF-8''|\")?([^;\"]+)/i)?.[1]
        || `mentorship-bookings-${bootcampId}.csv`
      saveFile(file, decodeURIComponent(filename.replace(/\"/g, '').trim()))
      return true
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message
        || (requestError as { message?: string })?.message
      setError(message || 'Unable to download the bookings CSV.')
      return false
    } finally {
      setDownloading(false)
    }
  }, [orgId, bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search])

  return { downloadCsv, downloading, error }
}
