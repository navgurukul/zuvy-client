'use client'

import { useCallback, useEffect, useState } from 'react'
import { api } from '@/utils/axios.config'

export interface CourseLiveSessionParticipant {
    id: string
    name: string
    email: string
    joinedAt: string | null
}

export interface CourseLiveMentorSession {
    bookingId: number
    bootcampId: number
    bootcampName: string
    topic: string | null
    slotStart: string
    slotEnd: string
    phase: string
    lifecycleState: string
    meetingLink: string | null
    hostMeetingLink?: string | null
    mentor: CourseLiveSessionParticipant
    student: CourseLiveSessionParticipant
    needsAttention: boolean
    notJoined: string[]
}

type CourseLiveSessionsResponse = {
    serverTime: string
    total: number
    needsAttentionCount: number
    sessions: CourseLiveMentorSession[]
}

export function useCourseLiveMentorSessions(
    orgId?: string | number,
    courseId?: string | number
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
            { params: { orgId } }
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
    }, [orgId, courseId, refreshKey])

    return { sessions, total, needsAttentionCount, loading, stale, refetch }
}
