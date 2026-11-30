'use client'

import { useCallback, useEffect, useState } from 'react'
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
) {
  const [overview, setOverview] = useState<AdminMentorOverview | null>(null)
  const [loading, setLoading] = useState(Boolean(orgId))
  const [error, setError] = useState<string | null>(null)

  const fetchOverview = useCallback(async () => {
    if (!orgId) {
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
      setOverview(res.data)
    } catch (err: any) {
      const msg = err?.response?.data?.message
      setError(Array.isArray(msg) ? msg.join(', ') : (msg || 'Failed to load mentorship overview.'))
      setOverview(null)
    } finally {
      setLoading(false)
    }
  }, [orgId, date, bootcampId])

  useEffect(() => { void fetchOverview() }, [fetchOverview])

  return { overview, loading, error, refetch: fetchOverview }
}
