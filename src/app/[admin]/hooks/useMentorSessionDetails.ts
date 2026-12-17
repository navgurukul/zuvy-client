'use client'

import { useCallback, useRef, useState } from 'react'
import { api } from '@/utils/axios.config'
import type { OrganizationMentorSession } from '@/app/[admin]/hooks/useOrganizationMentorSessions'

/**
 * One step in a session's history, built by the server from the booking, Zoom
 * attendance and reschedule notifications (BOOKED, RESCHEDULE_REQUESTED,
 * MENTOR_JOINED, STUDENT_LEFT, COMPLETED, CANCELLED, CREDIT_RETURNED, ...).
 */
export type MentorSessionTimelineEvent = {
  event: string
  timestamp: string
  metadata?: {
    /** student | mentor | admin ("Cancelled by Ops" on screen) */
    cancelledBy?: string | null
    askedBy?: string | null
    category?: string | null
    reason?: string | null
  }
}

/** GET /course-admin/mentor-sessions/:bookingId: the list row's fields plus the full timeline */
export type MentorSessionDetails = OrganizationMentorSession & {
  timeline?: MentorSessionTimelineEvent[]
}

type MentorSessionDetailsResponse = {
  status?: string
  data?: MentorSessionDetails
}

export function useMentorSessionDetails() {
  const [details, setDetails] = useState<MentorSessionDetails | null>(null)
  const [loadingBookingId, setLoadingBookingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Only the latest request may set state (the user can open another session meanwhile)
  const latestRequestRef = useRef(0)

  /** Resolves to the session's details, or null when it couldn't be loaded */
  const fetchDetails = useCallback(async (bookingId: number, mentorId?: string | number): Promise<MentorSessionDetails | null> => {
    const requestId = ++latestRequestRef.current
    setLoadingBookingId(bookingId)
    setError(null)
    try {
      const response = await api.get<MentorSessionDetailsResponse>(`/course-admin/mentor-sessions/${bookingId}`, {
        params: mentorId ? { mentorId } : undefined,
      })
      const data = response.data?.data ?? null
      if (requestId === latestRequestRef.current) setDetails(data)
      return data
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { message?: string } } })?.response?.data?.message
      if (requestId === latestRequestRef.current) {
        setDetails(null)
        setError(message || 'Unable to load session details.')
      }
      return null
    } finally {
      if (requestId === latestRequestRef.current) setLoadingBookingId(null)
    }
  }, [])

  const clearDetails = useCallback(() => {
    latestRequestRef.current += 1
    setDetails(null)
    setError(null)
    setLoadingBookingId(null)
  }, [])

  return { details, loadingBookingId, error, fetchDetails, clearDetails }
}
