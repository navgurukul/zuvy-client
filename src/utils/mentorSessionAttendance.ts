/**
 * Attendance label for a mentor session row, from the server's Zoom attendance
 * (course-admin mentor-sessions list, details and export).
 *
 * attendanceStatus (combined): BOTH_ATTENDED | STUDENT_ONLY | MENTOR_ONLY |
 *   NONE_ATTENDED | PENDING | UNKNOWN | NOT_APPLICABLE
 * per person (studentAttendance / mentorAttendance .status):
 *   ATTENDED | ABSENT | PENDING | UNKNOWN | NOT_APPLICABLE
 *
 * Labels contain "no-show" / "late" / "Both joined" / "Scheduled" so the
 * bookings table can colour them.
 */
type ParticipantAttendance = {
  status?: string | null
  joinedAt?: string | null
  lateByMinutes?: number | null
}

export type MentorSessionAttendanceInput = {
  attendanceStatus?: string | null
  lifecycleState?: string | null
  studentAttendance?: ParticipantAttendance | null
  mentorAttendance?: ParticipantAttendance | null
}

export function getMentorSessionAttendanceLabel(session: MentorSessionAttendanceInput): string {
  const combined = (session.attendanceStatus || '').toUpperCase()
  const lifecycle = (session.lifecycleState || '').toUpperCase()
  const lateBy = Math.max(
    session.studentAttendance?.lateByMinutes || 0,
    session.mentorAttendance?.lateByMinutes || 0,
  )

  switch (combined) {
    case 'BOTH_ATTENDED':
      return lateBy > 0 ? `Joined late (${lateBy} min)` : 'Both joined'
    case 'STUDENT_ONLY':
      return 'Mentor no-show'
    case 'MENTOR_ONLY':
      return 'Student no-show'
    case 'NONE_ATTENDED':
      return 'Both no-show'
    case 'NOT_APPLICABLE':
      return '—'
    case 'PENDING':
      return lifecycle.includes('PROGRESS') ? 'In progress' : 'Scheduled'
    case 'UNKNOWN':
      return 'Not tracked'
  }

  // Older rows / other endpoints: per-person statuses only
  const student = (session.studentAttendance?.status || '').toUpperCase()
  const mentor = (session.mentorAttendance?.status || '').toUpperCase()
  if (student === 'ATTENDED' && mentor === 'ABSENT') return 'Mentor no-show'
  if (mentor === 'ATTENDED' && student === 'ABSENT') return 'Student no-show'
  if (student === 'ABSENT' && mentor === 'ABSENT') return 'Both no-show'
  if (student === 'ATTENDED' && mentor === 'ATTENDED') {
    return lateBy > 0 ? `Joined late (${lateBy} min)` : 'Both joined'
  }
  if (lifecycle.includes('PROGRESS')) return 'In progress'
  return combined ? combined.replaceAll('_', ' ').toLowerCase() : 'Scheduled'
}
