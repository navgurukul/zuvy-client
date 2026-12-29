'use client'

import { useEffect, useRef, useState } from 'react'
import type { SynthesisResult } from 'speech-to-speech/tts'
import { loadOrt } from './loadOrt'

/** Tells SelectionReadAloud to stop, so two voices never overlap */
export const STOP_READ_ALOUD_EVENT = 'zuvy:stop-read-aloud'
/** Sizes a sentence on the timeline until its audio exists */
const CHARS_PER_SECOND = 15

/** Splits after . ! ? ; or a new line. Each part has a word to say, and together they are the whole text. */
export const splitSentences = (text: string): string[] =>
    text.match(/[\s\S]*?\w[\s\S]*?(?:[.!?;]\s+|\n\s*|$)(?:\W*$)?/g) ?? [text]

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

/** The sentence at `time`, and how far into it (0–1) */
const locate = (durations: number[], time: number) => {
    let index = 0
    while (index < durations.length && time >= durations[index]) time -= durations[index++]
    return { index, fraction: index < durations.length ? time / durations[index] : 0 }
}

/** Resolves when the clip ends */
const playClip = (audio: HTMLAudioElement, blob: Blob, fraction: number, onProgress: (fraction: number) => void) =>
    new Promise<void>((resolve, reject) => {
        URL.revokeObjectURL(audio.src)
        audio.ontimeupdate = null
        audio.onloadedmetadata = () => {
            audio.currentTime = fraction * audio.duration
            audio.ontimeupdate = () => onProgress(audio.currentTime / audio.duration)
        }
        audio.onended = () => resolve()
        audio.onerror = () => reject(audio.error)
        audio.src = URL.createObjectURL(blob)
        audio.play().catch(reject)
    })

// Chrome can garbage-collect an utterance mid-speech and then never fire onend
let utterance: SpeechSynthesisUtterance | null = null

const speakWithBrowser = (sentence: string, fraction: number, onProgress: (fraction: number) => void) =>
    new Promise<void>((resolve) => {
        if (!('speechSynthesis' in window)) return resolve()
        const from = sentence.lastIndexOf(' ', fraction * sentence.length) + 1
        utterance = new SpeechSynthesisUtterance(sentence.slice(from))
        utterance.lang = 'en-US'
        utterance.onstart = () => onProgress(from / sentence.length)
        utterance.onboundary = (e) => onProgress((from + e.charIndex) / sentence.length)
        utterance.onend = utterance.onerror = () => resolve()
        window.speechSynthesis.speak(utterance)
    })

// As in SelectionReadAloud: after a failed or cancelled setup, use the browser voice for the rest of the visit
let piperFailed = false

/**
 * Reads `text` with the read-aloud voice, with play, pause and seek. Nothing loads until the first play.
 * `text` is read once; give the component a new key for a new text.
 */
export function useSentencePlayer(text: string) {
    const [sentences] = useState(() => splitSentences(text))
    const [durations, setDurations] = useState(() => sentences.map((s) => s.length / CHARS_PER_SECOND))
    const [time, setTime] = useState(0)
    const [state, setState] = useState<'paused' | 'loading' | 'playing'>('paused')
    const [downloadPct, setDownloadPct] = useState<number | null>(null)

    const latestDurations = useRef(durations)
    const audio = useRef<HTMLAudioElement | null>(null)
    const clips = useRef<Promise<Promise<SynthesisResult>[]> | null>(null)
    const abort = useRef(new AbortController())
    // Bumped by every play, pause and seek; a playback loop stops once it isn't the latest
    const run = useRef(0)

    const halt = () => {
        run.current++
        audio.current?.pause()
        if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }

    useEffect(() => {
        const controller = new AbortController()
        abort.current = controller
        return () => {
            controller.abort()
            halt()
            if (audio.current) URL.revokeObjectURL(audio.current.src)
        }
    }, [])

    const loadClips = async () => {
        await loadOrt()
        const { synthesizeAll } = await import('./piperVoice')
        const all = synthesizeAll(sentences, abort.current.signal, setDownloadPct)
        all.forEach((clip, i) =>
            clip.then(
                ({ duration }) => {
                    latestDurations.current = latestDurations.current.map((d, j) => (j === i ? duration : d))
                    setDurations(latestDurations.current)
                },
                () => undefined
            )
        )
        return all
    }

    const playFrom = async (from: number) => {
        halt()
        const id = run.current
        const live = () => run.current === id
        window.dispatchEvent(new Event(STOP_READ_ALOUD_EVENT))
        if (!audio.current) {
            audio.current = new Audio()
            // Safari only lets it play later, without a click, if it was loaded during one
            audio.current.load()
        }
        setTime(from)
        const start = locate(latestDurations.current, from)

        for (let i = start.index; i < sentences.length; i++) {
            const fraction = i === start.index ? start.fraction : 0
            const onProgress = (f: number) => {
                if (live()) setTime(sum(latestDurations.current.slice(0, i)) + f * latestDurations.current[i])
            }
            if (!piperFailed) {
                setState('loading')
                try {
                    clips.current ??= loadClips()
                    const { audioBlob } = await (await clips.current)[i]
                    if (!live()) return
                    setState('playing')
                    await playClip(audio.current, audioBlob, fraction, onProgress)
                    if (!live()) return
                    continue
                } catch (err) {
                    if (!live()) return
                    // The browser wants another click before it plays sound
                    if (err instanceof DOMException && err.name === 'NotAllowedError') return setState('paused')
                    console.warn('[explanation] Piper unavailable, falling back to browser voice', err)
                    piperFailed = true
                }
            }
            setState('playing')
            await speakWithBrowser(sentences[i], fraction, onProgress)
            if (!live()) return
        }
        setTime(sum(latestDurations.current))
        setState('paused')
    }

    const total = sum(durations)
    return {
        sentences,
        /** The sentence being read, or -1 */
        current: state === 'paused' ? -1 : locate(durations, time).index,
        time,
        /** Seconds; an estimate until every sentence has its audio */
        total,
        state,
        /** 0–100 while the voice downloads (first use only) */
        downloadPct,
        toggle: () => {
            if (state === 'paused') return void playFrom(time >= total ? 0 : time)
            halt()
            setState('paused')
        },
        seek: (to: number) => (state === 'paused' ? setTime(to) : void playFrom(to)),
    }
}
