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
import { ensurePiperReady } from './piperInit'

const VOICE_ID = 'en_US-hfc_female-medium'
const TTS_CONFIG = { voiceId: VOICE_ID, autoPlay: true, enableWasmCache: true }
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
    const abortRef = useRef<AbortController | null>(null)

    // NOTE: useTextToSpeech() returns a new object every render — only depend on its
    // individual (memoised) functions, never on `tts` itself, or callbacks/effects
    // re-run on every render and cancel the speech they just started.
    const { initialize, isReady, speakSentences, stopSpeaking } = tts

    const speaking = engine === 'piper' ? tts.isPlaying : browserSpeaking
    const busy = preparing || speaking

    /* ---------- Load the Piper voice once the learner turns Read aloud on ---------- */
    useEffect(() => {
        let cancelled = false
        ensurePiperReady(initialize, isReady, TTS_CONFIG).catch(
            (err) => {
                if (cancelled) return
                console.warn('[read-aloud] Piper TTS unavailable, using browser voice', err)
                setEngine('browser')
            }
        )
        return () => {
            cancelled = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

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
        const onScroll = () => setPayload((p) => (p ? getSelectionPayload() : p))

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
                // Waits for the preload already in flight instead of starting a second download
                await ensurePiperReady(initialize, isReady, TTS_CONFIG)
                // Sentence-by-sentence so the first sentence starts playing quickly
                await speakSentences(text, controller.signal)
            } catch (err) {
                if (controller.signal.aborted) return
                console.warn('[read-aloud] Piper failed, falling back to browser voice', err)
                setEngine('browser')
                speakWithBrowser(text)
            } finally {
                if (abortRef.current === controller) setPreparing(false)
            }
        },
        [engine, initialize, isReady, speakSentences, speakWithBrowser, stop]
    )

    // Stop any speech when the feature is turned off / component unmounts (only then)
    const stopRef = useRef(stop)
    stopRef.current = stop
    useEffect(() => () => stopRef.current(), [])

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
