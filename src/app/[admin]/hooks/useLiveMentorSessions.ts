'use client'

import { useEffect, useState } from 'react'
import { api } from '@/utils/axios.config'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LiveSessionParticipant {
  id: string
  name: string
  email: string
  joinedAt: string | null
}

export interface LiveMentorSession {
  bookingId: number
  bootcampId: number
  bootcampName: string
  topic: string | null
  slotStart: string
  slotEnd: string
  phase: string
  lifecycleState: string
  /** Participant join link */
  meetingLink: string | null
  /** Host/admin join link (Zoom ZAK token) */
  hostMeetingLink: string | null
  mentor: LiveSessionParticipant
  student: LiveSessionParticipant
  needsAttention: boolean
  notJoined: string[]
}

interface LiveSessionsResponse {
  serverTime: string
  total: number
  needsAttentionCount: number
  sessions: LiveMentorSession[]
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useLiveMentorSessions(
  orgId?: string | number,
  bootcampId?: string | number,
) {
  const [sessions, setSessions]                     = useState<LiveMentorSession[]>([])
  const [attentionSessions, setAttentionSessions]   = useState<LiveMentorSession[]>([])
  const [total, setTotal]                           = useState(0)
  const [needsAttentionCount, setNeedsAttentionCount] = useState(0)
  const [serverTime, setServerTime]                 = useState<string | null>(null)
  const [loading, setLoading]                       = useState(false)
  const [stale, setStale]                           = useState(false)
  const [tick, setTick]                             = useState(0)

  const orgNum  = orgId      ? Number(orgId)      : undefined
  const bootNum = bootcampId ? Number(bootcampId) : undefined

  useEffect(() => {
    if (!orgNum) return

    let cancelled = false
    setLoading(true)

    const params: Record<string, number> = { orgId: orgNum }
    if (bootNum) params.bootcampId = bootNum
    // NOTE: do NOT send summary=true — we need the full sessions array

    api.get<LiveSessionsResponse>('/admin/mentor-sessions/live', { params })
      .then((res) => {
        if (cancelled) return
        const all = Array.isArray(res.data.sessions) ? res.data.sessions : []
        setSessions(all)
        // Attention cards: only sessions where needsAttention === true
        setAttentionSessions(all.filter((s) => s.needsAttention))
        setTotal(res.data.total ?? 0)
        setNeedsAttentionCount(res.data.needsAttentionCount ?? 0)
        setServerTime(res.data.serverTime ?? null)
        setStale(false)
      })
      .catch(() => {
        if (cancelled) return
        setStale(true)  // keep existing data, show stale warning
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [orgNum, bootNum, tick])

  const refetch = () => setTick((t) => t + 1)

  return {
    sessions,            // all live sessions
    attentionSessions,   // pre-filtered: needsAttention === true only
    total,
    needsAttentionCount,
    serverTime,
    loading,
    stale,
    refetch,
  }
}
