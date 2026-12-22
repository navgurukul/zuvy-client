'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/utils/axios.config'

export interface OrganizationMentorSessionMetrics {
  viewMentorship?: boolean
  totalSessions: number
  completedSessions: number
  cancelledSessions: number
  scheduledSessions: number
  noShowSessions: number
  /** Reschedule requests waiting for an answer */
  actionNeededSessions?: number
  studentNoShows: number
  mentorNoShows: number
  averageMentorRating: number | null
  averageStudentRating: number | null
}

type MetricsResponse = {
  status?: string
  data?: OrganizationMentorSessionMetrics
  viewMentorship?: boolean
}

export function useOrganizationMentorSessionMetrics(
  orgId?: string | number,
  bootcampId?: string | number,
  enabled = true,
  /** Slot start lower bound (ISO 8601), so the counts match the selected date range */
  from?: string,
) {
  const [metrics, setMetrics] = useState<OrganizationMentorSessionMetrics | null>(null)
  const [loading, setLoading] = useState(Boolean(enabled && orgId && bootcampId))
  const [error, setError] = useState<string | null>(null)
  // Only the latest request's response is applied (the date range changed meanwhile)
  const latestRequestRef = useRef(0)

  const fetchMetrics = useCallback(async () => {
    const request = ++latestRequestRef.current
    if (!enabled || !orgId || !bootcampId) {
      setMetrics(null)
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const response = await api.get<MetricsResponse>('/course-admin/mentor-sessions/metrics', {
        params: { orgId, bootcampId, ...(from ? { from } : {}) },
      })
      if (request !== latestRequestRef.current) return
      const data = response.data?.data
      setMetrics(data
        ? { ...data, viewMentorship: data.viewMentorship ?? response.data?.viewMentorship }
        : response.data?.viewMentorship === undefined
          ? null
          : {
              viewMentorship: response.data.viewMentorship,
              totalSessions: 0,
              completedSessions: 0,
              cancelledSessions: 0,
              scheduledSessions: 0,
              noShowSessions: 0,
              studentNoShows: 0,
              mentorNoShows: 0,
              averageMentorRating: null,
              averageStudentRating: null,
            })
    } catch (requestError) {
      if (request !== latestRequestRef.current) return
      const message = (requestError as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(message || 'Unable to load mentorship metrics.')
      setMetrics(null)
    } finally {
      if (request === latestRequestRef.current) setLoading(false)
    }
  }, [orgId, bootcampId, enabled, from])

  useEffect(() => { void fetchMetrics() }, [fetchMetrics])

  return { metrics, loading, error, refetchMetrics: fetchMetrics }
}
