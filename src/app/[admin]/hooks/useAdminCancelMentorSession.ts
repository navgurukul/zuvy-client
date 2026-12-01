'use client'

import { useState } from 'react'
import { api } from '@/utils/axios.config'

/** Matches the server's AdminCancelSessionDto.askedBy */
export type AdminSessionCancellationAskedBy = 'student' | 'mentor' | 'ops'

type CancelMentorSessionPayload = {
  askedBy: AdminSessionCancellationAskedBy
  cancellationCategory: string
  reason: string
}

type CancelMentorSessionResponse = {
  message: string
  bookingId: number
  cancelledBy: string
  cancellationCategory: string
  askedBy: AdminSessionCancellationAskedBy
  reason: string
  creditReturned: boolean
}

export function useAdminCancelMentorSession() {
  const [isCancelling, setIsCancelling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const cancelSession = async (bootcampId: string | number, bookingId: number, payload: CancelMentorSessionPayload) => {
    setIsCancelling(true)
    setError(null)
    setMessage(null)
    try {
      const response = await api.post<CancelMentorSessionResponse>(
        `/admin/mentor-sessions/courses/${bootcampId}/${bookingId}/cancel`,
        payload,
      )
      setMessage(response.data.message)
      return true
    } catch (requestError) {
      const responseMessage = (requestError as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(responseMessage || 'Unable to cancel this session.')
      return false
    } finally {
      setIsCancelling(false)
    }
  }

  return { cancelSession, isCancelling, error, message }
}
