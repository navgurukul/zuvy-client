'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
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
  /** YYYY-MM-DD (IST); null for all time */
  from: string | null
  to: string | null
}

/** One row of the file; times are IST strings, ready to write out. Keyed by ExportColumn.key */
export type ExportSession = Record<string, string | number | null | undefined> & {
  bookingId: number
}

export interface AdminMentorExportData {
  count: number
  fileName: string
  filters: ExportFilters
  columns: ExportColumn[]
  sessions: ExportSession[]
}

// ─── Params ───────────────────────────────────────────────────────────────────

export interface AdminMentorExportParams {
  orgId: string | number
  bootcampId?: number
  mentorId?: number
  batchId?: number
  status?: string
  /** 'all' = every session, no date bound (from/to are ignored) */
  range?: 'all'
  from?: string    // YYYY-MM-DD in IST
  to?: string      // YYYY-MM-DD in IST
}

// ─── CSV ──────────────────────────────────────────────────────────────────────

/** "admin" is how the server records an Ops cancellation */
const WHO_LABEL: Record<string, string> = { admin: 'Ops', ops: 'Ops', mentor: 'Mentor', student: 'Student' }
const WHO_COLUMNS = new Set(['cancelledBy', 'cancellationAskedBy'])

/** A cell as text, as it appears in the file (the server writes the file the same way) */
export function exportCellText(row: ExportSession, key: string): string {
  const value = row[key]
  if (value === null || value === undefined) return ''
  const text = String(value)
  return WHO_COLUMNS.has(key) ? WHO_LABEL[text.toLowerCase()] ?? text : text
}

const toQuery = (params: AdminMentorExportParams): Record<string, unknown> => {
  const query: Record<string, unknown> = { orgId: params.orgId }
  if (params.bootcampId) query.bootcampId = params.bootcampId
  if (params.mentorId) query.mentorId = params.mentorId
  if (params.batchId) query.batchId = params.batchId
  if (params.status) query.status = params.status
  if (params.range === 'all') query.range = 'all'
  else {
    if (params.from) query.from = params.from
    if (params.to) query.to = params.to
  }
  return query
}

/** The file name from Content-Disposition (UTF-8 form first), or null */
export function fileNameFromDisposition(disposition: unknown): string | null {
  const header = String(disposition || '')
  const utf8 = header.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  if (utf8) return decodeURIComponent(utf8.trim())
  return header.match(/filename="?([^";]+)"?/i)?.[1]?.trim() || null
}

/**
 * Downloads the CSV the server writes (format=csv), so the browser never holds
 * every session: an all-time export can be large.
 */
export async function downloadAdminMentorExportCsv(
  params: AdminMentorExportParams,
  fallbackName = 'mentorship-sessions.csv',
): Promise<void> {
  const res = await api.get<Blob>('/admin/mentor-sessions/export', {
    params: { ...toQuery(params), format: 'csv' },
    responseType: 'blob',
  })
  const url = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileNameFromDisposition(res.headers['content-disposition']) || fallbackName
  link.click()
  URL.revokeObjectURL(url)
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/** Rows the preview shows; only these are loaded (the file comes from the server) */
export const EXPORT_PREVIEW_ROWS = 5

/**
 * The Download page's preview: the first rows matching the filters and the real
 * row count (GET /admin/mentor-sessions/export?limit=N). The file itself is
 * downloaded with downloadAdminMentorExportCsv. Pass null to skip loading.
 */
export function useAdminMentorExport(params: AdminMentorExportParams | null) {
  const [data, setData] = useState<AdminMentorExportData | null>(null)
  const [loading, setLoading] = useState(Boolean(params?.orgId))
  const [error, setError] = useState<string | null>(null)
  const latestRequestRef = useRef(0)

  const { orgId, bootcampId, mentorId, batchId, status, range, from, to } = params ?? {}

  const load = useCallback(async () => {
    const request = ++latestRequestRef.current
    if (!orgId) {
      setData(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const query = { ...toQuery({ orgId: orgId as string | number, bootcampId, mentorId, batchId, status, range, from, to }), limit: EXPORT_PREVIEW_ROWS }
      const res = await api.get<AdminMentorExportData>('/admin/mentor-sessions/export', { params: query })
      if (request !== latestRequestRef.current) return
      const payload = res.data
      setData({
        ...payload,
        columns: Array.isArray(payload?.columns) ? payload.columns : [],
        sessions: Array.isArray(payload?.sessions) ? payload.sessions : [],
        count: payload?.count ?? payload?.sessions?.length ?? 0,
      })
    } catch (err) {
      if (request !== latestRequestRef.current) return
      const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message
      setError(Array.isArray(message) ? message.join(', ') : message || 'Unable to load the sessions to export.')
      setData(null)
    } finally {
      if (request === latestRequestRef.current) setLoading(false)
    }
  }, [orgId, bootcampId, mentorId, batchId, status, range, from, to])

  useEffect(() => { void load() }, [load])

  return { data, loading, error, reload: load }
}
