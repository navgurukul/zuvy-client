'use client'

import { useState } from 'react'
import { api } from '@/utils/axios.config'
import { toast } from '@/components/ui/use-toast'

export type RescheduleDecision = 'accept' | 'decline'

/**
 * Admin / Super Admin accepts or declines a student's pending reschedule request in
 * place of the mentor. The server tells the student and the mentor, and the audit log
 * records who did it.
 */
export function useAdminAnswerReschedule() {
  const [answering, setAnswering] = useState<RescheduleDecision | null>(null)

  const answerReschedule = async (bootcampId: string | number, bookingId: number, decision: RescheduleDecision) => {
    setAnswering(decision)
    try {
      await api.post(`/admin/mentor-sessions/courses/${bootcampId}/${bookingId}/reschedule/${decision}`)
      toast.success({
        title: decision === 'accept' ? 'Reschedule accepted' : 'Reschedule declined',
        description:
          decision === 'accept'
            ? 'The session moved to the new time. The student and mentor have been told.'
            : 'The session stays at its original time. The student and mentor have been told.',
      })
      return true
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { message?: string } } })?.response?.data?.message
      toast.error({
        title: decision === 'accept' ? 'Unable to accept reschedule' : 'Unable to decline reschedule',
        description: message || 'Please try again in a moment.',
      })
      return false
    } finally {
      setAnswering(null)
    }
  }

  return { answerReschedule, answering }
}
