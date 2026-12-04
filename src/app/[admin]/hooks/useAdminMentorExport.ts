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

/** A cell as text, as it appears in the file (and the preview) */
export function exportCellText(row: ExportSession, key: string): string {
  const value = row[key]
  if (value === null || value === undefined) return ''
  const text = String(value)
  return WHO_COLUMNS.has(key) ? WHO_LABEL[text.toLowerCase()] ?? text : text
}

/** Saves the loaded export as a CSV, in the server's column order and with its file name */
export function saveAdminMentorExportCsv(data: AdminMentorExportData) {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const header = data.columns.map((column) => escape(column.label)).join(',')
  const rows = data.sessions.map((row) =>
    data.columns.map((column) => escape(exportCellText(row, column.key))).join(','),
  )
  // The BOM makes Excel read the file as UTF-8 (names with accents, ₹, …)
  const blob = new Blob([`﻿${[header, ...rows].join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = data.fileName || 'mentorship-sessions.csv'
  link.click()
  URL.revokeObjectURL(url)
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Every session matching the filters (GET /admin/mentor-sessions/export: not paged),
 * loaded once so the page can preview the first rows, show the real row count and
 * save exactly that data. Pass null to skip loading.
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
      const query: Record<string, unknown> = { orgId }
      if (bootcampId) query.bootcampId = bootcampId
      if (mentorId) query.mentorId = mentorId
      if (batchId) query.batchId = batchId
      if (status) query.status = status
      if (range === 'all') query.range = 'all'
      else {
        if (from) query.from = from
        if (to) query.to = to
      }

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
