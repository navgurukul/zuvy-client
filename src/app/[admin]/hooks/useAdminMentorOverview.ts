'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/utils/axios.config'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OverviewCourse {
  id: number
  name: string
}

export interface OverviewStats {
  sessionsToday: number
  liveNow: number
  needAttentionNow: number
  completedToday: number
  noShowsToday: number
}

export interface AdminMentorOverview {
  date: string
  courses: OverviewCourse[]
  stats: OverviewStats
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAdminMentorOverview(
  orgId?: string | number,
  date?: string,          // YYYY-MM-DD in IST; defaults to today on the server
  bootcampId?: number,
  /** false = don't fetch (e.g. the per-course overview while no course is picked) */
  enabled = true,
) {
  const [overview, setOverview] = useState<AdminMentorOverview | null>(null)
  const [loading, setLoading] = useState(Boolean(orgId) && enabled)
  const [error, setError] = useState<string | null>(null)
  // Only the latest request's response is applied (date or course changed meanwhile)
  const latestRequestRef = useRef(0)

  const fetchOverview = useCallback(async () => {
    const request = ++latestRequestRef.current
    if (!orgId || !enabled) {
      setOverview(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const params: Record<string, unknown> = { orgId }
      if (date)       params.date       = date
      if (bootcampId) params.bootcampId = bootcampId

      const res = await api.get<AdminMentorOverview>('/admin/mentor-sessions/overview', { params })
      if (request !== latestRequestRef.current) return
      setOverview(res.data)
    } catch (err: any) {
      if (request !== latestRequestRef.current) return
      const msg = err?.response?.data?.message
      setError(Array.isArray(msg) ? msg.join(', ') : (msg || 'Failed to load mentorship overview.'))
      setOverview(null)
    } finally {
      if (request === latestRequestRef.current) setLoading(false)
    }
  }, [orgId, date, bootcampId, enabled])

  useEffect(() => { void fetchOverview() }, [fetchOverview])

  return { overview, loading, error, refetch: fetchOverview }
}
