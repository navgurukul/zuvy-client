'use client'

/**
 * Read aloud: select text anywhere in the student area → a "Listen" pill
 * appears above the selection → the selected text is the TTS payload and is
 * spoken with Piper neural TTS (via NavGurukul's `speech-to-speech` package).
 *
 * Falls back to the browser's built-in speechSynthesis if Piper can't load.
 *
 * Browser-only: load this through next/dynamic with `ssr: false`.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Loader2, Square, Volume2 } from 'lucide-react'
import { useTextToSpeech } from 'speech-to-speech'
import { cleanTextForTTS } from 'speech-to-speech/tts'
import { TTS_CONFIG, cancelPiperDownload, ensurePiperReady, subscribePiperStatus } from './piperInit'
import { STOP_READ_ALOUD_EVENT } from './useSentencePlayer'
// Side effect: shows toasts for voice download / saved-voice / failure (see the module)
import './voiceSetupNotice'

const MAX_CHARS = 4000
const PILL_ATTR = 'data-rd-read-aloud-ui'

type Engine = 'piper' | 'browser'
type Anchor = { x: number; y: number; placement: 'above' | 'below' }

/** Selections inside these never trigger read-aloud */
const IGNORE_SELECTOR = [
    'input',
    'textarea',
    '[contenteditable="true"]',
    '.monaco-editor',
    '#reading-display-panel',
    `[${PILL_ATTR}]`,
].join(',')

const getSelectionPayload = (): { text: string; anchor: Anchor } | null => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null

    const text = selection.toString().replace(/\s+/g, ' ').trim()
    if (text.length < 2) return null

    const range = selection.getRangeAt(0)
    const container =
        range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
            ? (range.commonAncestorContainer as Element)
            : range.commonAncestorContainer.parentElement
    if (container?.closest(IGNORE_SELECTOR)) return null

    const rect = range.getBoundingClientRect()
    if (!rect.width && !rect.height) return null

    const placement = rect.top > 64 ? 'above' : 'below'
    return {
        text: text.slice(0, MAX_CHARS),
        anchor: {
            x: Math.min(Math.max(rect.left + rect.width / 2, 72), window.innerWidth - 72),
            y: placement === 'above' ? rect.top : rect.bottom,
            placement,
        },
    }
}

const SelectionReadAloud = () => {
    const tts = useTextToSpeech()
    const [engine, setEngine] = useState<Engine>('piper')
    const [payload, setPayload] = useState<{ text: string; anchor: Anchor } | null>(null)
    const [preparing, setPreparing] = useState(false)
    const [browserSpeaking, setBrowserSpeaking] = useState(false)
    // Download progress for the pill label (the toast can be dismissed; the pill can't)
    const [downloadPct, setDownloadPct] = useState<number | null>(null)
    const abortRef = useRef<AbortController | null>(null)

    // NOTE: useTextToSpeech() returns a new object every render — only depend on its
    // individual (memoised) functions, never on `tts` itself, or callbacks/effects
    // re-run on every render and cancel the speech they just started.
    const { initialize, isReady, speakSentences, stopSpeaking } = tts

    const speaking = engine === 'piper' ? tts.isPlaying : browserSpeaking
    const busy = preparing || speaking

    // The Piper voice (~63 MB) is NOT loaded when Read aloud is turned on — only on the
    // first "Listen" click (see speak()). Turning the setting on just to try it costs nothing.

    useEffect(
        () =>
            subscribePiperStatus((status) => {
                if (status.phase === 'downloading') {
                    setDownloadPct(
                        status.total ? Math.min(100, Math.floor((status.loaded / status.total) * 100)) : null
                    )
                } else {
                    setDownloadPct(null)
                }
                // The toast told the learner we're using the browser voice now — keep that
                // true even if they had already pressed Stop (so no speak() catch ran)
                if (status.phase === 'failed' || (status.phase === 'cancelled' && status.by === 'user')) {
                    setEngine('browser')
                }
            }),
        []
    )

    /* ---------- Track the current selection ---------- */
    useEffect(() => {
        const update = (e?: Event) => {
            if (e?.target instanceof Element && e.target.closest(`[${PILL_ATTR}]`)) return
            // Let the browser finish updating the selection first
            requestAnimationFrame(() => setPayload(getSelectionPayload()))
        }
        const onSelectionChange = () => {
            const sel = window.getSelection()
            if (!sel || sel.isCollapsed) setPayload(null)
        }
        const onKeyUp = (e: KeyboardEvent) => {
            if (e.shiftKey || e.key === 'Shift' || ((e.metaKey || e.ctrlKey) && e.key === 'a')) update(e)
        }
        // Re-anchor the pill at most once per frame while scrolling / resizing
        let frame: number | null = null
        const onScroll = () => {
            if (frame !== null) return
            frame = requestAnimationFrame(() => {
                frame = null
                setPayload((p) => (p ? getSelectionPayload() : p))
            })
        }

        document.addEventListener('mouseup', update)
        document.addEventListener('touchend', update)
        document.addEventListener('keyup', onKeyUp)
        document.addEventListener('selectionchange', onSelectionChange)
        window.addEventListener('scroll', onScroll, true)
        window.addEventListener('resize', onScroll)
        return () => {
            document.removeEventListener('mouseup', update)
            document.removeEventListener('touchend', update)
            document.removeEventListener('keyup', onKeyUp)
            document.removeEventListener('selectionchange', onSelectionChange)
            window.removeEventListener('scroll', onScroll, true)
            window.removeEventListener('resize', onScroll)
            if (frame !== null) cancelAnimationFrame(frame)
        }
    }, [])

    /* ---------- Speak / stop ---------- */
    const stop = useCallback(() => {
        abortRef.current?.abort()
        abortRef.current = null
        stopSpeaking()
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel()
        }
        setBrowserSpeaking(false)
        setPreparing(false)
    }, [stopSpeaking])

    // Another voice (e.g. a question's explanation) is about to speak
    useEffect(() => {
        window.addEventListener(STOP_READ_ALOUD_EVENT, stop)
        return () => window.removeEventListener(STOP_READ_ALOUD_EVENT, stop)
    }, [stop])

    const speakWithBrowser = useCallback((text: string) => {
        if (!('speechSynthesis' in window)) return
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = 'en-US'
        utterance.onstart = () => setBrowserSpeaking(true)
        utterance.onend = () => setBrowserSpeaking(false)
        utterance.onerror = () => setBrowserSpeaking(false)
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(utterance)
    }, [])

    const speak = useCallback(
        async (rawText: string) => {
            stop()
            const text = cleanTextForTTS(rawText)
            if (!text) return

            if (engine === 'browser') {
                speakWithBrowser(text)
                return
            }

            const controller = new AbortController()
            abortRef.current = controller
            setPreparing(true)
            try {
                // First Listen downloads + initialises the voice (cached in OPFS afterwards);
                // later calls return at once, and concurrent calls share one download
                // (progress, "already on this device" and failures are shown by voiceSetupNotice)
                await ensurePiperReady(initialize, isReady, TTS_CONFIG)
                // Learner pressed Stop while the voice was loading: keep it loaded, but stay silent
                if (controller.signal.aborted) return
                // Sentence-by-sentence so the first sentence starts playing quickly
                await speakSentences(text, controller.signal)
            } catch (err) {
                if (controller.signal.aborted) return
                // Setup failed or the download was cancelled: use the browser voice for the
                // rest of this visit, so we don't re-download (or re-fail) on every click
                console.warn('[read-aloud] Piper unavailable, falling back to browser voice', err)
                setEngine('browser')
                speakWithBrowser(text)
            } finally {
                if (abortRef.current === controller) setPreparing(false)
            }
        },
        [engine, initialize, isReady, speakSentences, speakWithBrowser, stop]
    )

    // Feature turned off / leaving the student area (only then): stop speech first, so the
    // cancelled download below can't fall back to speaking, then stop any voice download.
    const stopRef = useRef(stop)
    stopRef.current = stop
    useEffect(
        () => () => {
            stopRef.current()
            cancelPiperDownload('feature-off')
        },
        []
    )

    /* ---------- UI ---------- */
    // Pill sits on the selection; while reading with no selection it docks bottom-right.
    const docked = !payload && busy
    const visible = Boolean(payload) || busy

    const pillPosition: React.CSSProperties = docked
        ? { right: 24, bottom: 24 }
        : payload
          ? {
                left: payload.anchor.x,
                top: payload.anchor.y,
                transform: `translate(-50%, ${payload.anchor.placement === 'above' ? 'calc(-100% - 10px)' : '10px'})`,
            }
          : {}

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    key={docked ? 'docked' : 'inline'}
                    {...{ [PILL_ATTR]: '' }}
                    className="fixed z-[58]"
                    style={pillPosition}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                >
                    <button
                        type="button"
                        // Keep the text selected when the pill is clicked
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => (busy ? stop() : payload && speak(payload.text))}
                        className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        aria-label={busy ? 'Stop reading aloud' : 'Read selected text aloud'}
                    >
                        {preparing && !speaking ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : speaking ? (
                            <Square className="h-3.5 w-3.5 fill-current" />
                        ) : (
                            <Volume2 className="h-4 w-4" />
                        )}
                        {preparing && !speaking
                            ? tts.ready || engine === 'browser'
                                ? 'Preparing…'
                                : downloadPct !== null
                                  ? `Downloading voice… ${downloadPct}%`
                                  : 'Loading voice…'
                            : speaking
                              ? 'Stop'
                              : 'Listen'}
                    </button>
                </motion.div>
            )}
        </AnimatePresence>
    )
}

export default SelectionReadAloud
