/**
 * `?returnTo=` carries the page a link was opened from, so that page's Back link can
 * return there (with its filters) instead of a fixed parent.
 *
 * Only an in-app path is accepted ("/admin/…"); anything else (another site,
 * "//host", "javascript:") is ignored, so the parameter can't send users off-site.
 */
export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value) return null
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  return value
}

/** "Back to Mentorship" for a Mentorship page, otherwise "Back" */
export function returnToLabel(path: string): string {
  const pathname = path.split('?')[0]
  return /\/mentorship(\/attention)?$/.test(pathname) ? 'Back to Mentorship' : 'Back'
}
