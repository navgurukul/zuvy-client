/**
 * Live now status for admin mentorship cards (org page, course tab, attention page),
 * from GET /admin/mentor-sessions/live and /admin/mentor-sessions/courses/:bootcampId/live.
 *
 * Never derive "joined" from notJoined: the server fills notJoined only from 5 min
 * after the start (it's the needs-attention list), so before that both people would
 * read as joined. Use joinStatus for the card, and joined / inMeeting / leftAt per person.
 */

export type LiveJoinStatus =
  | 'starting_soon'
  | 'waiting' // first 5 min, someone not in yet
  | 'in_progress' // both in the meeting now
  | 'mentor_not_joined'
  | 'student_not_joined'
  | 'no_one_joined'
  | 'mentor_left'
  | 'student_left'
  | 'both_left'
  | 'ended'

export type LiveTone = 'green' | 'blue' | 'neutral' | 'red' | 'amber' | 'muted'

const JOIN_STATUS_DISPLAY: Record<LiveJoinStatus, { label: string; tone: LiveTone }> = {
  in_progress: { label: 'In progress', tone: 'green' },
  starting_soon: { label: 'Starting soon', tone: 'blue' },
  waiting: { label: 'Waiting to join', tone: 'neutral' },
  mentor_not_joined: { label: 'Mentor not joined', tone: 'red' },
  student_not_joined: { label: 'Student not joined', tone: 'amber' },
  no_one_joined: { label: 'Neither joined', tone: 'red' },
  mentor_left: { label: 'Mentor left', tone: 'amber' },
  student_left: { label: 'Student left', tone: 'amber' },
  both_left: { label: 'Both left', tone: 'red' },
  ended: { label: 'Ended', tone: 'muted' },
}

type LiveSessionStatusInput = {
  joinStatus?: string | null
  phase?: string | null
  notJoined?: string[] | null
}

/** Card label and colour. Falls back for an older server without joinStatus (never claims "In progress"). */
export function getLiveJoinStatusDisplay(session: LiveSessionStatusInput): { status: LiveJoinStatus; label: string; tone: LiveTone } {
  let status = session.joinStatus as LiveJoinStatus | undefined
  if (!status || !(status in JOIN_STATUS_DISPLAY)) {
    const mentorLate = session.notJoined?.includes('mentor')
    const studentLate = session.notJoined?.includes('student')
    status = session.phase === 'starting_soon' ? 'starting_soon'
      : mentorLate && studentLate ? 'no_one_joined'
        : mentorLate ? 'mentor_not_joined'
          : studentLate ? 'student_not_joined'
            : 'waiting'
  }
  return { status, ...JOIN_STATUS_DISPLAY[status] }
}

/** Text and card classes per tone (kept together so the three pages look the same) */
export const LIVE_TONE_CLASSES: Record<LiveTone, { dot: string; label: string; card: string; badge: string }> = {
  green: { dot: 'text-green-600 dark:text-green-400', label: 'text-green-700 dark:text-green-400', card: 'border-border', badge: 'bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300' },
  blue: { dot: 'text-sky-500', label: 'text-sky-600 dark:text-sky-400', card: 'border-border', badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  neutral: { dot: 'text-slate-400', label: 'text-slate-600 dark:text-muted-foreground', card: 'border-border', badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  red: { dot: 'text-red-500', label: 'text-red-600 dark:text-red-400', card: 'border-red-300 ring-2 ring-red-100 dark:border-red-800 dark:ring-red-900/40', badge: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300' },
  amber: { dot: 'text-amber-500', label: 'text-amber-600 dark:text-amber-400', card: 'border-amber-300 ring-2 ring-amber-100 dark:border-amber-800 dark:ring-amber-900/40', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  muted: { dot: 'text-slate-300', label: 'text-muted-foreground', card: 'border-border opacity-80', badge: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' },
}

type LiveParticipantInput = {
  joined?: boolean | null
  inMeeting?: boolean | null
  joinedAt?: string | null
  leftAt?: string | null
}

export type LiveParticipantPresence = 'in_meeting' | 'left' | 'not_joined'

const formatClock = (value?: string | null) => {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
    : null
}

/** One person's line on a live card: "Joined 9:05 AM" / "Left 9:20 AM" / "Not joined yet" */
export function getLiveParticipantPresence(person: LiveParticipantInput): { presence: LiveParticipantPresence; label: string } {
  // Older server: no joined/inMeeting, only joinedAt
  const joined = person.joined ?? Boolean(person.joinedAt)
  const inMeeting = person.inMeeting ?? (joined && !person.leftAt)

  if (!joined) return { presence: 'not_joined', label: 'Not joined yet' }
  if (inMeeting) {
    const at = formatClock(person.joinedAt)
    return { presence: 'in_meeting', label: at ? `Joined ${at}` : 'Joined' }
  }
  const at = formatClock(person.leftAt)
  return { presence: 'left', label: at ? `Left ${at}` : 'Left' }
}
