'use client'

import { useEffect, useRef } from 'react'
import {
    DEFAULT_READING_SETTINGS,
    TEXT_SCALE_MAX,
    TEXT_SCALE_MIN,
    useReadingDisplayStore,
    type LineSpacing,
    type PageColour,
    type ReadingDisplaySettings as StoreSettings,
    type ReadingFont,
} from '@/store/readingDisplayStore'
import {
    useReadingDisplaySettings,
    type ReadingDisplaySettings as ApiSettings,
    type ReadingDisplaySettingsPayload,
} from '@/hooks/useReadingDisplaySettings'
import { useUpdateReadingDisplaySettings } from '@/hooks/useUpdateReadingDisplaySettings'
import { READING_FONTS, ensureReadingFontLoaded } from './fonts'
import ReadingRuler from './ReadingRuler'
import dynamic from 'next/dynamic'
import { loadOrt } from './loadOrt'

// Browser-only (Web Audio + WASM); keep it out of SSR and out of the main bundle
// ORT must be on `window` before speech-to-speech is evaluated (it's a webpack external).
const SelectionReadAloud = dynamic(
    () =>
        loadOrt()
            .catch((err) => console.warn('[read-aloud] onnxruntime-web failed to load', err))
            .then(() => import('./SelectionReadAloud')),
    { ssr: false }
)

const LEGACY_STORAGE_KEY = 'zuvy-reading-display'
// Coalesces rapid changes (e.g. clicking A+ several times) into a single POST
const SAVE_DEBOUNCE_MS = 400

const LINE_SPACINGS: LineSpacing[] = ['standard', 'roomy', 'extra']
// Store value → API value (the API uses snake_case)
const FONT_TO_API: Record<ReadingFont, string> = {
    standard: 'standard',
    lexend: 'lexend',
    atkinson: 'atkinson_hyperlegible',
    opendyslexic: 'open_dyslexic',
}
const fontFromApi = (value: unknown): ReadingFont => {
    const match = (Object.keys(FONT_TO_API) as ReadingFont[]).find((k) => FONT_TO_API[k] === value)
    return match ?? DEFAULT_READING_SETTINGS.font
}

const PAGE_COLOUR_TO_API: Record<PageColour, string> = {
    white: 'white',
    cream: 'cream',
    softBlue: 'soft_blue',
    softGreen: 'soft_green',
}
// API value → store value. 'dim' is the dark theme, which is stored separately, so the page stays white.
const pageColourFromApi = (value: unknown): PageColour => {
    const match = (Object.keys(PAGE_COLOUR_TO_API) as PageColour[]).find(
        (k) => PAGE_COLOUR_TO_API[k] === value
    )
    return match ?? DEFAULT_READING_SETTINGS.pageColour
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback

/** API response → store fields (unknown values fall back to the defaults). */
const fromApi = (data: ApiSettings): Partial<StoreSettings> => {
    const size = Number(data.textSize)
    return {
        font: fontFromApi(data.font),
        textScale: Number.isFinite(size)
            ? Math.min(TEXT_SCALE_MAX, Math.max(TEXT_SCALE_MIN, size))
            : DEFAULT_READING_SETTINGS.textScale,
        lineSpacing: pick(data.lineSpacing, LINE_SPACINGS, DEFAULT_READING_SETTINGS.lineSpacing),
        wideSpacing: Boolean(data.widerSpacing),
        pageColour: pageColourFromApi(data.pageColor),
        readAloud: Boolean(data.readAloud),
    }
}

/** Store fields → POST payload. */
const toPayload = (s: StoreSettings): ReadingDisplaySettingsPayload => ({
    font: FONT_TO_API[s.font],
    textSize: s.textScale,
    lineSpacing: s.lineSpacing,
    widerSpacing: s.wideSpacing,
    pageColor: PAGE_COLOUR_TO_API[s.pageColour],
    readAloud: s.readAloud,
})

/**
 * Loads the learner's Reading & display preferences from their account, saves
 * changes back, and applies them to <html> as data attributes / CSS variables.
 * The actual styling lives in globals.css.
 */
const ReadingDisplayApplier = () => {
    // Fetched once per page load: this component lives in the student layout, which
    // stays mounted across student route changes.
    const { settings: serverSettings } = useReadingDisplaySettings()
    const { updateReadingDisplaySettings } = useUpdateReadingDisplaySettings()

    // JSON of the payload the server last confirmed; saving is off until the GET succeeds,
    // so defaults never overwrite the learner's saved settings.
    const lastSavedRef = useRef<string | null>(null)

    // Settings used to live in localStorage; drop the stale copy
    useEffect(() => {
        try {
            localStorage.removeItem(LEGACY_STORAGE_KEY)
        } catch {
            // storage unavailable — nothing to clean up
        }
    }, [])

    // Server → store (initial load only; after that the store is the source of truth)
    useEffect(() => {
        if (!serverSettings) return
        useReadingDisplayStore.getState().update(fromApi(serverSettings))
        lastSavedRef.current = JSON.stringify(toPayload(useReadingDisplayStore.getState()))
    }, [serverSettings])

    // Store → server: debounced, one POST at a time, latest state wins. A successful
    // POST means the server holds exactly what we sent, so there is no re-fetch.
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | null = null
        let pending: ReadingDisplaySettingsPayload | null = null
        let inFlight = false

        const flush = async () => {
            timer = null
            if (inFlight || !pending) return
            const payload = pending
            pending = null
            const json = JSON.stringify(payload)
            if (json === lastSavedRef.current) return

            inFlight = true
            try {
                await updateReadingDisplaySettings(payload)
                lastSavedRef.current = json
            } catch {
                // Already logged by the hook; the next change retries with the full state
            } finally {
                inFlight = false
            }
            // Changes made while that POST was in flight (unless a debounce is still pending)
            if (pending && !timer) flush()
        }

        const unsubscribe = useReadingDisplayStore.subscribe((state) => {
            if (lastSavedRef.current === null) return
            pending = toPayload(state)
            if (timer) clearTimeout(timer)
            timer = setTimeout(flush, SAVE_DEBOUNCE_MS)
        })

        return () => {
            unsubscribe()
            // Leaving the student area: don't drop a change still waiting on the debounce
            if (timer) {
                clearTimeout(timer)
                flush()
            }
        }
    }, [updateReadingDisplaySettings])

    const font = useReadingDisplayStore((s) => s.font)
    const textScale = useReadingDisplayStore((s) => s.textScale)
    const lineSpacing = useReadingDisplayStore((s) => s.lineSpacing)
    const wideSpacing = useReadingDisplayStore((s) => s.wideSpacing)
    const pageColour = useReadingDisplayStore((s) => s.pageColour)
    const reduceMotion = useReadingDisplayStore((s) => s.reduceMotion)
    const readingRuler = useReadingDisplayStore((s) => s.readingRuler)
    const focusMode = useReadingDisplayStore((s) => s.focusMode)
    const shortSummaries = useReadingDisplayStore((s) => s.shortSummaries)
    const readAloud = useReadingDisplayStore((s) => s.readAloud)
    const captions = useReadingDisplayStore((s) => s.captions)
    const voiceCommands = useReadingDisplayStore((s) => s.voiceCommands)

    useEffect(() => {
        const root = document.documentElement
        const setAttr = (name: string, value: string | null) => {
            if (value === null) root.removeAttribute(name)
            else root.setAttribute(name, value)
        }

        const family = READING_FONTS[font].family
        if (family) {
            ensureReadingFontLoaded(font)
            root.style.setProperty('--rd-font-family', family)
        } else {
            root.style.removeProperty('--rd-font-family')
        }
        setAttr('data-rd-font', family ? font : null)

        if (textScale !== 100) {
            root.style.setProperty('--rd-text-scale', String(textScale / 100))
        } else {
            root.style.removeProperty('--rd-text-scale')
        }
        setAttr('data-rd-scale', textScale !== 100 ? String(textScale) : null)

        setAttr('data-rd-line', lineSpacing !== 'standard' ? lineSpacing : null)
        setAttr('data-rd-wide', wideSpacing ? 'true' : null)
        setAttr('data-rd-page', pageColour !== 'white' ? pageColour : null)
        setAttr('data-rd-motion', reduceMotion ? 'reduce' : null)
        // Flags for feature-level components to read (e.g. hide extras, show speaker buttons)
        setAttr('data-rd-focus', focusMode ? 'true' : null)
        setAttr('data-rd-summaries', shortSummaries ? 'true' : null)
        setAttr('data-rd-read-aloud', readAloud ? 'true' : null)
        setAttr('data-rd-captions', captions ? 'true' : null)
        setAttr('data-rd-voice', voiceCommands ? 'true' : null)
    }, [
        font,
        textScale,
        lineSpacing,
        wideSpacing,
        pageColour,
        reduceMotion,
        focusMode,
        shortSummaries,
        readAloud,
        captions,
        voiceCommands,
    ])

    // Clear everything when leaving the student area
    useEffect(() => {
        return () => {
            const root = document.documentElement
            ;['data-rd-font', 'data-rd-scale', 'data-rd-line', 'data-rd-wide', 'data-rd-page', 'data-rd-motion',
              'data-rd-focus', 'data-rd-summaries', 'data-rd-read-aloud', 'data-rd-captions', 'data-rd-voice'].forEach(
                (a) => root.removeAttribute(a)
            )
            root.style.removeProperty('--rd-font-family')
            root.style.removeProperty('--rd-text-scale')
        }
    }, [])

    return (
        <>
            {readingRuler && <ReadingRuler />}
            {readAloud && <SelectionReadAloud />}
        </>
    )
}

export default ReadingDisplayApplier
