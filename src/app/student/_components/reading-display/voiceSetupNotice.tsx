'use client'

/**
 * Toasts that tell the learner what's happening with the read-aloud voice:
 *  - first time:        "Downloading read-aloud voice… 42% · 26 of 63 MB" (cancellable) → "ready"
 *  - already on device: "Voice ready — loaded from this device, nothing downloaded"
 *  - damaged copy:      "Re-downloading…" (same progress toast)
 *  - offline / storage full / network error / cancelled: explains it and says what happens instead
 *
 * Listens to piperInit's status events at module level (not inside a component) so the
 * final "cancelled" notice still appears after read aloud is turned off mid-download.
 */

import { toast } from '@/components/ui/use-toast'
import { ToastAction } from '@/components/ui/toast'
import { cancelPiperDownload, subscribePiperStatus, type PiperStatus } from './piperInit'

const MB = 1024 * 1024
// Size of en_US-hfc_female-medium; shown before the server tells us the exact size
const APPROX_VOICE_MB = 63
// Loading a saved voice is usually quick; only show "loading" if it takes longer than this
const SAVED_NOTICE_DELAY_MS = 800
const RESULT_DURATION_MS = 4000
const PROBLEM_DURATION_MS = 7000

type ToastHandle = ReturnType<typeof toast>
type ToastInput = Parameters<typeof toast>[0]

const hasBrowserVoice = () => typeof window !== 'undefined' && 'speechSynthesis' in window
const fallbackLine = () =>
    hasBrowserVoice()
        ? "Using your browser's built-in voice instead."
        : "Read aloud isn't available in this browser."

const formatMB = (bytes: number) => `${Math.max(1, Math.round(bytes / MB))} MB`

/** The in-progress toast (downloading / setting up); null once a result has been shown */
let progressToast: ToastHandle | null = null
let lastProgressText = ''
let savedNoticeTimer: ReturnType<typeof setTimeout> | null = null

const clearSavedNoticeTimer = () => {
    if (savedNoticeTimer) clearTimeout(savedNoticeTimer)
    savedNoticeTimer = null
}

/**
 * Create the progress toast, or update it in place. If the learner dismissed it (or
 * another toast replaced it), updates are no-ops — we don't pop it back up for progress.
 */
const showProgress = (props: ToastInput) => {
    const text = `${props.title}|${props.description}`
    if (text === lastProgressText) return
    lastProgressText = text
    const next = { ...props, duration: Infinity }
    if (progressToast) progressToast.update({ id: progressToast.id, ...next })
    else progressToast = toast(next)
}

/** Final outcome: always a fresh toast, so it shows even if the progress one was dismissed */
const showResult = (props: ToastInput) => {
    clearSavedNoticeTimer()
    progressToast = null
    lastProgressText = ''
    // TOAST_LIMIT is 1, so this replaces the progress toast
    toast(props)
}

const cancelAction = (
    <ToastAction altText="Cancel voice download" onClick={() => cancelPiperDownload('user')}>
        Cancel
    </ToastAction>
)

const downloadDescription = (loaded: number, total: number | null, redownload: boolean) => {
    const lead = redownload
        ? 'The saved copy was damaged, so it is being downloaded again.'
        : `One-time download (about ${total ? formatMB(total) : `${APPROX_VOICE_MB} MB`}), saved on this device.`
    if (!loaded) return `${lead} Starting…`
    if (!total) return `${lead} ${formatMB(loaded)} so far.`
    const pct = Math.min(100, Math.floor((loaded / total) * 100))
    return `${lead} ${pct}% · ${formatMB(loaded)} of ${formatMB(total)}`
}

export const showVoiceSetupStatus = (status: PiperStatus) => {
    switch (status.phase) {
        case 'downloading':
            clearSavedNoticeTimer()
            showProgress({
                variant: 'info',
                title: status.redownload ? 'Re-downloading read-aloud voice' : 'Downloading read-aloud voice',
                description: downloadDescription(status.loaded, status.total, status.redownload),
                action: cancelAction,
            })
            return

        case 'loading-saved':
            // Avoid a flash of "loading" followed straight away by "ready"
            clearSavedNoticeTimer()
            savedNoticeTimer = setTimeout(() => {
                savedNoticeTimer = null
                showProgress({
                    variant: 'info',
                    title: 'Loading your saved voice',
                    description: 'Already downloaded on this device — no data needed.',
                    action: undefined,
                })
            }, SAVED_NOTICE_DELAY_MS)
            return

        case 'setting-up':
            clearSavedNoticeTimer()
            showProgress({
                variant: 'info',
                title: 'Setting up read-aloud voice',
                description:
                    status.source === 'unknown'
                        ? // No OPFS: the library downloads the voice itself, without progress
                          'Downloading the voice (about 63 MB). This can take a few minutes the first time.'
                        : 'Voice downloaded. Almost ready…',
                // initialize() can't be interrupted, so there is nothing to cancel any more
                action: undefined,
            })
            return

        case 'ready':
            showResult({
                variant: 'success',
                title: 'Read-aloud voice ready',
                description:
                    status.source === 'saved'
                        ? 'Loaded from this device — nothing was downloaded.'
                        : status.source === 'download'
                          ? "Saved on this device, so it won't download again."
                          : undefined,
                duration: RESULT_DURATION_MS,
            })
            return

        case 'cancelled':
            showResult({
                variant: 'info',
                title: status.by === 'user' ? 'Voice download cancelled' : 'Voice download stopped',
                description:
                    status.by === 'user'
                        ? `Nothing was saved. ${fallbackLine()}`
                        : 'Read aloud was turned off, so the voice was not downloaded.',
                duration: RESULT_DURATION_MS,
            })
            return

        case 'failed': {
            const { title, reason } = {
                offline: {
                    title: "You're offline",
                    reason: 'The read-aloud voice needs an internet connection to download.',
                },
                'storage-full': {
                    title: 'Not enough storage space',
                    reason: `The read-aloud voice needs about ${APPROX_VOICE_MB} MB free on this device.`,
                },
                network: {
                    title: "Couldn't download the voice",
                    reason: 'Check your internet connection and try again later.',
                },
                unknown: {
                    title: "Couldn't start the read-aloud voice",
                    reason: 'Something went wrong while setting it up.',
                },
            }[status.reason]
            showResult({
                variant: 'warning',
                title,
                description: `${reason} ${fallbackLine()}`,
                duration: PROBLEM_DURATION_MS,
            })
            return
        }
    }
}

// Registered once, when a Piper voice feature is first loaded (read aloud or explanations).
// The previous subscription is dropped first so hot reloads in dev don't double the toasts.
if (typeof window !== 'undefined') {
    const w = window as unknown as { __rdVoiceNoticeUnsub?: () => void }
    w.__rdVoiceNoticeUnsub?.()
    w.__rdVoiceNoticeUnsub = subscribePiperStatus(showVoiceSetupStatus)
}
