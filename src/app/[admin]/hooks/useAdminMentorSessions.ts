'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/utils/axios.config'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SessionMentor {
  id: string
  name: string
  email: string
}

export interface SessionStudent {
  id: string
  name: string
  email: string
}

export interface SessionCredits {
  left: number
  total: number
}

export interface SessionRatings {
  studentToMentor: number | null
  mentorToStudent: number | null
}

export interface SessionRecording {
  status: 'available' | 'processing' | 'none' | string
  url: string | null
}

export interface AdminMentorSession {
  bookingId: number
  slotStart: string
  slotEnd: string
  bootcampId: number
  courseName: string
  batchName: string | null
  mentor: SessionMentor
  student: SessionStudent
  cancelledBy: string | null
  cancellationAskedBy: string | null
  cancellationCategory: string | null
  cancellationReason: string | null
  credits: SessionCredits
  ratings: SessionRatings
  recording: SessionRecording
  status: string          // 'upcoming' | 'completed' | 'cancelled' | 'missed'
  attendance: string | null
  canCancel: boolean
}

export interface SessionCounts {
  all: number
  upcoming: number
  completed: number
  no_show: number
  cancelled: number
}

export interface AdminMentorSessionsResponse {
  serverTime: string
  from: string
  to: string
  counts: SessionCounts
  total: number
  limit: number
  offset: number
  sessions: AdminMentorSession[]
}

// ─── Params ───────────────────────────────────────────────────────────────────

export interface UseAdminMentorSessionsParams {
  orgId?: string | number
  bootcampId?: number
  date?: string        // YYYY-MM-DD in IST
  from?: string        // YYYY-MM-DD in IST  (overrides date when both present)
  to?: string          // YYYY-MM-DD in IST
  /** Date preset; 'all' = every session, no date bound (only when date/from/to are not sent) */
  range?: 'today' | 'week' | 'month' | 'all'
  status?: string      // 'upcoming' | 'completed' | 'no_show' | 'cancelled'
  search?: string
  mentorId?: number
  batchId?: number
  hasRecording?: boolean
  limit?: number
  offset?: number
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAdminMentorSessions(params: UseAdminMentorSessionsParams) {
  const {
    orgId,
    bootcampId,
    date,
    from,
    to,
    range,
    status,
    search,
    mentorId,
    batchId,
    hasRecording,
    limit = 50,
    offset = 0,
  } = params

  const [sessions, setSessions]   = useState<AdminMentorSession[]>([])
  const [counts, setCounts]       = useState<SessionCounts>({ all: 0, upcoming: 0, completed: 0, no_show: 0, cancelled: 0 })
  const [total, setTotal]         = useState(0)
  const [loading, setLoading]     = useState(Boolean(orgId))
  const [error, setError]         = useState<string | null>(null)
  // Only the latest request may update state (switching period or course quickly
  // must not let an older, slower response win)
  const latestRequestRef = useRef(0)

  const fetchSessions = useCallback(async () => {
    const requestId = ++latestRequestRef.current
    if (!orgId) {
      setSessions([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const q: Record<string, unknown> = { orgId, limit, offset }
      if (bootcampId)   q.bootcampId   = bootcampId
      if (date)         q.date         = date
      if (from)         q.from         = from
      if (to)           q.to           = to
      if (range)        q.range        = range
      if (status)       q.status       = status
      if (search)       q.search       = search
      if (mentorId)     q.mentorId     = mentorId
      if (batchId)      q.batchId      = batchId
      if (hasRecording) q.hasRecording = true

      const res = await api.get<AdminMentorSessionsResponse>('/admin/mentor-sessions/today', { params: q })
      const data = res.data
      if (requestId !== latestRequestRef.current) return

      setSessions(Array.isArray(data.sessions) ? data.sessions : [])
      setCounts(data.counts ?? { all: 0, upcoming: 0, completed: 0, no_show: 0, cancelled: 0 })
      setTotal(data.total ?? 0)
    } catch (err: any) {
      if (requestId !== latestRequestRef.current) return
      const msg = err?.response?.data?.message
      setError(Array.isArray(msg) ? msg.join(', ') : (msg || 'Failed to load sessions.'))
      // Clear everything, or the cards and "Showing x of y" keep the previous request's numbers
      setSessions([])
      setCounts({ all: 0, upcoming: 0, completed: 0, no_show: 0, cancelled: 0 })
      setTotal(0)
    } finally {
      if (requestId === latestRequestRef.current) setLoading(false)
    }
  }, [orgId, bootcampId, date, from, to, range, status, search, mentorId, batchId, hasRecording, limit, offset])

  useEffect(() => { void fetchSessions() }, [fetchSessions])

  return { sessions, counts, total, loading, error, refetch: fetchSessions }
}
