'use client'

import { useCallback, useState } from 'react'
import { api } from '@/utils/axios.config'
import { toast } from '@/components/ui/use-toast'

/** POST /admin/mentor-sessions/[courses/:bootcampId/]:bookingId/join-link */
type AdminJoinLinkResponse = {
  bookingId: number
  /** Registered link ("<name> (Zuvy admin)", no form or waiting room), or the plain join link */
  url: string
  /** false: Zoom couldn't register the admin, so `url` is the plain join link */
  registered: boolean
  /**
   * cohost: licensed admin, added as an alternative host (gets in any time, no form or waiting room).
   * registrant: no licensed seat; their own registrant link.
   * participant: plain link; Zoom refused both.
   */
  joinAs?: 'cohost' | 'registrant' | 'participant'
  /** cohost only: the admin must be signed in to Zoom as their own account for host rights */
  signInRequired?: boolean
  /** Text to show the admin, or null when there's nothing to say */
  message?: string | null
  joinLink?: string | null
  joinClosesAt?: string | null
  serverTime?: string
}

/** Fallback when an older server sends registered=false without a message */
const NOT_REGISTERED_MESSAGE =
  "Zoom couldn't register you, so the mentor may need to admit you from the waiting room."

const JOIN_TOAST_TITLE: Record<NonNullable<AdminJoinLinkResponse['joinAs']>, string> = {
  cohost: 'Joining as co-host',
  registrant: 'Joining as a guest',
  participant: 'Joining as a guest',
}

/**
 * Join a mentor session as an admin. Pass the course id on the course tab; leave it
 * out on org pages. Admins get a registered Zoom link, so they skip Zoom's
 * registration form and waiting room.
 */
export function useAdminJoinMentorSession(bootcampId?: string | number) {
  const [joiningBookingId, setJoiningBookingId] = useState<number | null>(null)

  const joinSession = useCallback(async (bookingId: number): Promise<boolean> => {
    // Open the tab now, inside the click, or popup blockers block it after the await
    const popup = window.open('', '_blank')
    if (popup) popup.opener = null
    setJoiningBookingId(bookingId)
    try {
      const endpoint = bootcampId
        ? `/admin/mentor-sessions/courses/${bootcampId}/${bookingId}/join-link`
        : `/admin/mentor-sessions/${bookingId}/join-link`
      const { data } = await api.post<AdminJoinLinkResponse>(endpoint)
      if (!data?.url) throw new Error('No join link was returned for this session.')

      if (popup && !popup.closed) popup.location.href = data.url
      else window.open(data.url, '_blank', 'noopener')

      // The server says how the admin is joining (e.g. "Sign in to Zoom as ... for host controls")
      if (data.message) {
        const notify = data.joinAs === 'cohost' ? toast.info : toast.warning
        notify({ title: JOIN_TOAST_TITLE[data.joinAs ?? 'participant'], description: data.message })
      } else if (data.registered === false) {
        toast.warning({ title: JOIN_TOAST_TITLE.participant, description: NOT_REGISTERED_MESSAGE })
      }
      return true
    } catch (error) {
      popup?.close()
      // 400: not open yet (opens 10 min before), ended, or cancelled. 403: other org / not an admin.
      const message = (error as { response?: { data?: { message?: string | string[] } }; message?: string })
      const serverMessage = message?.response?.data?.message
      toast.error({
        title: "Can't join the session",
        description: (Array.isArray(serverMessage) ? serverMessage.join(', ') : serverMessage)
          || message?.message
          || 'Could not get the join link.',
      })
      return false
    } finally {
      setJoiningBookingId(null)
    }
  }, [bootcampId])

  return { joinSession, joiningBookingId }
}
