/**
 * Piper speech as audio clips, for players that need to seek. Same voice, download and
 * notices as SelectionReadAloud. Import it dynamically, after loadOrt().
 */
import { TTSLogic, cleanTextForTTS, type SynthesisResult } from 'speech-to-speech/tts'
import { TTS_CONFIG, ensurePiperReady, subscribePiperStatus } from './piperInit'
// Side effect: shows toasts for voice download / saved-voice / failure (see the module)
import './voiceSetupNotice'

const tts = new TTSLogic(TTS_CONFIG)
let queue: Promise<unknown> = Promise.resolve()

/**
 * One clip per sentence, generated in order so the first is ready quickly. A failure (or an
 * abort) also rejects every clip after it, so setup isn't retried once per sentence.
 */
export const synthesizeAll = (
    sentences: string[],
    signal: AbortSignal,
    onDownload: (percent: number | null) => void
): Promise<SynthesisResult>[] => {
    const setUp = async () => {
        signal.throwIfAborted()
        const unsubscribe = subscribePiperStatus((s) =>
            onDownload(s.phase === 'downloading' && s.total ? Math.floor((s.loaded / s.total) * 100) : null)
        )
        try {
            await ensurePiperReady(() => tts.initialize(), () => tts.isReady(), TTS_CONFIG)
        } finally {
            unsubscribe()
        }
    }
    // The Piper session is shared: let the previous batch finish its sentence first
    let previous: Promise<unknown> = queue.then(setUp, setUp)
    const clips = sentences.map((sentence) => {
        const clip = previous.then(() => {
            signal.throwIfAborted()
            // Cleaning drops tags, so a sentence that is only "<App />" would become empty
            return tts.synthesize(cleanTextForTTS(sentence) || sentence)
        })
        clip.catch(() => undefined) // the player handles it when it reaches this clip
        previous = clip
        return clip
    })
    queue = previous
    return clips
}
