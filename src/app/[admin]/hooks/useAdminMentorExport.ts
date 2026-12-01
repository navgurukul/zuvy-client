'use client'

import { useCallback, useState } from 'react'
import { api } from '@/utils/axios.config'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ExportColumn {
  key: string
  label: string
}

export interface ExportFilters {
  orgId: number
  bootcampId: number | null
  courseName: string | null
  mentorId: number | null
  batchId: number | null
  status: string | null
  from: string
  to: string
}

export interface ExportSession {
  bookingId: number
  course: string
  batch: string | null
  mentorName: string
  mentorEmail: string
  studentName: string
  studentEmail: string
  creditsUsed: number
  creditsLeft: number
  sessionDate: string
  start: string
  end: string
  status: string
  joinStatus: string | null
  mentorJoinedAt: string | null
  studentJoinedAt: string | null
  bookedAt: string | null
  cancelledBy: string | null
  cancellationAskedBy: string | null
  cancellationCategory: string | null
  cancellationReason: string | null
  mentorRating: number | null
  studentRating: number | null
  mentorFeedback: string | null
  studentFeedback: string | null
  recordingUrl: string | null
}

interface ExportResponse {
  count: number
  fileName: string
  filters: ExportFilters
  columns: ExportColumn[]
  sessions: ExportSession[]
}

// ─── Params ───────────────────────────────────────────────────────────────────

export interface UseAdminMentorExportParams {
  orgId: string | number
  bootcampId?: number
  mentorId?: number
  batchId?: number
  status?: string
  from?: string    // YYYY-MM-DD in IST
  to?: string      // YYYY-MM-DD in IST
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAdminMentorExport() {
  const [exporting, setExporting] = useState(false)
  const [error, setError]         = useState<string | null>(null)

  /**
   * Fetches all matching sessions from the API and triggers a browser CSV download.
   * Uses the filename and column order returned by the server.
   */
  const downloadCsv = useCallback(async (params: UseAdminMentorExportParams): Promise<boolean> => {
    if (!params.orgId) return false

    setExporting(true)
    setError(null)

    try {
      const q: Record<string, unknown> = { orgId: params.orgId }
      if (params.bootcampId) q.bootcampId = params.bootcampId
      if (params.mentorId)   q.mentorId   = params.mentorId
      if (params.batchId)    q.batchId    = params.batchId
      if (params.status)     q.status     = params.status
      if (params.from)       q.from       = params.from
      if (params.to)         q.to         = params.to

      const res = await api.get<ExportResponse>('/admin/mentor-sessions/export', { params: q })
      const { fileName, columns, sessions } = res.data

      // Build CSV from server-ordered columns so the spreadsheet always matches
      const escape = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`

      const header = columns.map((c) => escape(c.label)).join(',')
      const rows = sessions.map((row) => {
        const values = new Map(Object.entries(row))
        return columns.map((column) => escape(values.get(column.key))).join(',')
      })

      const csv  = [header, ...rows].join('\r\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url  = URL.createObjectURL(blob)

      const link      = document.createElement('a')
      link.href       = url
      link.download   = fileName   // server provides the exact filename
      link.click()
      URL.revokeObjectURL(url)
      return true
    } catch (err: any) {
      const msg = err?.response?.data?.message
      setError(Array.isArray(msg) ? msg.join(', ') : (msg || 'Failed to export sessions.'))
      return false
    } finally {
      setExporting(false)
    }
  }, [])

  return { downloadCsv, exporting, error }
}
