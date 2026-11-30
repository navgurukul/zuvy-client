'use client'

import { useEffect } from 'react'
import { useReadingDisplayStore } from '@/store/readingDisplayStore'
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

/**
 * Applies the learner's Reading & display preferences to <html> as data
 * attributes / CSS variables. The actual styling lives in globals.css.
 */
const ReadingDisplayApplier = () => {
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
