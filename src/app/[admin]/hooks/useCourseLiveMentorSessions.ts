'use client'

import { useCallback, useEffect, useState } from 'react'
import { api } from '@/utils/axios.config'
import type { LiveMentorSession, LiveSessionParticipant } from '@/app/[admin]/hooks/useLiveMentorSessions'

/** Same shape as the org-level live sessions (the course route filters by bootcampId) */
export type CourseLiveSessionParticipant = LiveSessionParticipant
export type CourseLiveMentorSession = LiveMentorSession

type CourseLiveSessionsResponse = {
    serverTime: string
    total: number
    needsAttentionCount: number
    sessions: CourseLiveMentorSession[]
}

export function useCourseLiveMentorSessions(
    orgId?: string | number,
    courseId?: string | number,
    mentorId?: string | number,
) {
    const [sessions, setSessions] = useState<CourseLiveMentorSession[]>([])
    const [total, setTotal] = useState(0)
    const [needsAttentionCount, setNeedsAttentionCount] = useState(0)
    const [loading, setLoading] = useState(false)
    const [stale, setStale] = useState(false)
    const [refreshKey, setRefreshKey] = useState(0)

    const refetch = useCallback(() => {
        setRefreshKey((key) => key + 1)
    }, [])

    useEffect(() => {
        if (!orgId || !courseId) return

        let cancelled = false
        setLoading(true)

        api.get<CourseLiveSessionsResponse>(
            `/admin/mentor-sessions/courses/${courseId}/live`,
            { params: { orgId, ...(mentorId ? { mentorId } : {}) } }
        )
            .then(({ data }) => {
                if (cancelled) return
                setSessions(Array.isArray(data.sessions) ? data.sessions : [])
                setTotal(data.total ?? 0)
                setNeedsAttentionCount(data.needsAttentionCount ?? 0)
                setStale(false)
            })
            .catch(() => {
                if (!cancelled) setStale(true)
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [orgId, courseId, mentorId, refreshKey])

    return { sessions, total, needsAttentionCount, loading, stale, refetch }
}
