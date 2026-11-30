'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ReadingFont = 'standard' | 'lexend' | 'atkinson' | 'opendyslexic'
export type LineSpacing = 'standard' | 'roomy' | 'extra'
export type PageColour = 'white' | 'cream' | 'softBlue' | 'softGreen'

export const TEXT_SCALE_MIN = 90
export const TEXT_SCALE_MAX = 150
export const TEXT_SCALE_STEP = 10

export type ReadingDisplaySettings = {
    font: ReadingFont
    textScale: number
    lineSpacing: LineSpacing
    wideSpacing: boolean
    pageColour: PageColour
    // Focus
    focusMode: boolean
    readingRuler: boolean
    reduceMotion: boolean
    shortSummaries: boolean
    // Listen and speak
    readAloud: boolean
    captions: boolean
    voiceCommands: boolean
}

export const DEFAULT_READING_SETTINGS: ReadingDisplaySettings = {
    font: 'standard',
    textScale: 100,
    lineSpacing: 'standard',
    wideSpacing: false,
    pageColour: 'white',
    focusMode: false,
    readingRuler: false,
    reduceMotion: false,
    shortSummaries: false,
    readAloud: false,
    captions: false,
    voiceCommands: false,
}

export const isDefaultReadingSettings = (s: ReadingDisplaySettings) =>
    (Object.keys(DEFAULT_READING_SETTINGS) as (keyof ReadingDisplaySettings)[]).every(
        (k) => s[k] === DEFAULT_READING_SETTINGS[k]
    )

type ReadingDisplayStore = ReadingDisplaySettings & {
    isPanelOpen: boolean
    setPanelOpen: (open: boolean) => void
    update: (patch: Partial<ReadingDisplaySettings>) => void
    increaseTextSize: () => void
    decreaseTextSize: () => void
    reset: () => void
}

export const useReadingDisplayStore = create<ReadingDisplayStore>()(
    persist(
        (set, get) => ({
            ...DEFAULT_READING_SETTINGS,
            isPanelOpen: false,
            setPanelOpen: (open) => set({ isPanelOpen: open }),
            update: (patch) => set(patch),
            increaseTextSize: () =>
                set({
                    textScale: Math.min(TEXT_SCALE_MAX, get().textScale + TEXT_SCALE_STEP),
                }),
            decreaseTextSize: () =>
                set({
                    textScale: Math.max(TEXT_SCALE_MIN, get().textScale - TEXT_SCALE_STEP),
                }),
            reset: () => set(DEFAULT_READING_SETTINGS),
        }),
        {
            name: 'zuvy-reading-display',
            // Don't persist the open/closed state of the panel
            partialize: ({ isPanelOpen, setPanelOpen, update, increaseTextSize, decreaseTextSize, reset, ...settings }) =>
                settings,
        }
    )
)
