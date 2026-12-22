'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/utils/axios.config'

export interface OrganizationMentorSession {
  bookingId: number
  courseName: string
  batchName: string | null
  mentor: { id: number; name: string; email: string }
  student: { id: number; name: string; email: string }
  slotStart: string
  /** upcoming | action_needed | completed | missed | cancelled (the server's tab status) */
  sessionStatus?: string | null
  slotEnd: string
  status: string
  lifecycleState: string
  creditsAssigned: number
  creditsUsed: number
  creditsLeft: number
  attendanceStatus: string
  mentorRating?: number | null
  studentRating?: number | null
  mentorFeedback?: MentorSessionFeedback
  studentFeedback?: MentorSessionFeedback
  studentAttendance?: { status?: string; joinedAt?: string | null; leftAt?: string | null; lateByMinutes?: number | null }
  mentorAttendance?: { status?: string; joinedAt?: string | null; leftAt?: string | null; lateByMinutes?: number | null }
  recordingUrl?: string | null
  recordingStatus?: string | null
  bookedAt?: string | null
  cancelledAt?: string | null
  completedAt?: string | null
  cancelledBy?: string | null
  cancellationReason?: string | null
  /** Who asked for an Ops cancellation: student | mentor | ops */
  cancellationAskedBy?: string | null
  /** Ops cancellation reason category, e.g. "Emergency" */
  cancellationCategory?: string | null
  /** The mentor's feedback, split by the server */
  mentorNotes?: string | null
  areasToImprove?: string | null
  joinedAt?: string | null
  leftAt?: string | null
  nextEligibleDate?: string | null
  rescheduleStatus?: string | null
  /** Set only while a student's reschedule request waits for an answer (Action needed) */
  reschedule?: { requestedAt: string | null; reason: string | null; proposedStart: string | null; proposedEnd: string | null } | null
}

/**
 * Filters shared by GET /course-admin/mentor-sessions, /metrics and /export
 * (AdminMentorSessionsFilterDto). Non-admin roles must always pass bootcampId.
 */
export interface MentorSessionFilters {
  bootcampId?: string | number
  batchId?: string | number
  mentorId?: string | number
  hasRecording?: boolean
  /** SCHEDULED | IN_PROGRESS | COMPLETED | MISSED | CANCELLED | RESCHEDULE_PENDING */
  lifecycleState?: string
  /** Slot start lower bound, ISO 8601 */
  from?: string
  /** Slot start upper bound, ISO 8601 */
  to?: string
  /** Student or mentor name/email */
  search?: string
}

/**
 * Status tab -> lifecycleState accepted by /course-admin/mentor-sessions, /metrics and /export
 * (server: MENTOR_SESSION_LIFECYCLE_STATES). "All" has no entry, so no filter is sent.
 */
export const LIFECYCLE_STATE_BY_STATUS: Record<string, string> = {
  Upcoming: 'SCHEDULED',
  'Action needed': 'RESCHEDULE_PENDING',
  Completed: 'COMPLETED',
  Missed: 'MISSED',
  Cancelled: 'CANCELLED',
}

/** Query params for the course-admin mentor-session endpoints; unset filters are left out */
export const buildMentorSessionParams = (orgId: string | number, filters: MentorSessionFilters) => ({
  orgId,
  ...(filters.bootcampId ? { bootcampId: filters.bootcampId } : {}),
  ...(filters.batchId ? { batchId: filters.batchId } : {}),
  ...(filters.mentorId ? { mentorId: filters.mentorId } : {}),
  ...(filters.hasRecording ? { hasRecording: true } : {}),
  ...(filters.lifecycleState ? { lifecycleState: filters.lifecycleState } : {}),
  ...(filters.from ? { from: filters.from } : {}),
  ...(filters.to ? { to: filters.to } : {}),
  ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
})

export type MentorSessionFeedback = {
  notes?: string | null
  areasOfImprovement?: string | null
} | string | null

type MentorSessionsResponse = {
  status?: string
  data?: OrganizationMentorSession[]
  total?: number
  totalCount?: number
  totalPages?: number
}

export function useOrganizationMentorSessions(
  orgId?: string | number,
  limit = 10,
  offset = 0,
  filters: MentorSessionFilters = {},
) {
  const [sessions, setSessions] = useState<OrganizationMentorSession[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(Boolean(orgId))
  const [error, setError] = useState<string | null>(null)

  const { bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search } = filters
  // Filters can change while a request is in flight: only the latest request's
  // response is applied, so an older, slower one can't overwrite the table
  const latestRequestRef = useRef(0)

  const fetchSessions = useCallback(async () => {
    const request = ++latestRequestRef.current
    if (!orgId) {
      setSessions([])
      setTotal(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const response = await api.get<MentorSessionsResponse>('/course-admin/mentor-sessions', {
        params: {
          ...buildMentorSessionParams(orgId, { bootcampId, batchId, mentorId, hasRecording, lifecycleState, from, to, search }),
          limit,
          offset,
        },
      })
      if (request !== latestRequestRef.current) return
      const rows = Array.isArray(response.data?.data) ? response.data.data : []
      setSessions(rows)
      setTotal(response.data.total ?? response.data.totalCount ?? null)
    } catch (requestError) {
      if (request !== latestRequestRef.current) return
      const message = (requestError as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(message || 'Unable to load mentorship sessions.')
      setSessions([])
      setTotal(null)
    } finally {
      if (request === latestRequestRef.current) setLoading(false)
    }
  }, [orgId, limit, offset, bootcampId, batchId, hasRecording, mentorId, lifecycleState, from, to, search])

  useEffect(() => { void fetchSessions() }, [fetchSessions])

  return { sessions, total, loading, error, refetchSessions: fetchSessions }
}
