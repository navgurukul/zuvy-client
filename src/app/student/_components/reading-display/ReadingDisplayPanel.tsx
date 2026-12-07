'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, MotionConfig, motion, type Variants } from 'framer-motion'
import { X } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { useThemeStore } from '@/store/store'
import {
    DEFAULT_READING_SETTINGS,
    TEXT_SCALE_MAX,
    TEXT_SCALE_MIN,
    isDefaultReadingSettings,
    useReadingDisplayStore,
    type LineSpacing,
    type PageColour,
    type ReadingDisplaySettings,
    type ReadingFont,
} from '@/store/readingDisplayStore'
import { READING_FONTS, ensureReadingFontLoaded } from './fonts'

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

type QuickStart = {
    id: string
    title: string
    description: string
    patch?: Partial<ReadingDisplaySettings>
    comingSoon?: boolean
}

const QUICK_STARTS: QuickStart[] = [
    {
        id: 'easier',
        title: 'Easier reading',
        description: 'Clearer font, bigger text, more space',
        patch: { font: 'atkinson', textScale: 110, lineSpacing: 'roomy', wideSpacing: true },
    },
    {
        id: 'distractions',
        title: 'Fewer distractions',
        description: 'One part at a time, nothing extra',
        patch: { focusMode: true, reduceMotion: true },
    },
    {
        id: 'calmer',
        title: 'Calmer colours',
        description: 'Soft page colour, muted accents',
        patch: { pageColour: 'cream' },
    },
    {
        id: 'listen',
        title: 'Listen instead',
        description: 'Read aloud, voice commands, captions',
        patch: { readAloud: true, captions: true, voiceCommands: true },
    },
]

const FONT_OPTIONS: ReadingFont[] = ['standard', 'lexend', 'atkinson', 'opendyslexic']

const LINE_SPACING_OPTIONS: { value: LineSpacing; label: string }[] = [
    { value: 'standard', label: 'Standard' },
    { value: 'roomy', label: 'Roomy' },
    { value: 'extra', label: 'Extra' },
]

type PageSwatch = { value: PageColour | 'dim'; label: string; bg: string; fg: string }
const PAGE_SWATCHES: PageSwatch[] = [
    { value: 'white', label: 'White', bg: 'hsl(0 0% 100%)', fg: 'hsl(150 15% 15%)' },
    { value: 'cream', label: 'Cream', bg: 'hsl(40 70% 93%)', fg: 'hsl(150 15% 15%)' },
    { value: 'softBlue', label: 'Soft blue', bg: 'hsl(210 60% 93%)', fg: 'hsl(150 15% 15%)' },
    { value: 'softGreen', label: 'Soft green', bg: 'hsl(125 30% 91%)', fg: 'hsl(150 15% 15%)' },
    { value: 'dim', label: 'Dim', bg: 'hsl(0 0% 12%)', fg: 'hsl(30 30% 98%)' },
]

type ToggleKey = {
    [K in keyof ReadingDisplaySettings]: ReadingDisplaySettings[K] extends boolean ? K : never
}[keyof ReadingDisplaySettings]

type ToggleOption = { key: ToggleKey; title: string; description: string }

const FOCUS_TOGGLES: ToggleOption[] = [
    { key: 'focusMode', title: 'Focus mode', description: 'One part at a time, extras hidden' },
    { key: 'readingRuler', title: 'Reading ruler', description: 'Highlights the part you point at' },
    { key: 'reduceMotion', title: 'Reduce motion', description: 'No animations' },
    {
        key: 'shortSummaries',
        title: 'In short summaries',
        description: 'Summary first, tap words for meanings',
    },
]

const LISTEN_TOGGLES: ToggleOption[] = [
    { key: 'readAloud', title: 'Read aloud', description: 'Select any text to hear it read out' },
    // { key: 'captions', title: 'Captions and transcripts', description: 'On every video and recording' },
    // {
    //     key: 'voiceCommands',
    //     title: 'Voice commands',
    //     description: 'Push-to-talk: hold V or select the mic',
    // },
]

/* ------------------------------------------------------------------ */
/* Motion                                                              */
/* ------------------------------------------------------------------ */

const backdropVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.2, ease: 'easeOut' } },
    exit: { opacity: 0, transition: { duration: 0.2, ease: 'easeIn', delay: 0.05 } },
}

const panelVariants: Variants = {
    hidden: { x: '100%' },
    visible: {
        x: 0,
        transition: {
            type: 'spring',
            stiffness: 340,
            damping: 36,
            mass: 0.9,
            when: 'beforeChildren',
            staggerChildren: 0.045,
        },
    },
    exit: {
        x: '100%',
        transition: { type: 'tween', duration: 0.22, ease: [0.4, 0, 1, 1] },
    },
}

const sectionVariants: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
    exit: { opacity: 0 },
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

const SectionLabel = ({ children }: { children: ReactNode }) => (
    <p className="text-xs font-semibold tracking-[0.08em] uppercase text-muted-foreground mb-3">
        {children}
    </p>
)

const OptionButton = ({
    selected,
    onClick,
    children,
    className,
    style,
    disabled,
    onIntent,
}: {
    selected: boolean
    onClick: () => void
    children: ReactNode
    className?: string
    style?: React.CSSProperties
    disabled?: boolean
    /** Called when the learner is about to pick this option (hover / keyboard focus) */
    onIntent?: () => void
}) => (
    <motion.button
        type="button"
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
        onPointerEnter={onIntent}
        onFocus={onIntent}
        whileTap={disabled ? undefined : { scale: 0.97 }}
        style={style}
        className={cn(
            'rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            selected
                ? 'border-primary bg-primary-light text-foreground ring-1 ring-primary'
                : 'border-border bg-card hover:border-primary/50 hover:bg-muted/40',
            disabled && 'opacity-60 cursor-not-allowed hover:border-border hover:bg-card',
            className
        )}
    >
        {children}
    </motion.button>
)

const ToggleRow = ({
    option,
    checked,
    onChange,
}: {
    option: ToggleOption
    checked: boolean
    onChange: (value: boolean) => void
}) => {
    const id = `rd-toggle-${option.key}`
    return (
        <div className="flex items-center justify-between gap-4">
            <label htmlFor={id} className="cursor-pointer">
                <span className="block text-sm font-medium text-foreground">{option.title}</span>
                <span className="block text-xs text-muted-foreground">{option.description}</span>
            </label>
            <Switch id={id} checked={checked} onCheckedChange={onChange} />
        </div>
    )
}

/* ------------------------------------------------------------------ */
/* Trigger button                                                      */
/* ------------------------------------------------------------------ */

export const ReadingDisplayButton = () => {
    const isOpen = useReadingDisplayStore((s) => s.isPanelOpen)
    const setPanelOpen = useReadingDisplayStore((s) => s.setPanelOpen)

    return (
        <motion.button
            type="button"
            onClick={() => setPanelOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-controls="reading-display-panel"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            className="inline-flex items-center gap-1.5 h-9 rounded-full border-2 border-primary px-3 sm:px-4 text-sm font-semibold text-foreground bg-background hover:bg-primary-light transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
            <span className="font-bold" aria-hidden>
                Aa
            </span>
            <span className="hidden sm:inline">Reading &amp; display</span>
            <span className="sr-only sm:hidden">Reading and display settings</span>
        </motion.button>
    )
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

const ReadingDisplayPanel = () => {
    const [mounted, setMounted] = useState(false)
    const closeButtonRef = useRef<HTMLButtonElement>(null)
    const lastFocusedRef = useRef<HTMLElement | null>(null)

    const store = useReadingDisplayStore()
    const { isPanelOpen, setPanelOpen, update } = store
    const { isDark, setTheme } = useThemeStore()

    useEffect(() => setMounted(true), [])

    // Focus handling + Escape to close
    useEffect(() => {
        if (!isPanelOpen) return
        lastFocusedRef.current = document.activeElement as HTMLElement | null
        const t = window.setTimeout(() => closeButtonRef.current?.focus(), 50)
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setPanelOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => {
            window.clearTimeout(t)
            window.removeEventListener('keydown', onKey)
            lastFocusedRef.current?.focus?.()
        }
    }, [isPanelOpen, setPanelOpen])

    const close = () => setPanelOpen(false)

    const isQuickStartActive = (qs: QuickStart) => {
        if (!qs.patch) return false
        const matches = (Object.keys(qs.patch) as (keyof ReadingDisplaySettings)[]).every(
            (k) => store[k] === qs.patch![k]
        )
        // "Calmer colours" only counts in light mode
        return qs.id === 'calmer' ? matches && !isDark : matches
    }

    const toggleQuickStart = (qs: QuickStart) => {
        if (!qs.patch) return
        if (isQuickStartActive(qs)) {
            const resetPatch = Object.fromEntries(
                Object.keys(qs.patch).map((k) => [
                    k,
                    DEFAULT_READING_SETTINGS[k as keyof ReadingDisplaySettings],
                ])
            ) as Partial<ReadingDisplaySettings>
            update(resetPatch)
        } else {
            update(qs.patch)
            if (qs.patch.pageColour && isDark) setTheme(false)
        }
    }

    const selectPageColour = (value: PageSwatch['value']) => {
        if (value === 'dim') {
            setTheme(true)
            return
        }
        update({ pageColour: value })
        if (isDark) setTheme(false)
    }

    const isSwatchSelected = (value: PageSwatch['value']) =>
        value === 'dim' ? isDark : !isDark && store.pageColour === value

    // "Dim" uses the dark theme, so it counts as a custom setting too
    const isStandard = isDefaultReadingSettings(store) && !isDark

    if (!mounted) return null

    return createPortal(
        <MotionConfig reducedMotion={store.reduceMotion ? 'always' : 'user'}>
            <AnimatePresence>
                {isPanelOpen && (
                    <>
                        <motion.div
                            key="rd-backdrop"
                            className="fixed inset-0 z-[60] bg-black/20 backdrop-blur-[1px]"
                            variants={backdropVariants}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            onClick={close}
                            aria-hidden
                        />

                        <motion.aside
                            key="rd-panel"
                            id="reading-display-panel"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="reading-display-title"
                            className="fixed right-0 top-0 z-[61] h-[100dvh] w-full sm:w-[440px] bg-background border-l border-border shadow-2xl flex flex-col"
                            variants={panelVariants}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                        >
                            {/* Header */}
                            <motion.div
                                variants={sectionVariants}
                                className="flex items-start justify-between gap-4 px-6 pt-6 pb-4"
                            >
                                <div>
                                    <h2
                                        id="reading-display-title"
                                        className="text-xl font-bold text-left text-foreground"
                                    >
                                        Reading &amp; display
                                    </h2>
                                    <p className="mt-1 text-left text-sm text-muted-foreground">
                                        Changes apply to every page straight away and are saved
                                        to your account.
                                    </p>
                                </div>
                                <motion.button
                                    ref={closeButtonRef}
                                    type="button"
                                    onClick={close}
                                    whileHover={{ rotate: 90 }}
                                    whileTap={{ scale: 0.9 }}
                                    transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                                    className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    aria-label="Close reading and display settings"
                                >
                                    <X className="h-5 w-5" />
                                </motion.button>
                            </motion.div>

                            {/* Body */}
                            <div className="flex-1  overflow-y-auto px-6 pb-8">
                                {/* Quick start */}
                                <motion.section variants={sectionVariants} className="pb-6 text-left">
                                    <SectionLabel>Quick start · pick any</SectionLabel>
                                    <div className="grid grid-cols-2 gap-3">
                                        {QUICK_STARTS.map((qs) => (
                                            <OptionButton
                                                key={qs.id}
                                                selected={isQuickStartActive(qs)}
                                                onClick={() => toggleQuickStart(qs)}
                                                disabled={qs.comingSoon}
                                                className="p-3 "
                                            >
                                                <span className="flex flex-col items-start gap-1.5 text-smgap-2">
                                                    <span className="text-sm font-semibold text-foreground">
                                                        {qs.title}
                                                    </span>
                                                    {qs.comingSoon && (
                                                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                                            Soon
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="mt-1 block text-xs text-muted-foreground">
                                                    {qs.description}
                                                </span>
                                            </OptionButton>
                                        ))}
                                    </div>
                                </motion.section>

                                <div className="border-t border-border" />

                                {/* Text */}
                                <motion.section variants={sectionVariants} className="py-6 text-left  space-y-5">
                                    <SectionLabel>Text</SectionLabel>

                                    <div>
                                        <p className="text-sm font-medium text-foreground mb-2">Font</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            {FONT_OPTIONS.map((font) => (
                                                <OptionButton
                                                    key={font}
                                                    selected={store.font === font}
                                                    onClick={() => update({ font })}
                                                    // Fetch a font only when the learner shows interest in it,
                                                    // so its button previews in that typeface (deduped per font)
                                                    onIntent={() => ensureReadingFontLoaded(font)}
                                                    className="px-3 py-2.5 text-sm"
                                                    style={
                                                        READING_FONTS[font].family
                                                            ? { fontFamily: `${READING_FONTS[font].family}` }
                                                            : undefined
                                                    }
                                                >
                                                    {READING_FONTS[font].label}
                                                </OptionButton>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium text-foreground text-left">Text size</p>
                                        <div className="flex items-center gap-1">
                                            <OptionButton
                                                selected={false}
                                                onClick={store.decreaseTextSize}
                                                disabled={store.textScale <= TEXT_SCALE_MIN}
                                                className="h-9 w-10 text-center text-sm font-semibold"
                                            >
                                                <span aria-hidden>A−</span>
                                                <span className="sr-only">Decrease text size</span>
                                            </OptionButton>
                                            <motion.span
                                                key={store.textScale}
                                                initial={{ opacity: 0, y: -4 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                className="w-14 text-center text-sm font-semibold text-foreground tabular-nums"
                                                aria-live="polite"
                                            >
                                                {store.textScale}%
                                            </motion.span>
                                            <OptionButton
                                                selected={false}
                                                onClick={store.increaseTextSize}
                                                disabled={store.textScale >= TEXT_SCALE_MAX}
                                                className="h-9 w-10 text-center text-sm font-semibold"
                                            >
                                                <span aria-hidden>A+</span>
                                                <span className="sr-only">Increase text size</span>
                                            </OptionButton>
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-sm font-medium text-foreground mb-2">
                                            Line spacing
                                        </p>
                                        <div className="grid grid-cols-3 gap-2">
                                            {LINE_SPACING_OPTIONS.map((opt) => (
                                                <OptionButton
                                                    key={opt.value}
                                                    selected={store.lineSpacing === opt.value}
                                                    onClick={() => update({ lineSpacing: opt.value })}
                                                    className="py-2.5 text-center text-sm"
                                                >
                                                    {opt.label}
                                                </OptionButton>
                                            ))}
                                        </div>
                                    </div>

                                    <label className="flex items-center justify-between gap-4 cursor-pointer">
                                        <span className="text-sm font-medium text-foreground">
                                            Wider letter and word spacing
                                        </span>
                                        <Switch
                                            checked={store.wideSpacing}
                                            onCheckedChange={(v) => update({ wideSpacing: v })}
                                        />
                                    </label>
                                </motion.section>

                                <div className="border-t border-border" />

                                {/* Page colour */}
                                <motion.section variants={sectionVariants} className="py-6 text-left">
                                    <SectionLabel>Page colour</SectionLabel>
                                    <div className="grid grid-cols-5 gap-2">
                                        {PAGE_SWATCHES.map((swatch) => (
                                            <OptionButton
                                                key={swatch.value}
                                                selected={isSwatchSelected(swatch.value)}
                                                onClick={() => selectPageColour(swatch.value)}
                                                className="flex flex-col items-center gap-1.5 px-1 py-2"
                                            >
                                                <span
                                                    className="flex h-9 w-full max-w-[44px] items-center justify-center rounded-md border border-border text-sm font-bold"
                                                    style={{ background: swatch.bg, color: swatch.fg }}
                                                    aria-hidden
                                                >
                                                    Aa
                                                </span>
                                                <span className="text-xs text-foreground whitespace-nowrap">
                                                    {swatch.label}
                                                </span>
                                            </OptionButton>
                                        ))}
                                    </div>
                                </motion.section>

                                <div className="border-t border-border" />

                                {/* Focus */}
                                {/* <motion.section variants={sectionVariants} className="py-6 text-left space-y-5">
                                    <SectionLabel>Focus</SectionLabel>
                                    {FOCUS_TOGGLES.map((opt) => (
                                        <ToggleRow
                                            key={opt.key}
                                            option={opt}
                                            checked={store[opt.key]}
                                            onChange={(v) => update({ [opt.key]: v })}
                                        />
                                    ))}
                                </motion.section> */}

                                <div className="border-t border-border" />

                                {/* Listen and speak */}
                                <motion.section variants={sectionVariants} className="py-6 text-left space-y-5">
                                    <SectionLabel>Listen and speak</SectionLabel>
                                    {LISTEN_TOGGLES.map((opt) => (
                                        <ToggleRow
                                            key={opt.key}
                                            option={opt}
                                            checked={store[opt.key]}
                                            onChange={(v) => update({ [opt.key]: v })}
                                        />
                                    ))}
                                </motion.section>
                            </div>

                            {/* Footer */}
                            <motion.div
                                variants={sectionVariants}
                                className="flex items-center justify-between gap-4 border-t border-border bg-background px-6 py-4"
                            >
                                <motion.button
                                    type="button"
                                    onClick={() => {
                                        store.reset()
                                        if (isDark) setTheme(false)
                                    }}
                                    disabled={isStandard}
                                    whileTap={isStandard ? undefined : { scale: 0.97 }}
                                    className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                >
                                    Reset to standard
                                </motion.button>
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.span
                                        key={isStandard ? 'standard' : 'custom'}
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -4 }}
                                        transition={{ duration: 0.15 }}
                                        className="text-sm text-muted-foreground"
                                    >
                                        {isStandard ? 'Standard' : 'Custom'}
                                    </motion.span>
                                </AnimatePresence>
                            </motion.div>
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>
        </MotionConfig>,
        document.body
    )
}

export default ReadingDisplayPanel
