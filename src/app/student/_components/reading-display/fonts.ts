import type { ReadingFont } from '@/store/readingDisplayStore'

export const READING_FONTS: Record<
    ReadingFont,
    { label: string; family: string | null; href: string | null }
> = {
    standard: { label: 'Standard', family: null, href: null },
    lexend: {
        label: 'Lexend',
        family: "'Lexend', sans-serif",
        href: 'https://fonts.googleapis.com/css2?family=Lexend:wght@300..700&display=swap',
    },
    atkinson: {
        label: 'Atkinson Hyperlegible',
        family: "'Atkinson Hyperlegible', sans-serif",
        href: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap',
    },
    opendyslexic: {
        label: 'OpenDyslexic',
        family: "'OpenDyslexic', sans-serif",
        href: 'https://fonts.cdnfonts.com/css/opendyslexic',
    },
}

/** Lazily injects the stylesheet for a reading font (only once per font). */
export const ensureReadingFontLoaded = (font: ReadingFont) => {
    if (typeof document === 'undefined') return
    const { href } = READING_FONTS[font]
    if (!href) return
    const id = `rd-font-${font}`
    if (document.getElementById(id)) return
    const link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href = href
    document.head.appendChild(link)
}
