import type { TextToSpeechInitConfig } from 'speech-to-speech'
import { resetVoiceCache } from 'speech-to-speech/tts'
import { TtsSession } from '@realtimex/piper-tts-web'

/**
 * Works around two problems in speech-to-speech@1.0.8 / @realtimex/piper-tts-web@1.1.1:
 *
 * 1. piper-tts-web's `download()` does not await `writeBlob()`. It resolves as soon
 *    as the network fetch is done while the 63 MB OPFS write is still in flight, so
 *    the session immediately reads back a 0-byte model → ONNX "No graph was found
 *    in the protobuf". If the tab closes mid-write, the empty file stays in OPFS and
 *    every later load says "Voice found in cache" and fails again.
 *    → We download + persist the voice files ourselves (awaited, size-checked) before
 *      calling initialize(), so the library sees them as cached and skips its download.
 *
 * 2. `initialize()` isn't safe to run concurrently, and TtsSession is a singleton that
 *    keeps a failed session forever.
 *    → Serialise all initialise calls, and on a corrupt-model error wipe storage,
 *      reset the singleton, re-download and try once more.
 *
 * Remove this once the upstream package awaits writeBlob().
 */

const HF_BASE = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main'
// Same paths as piper-tts-web's PATH_MAP (it stores files under OPFS "piper/<file name>")
const VOICE_PATHS: Record<string, string> = {
    'en_US-hfc_female-medium': 'en/en_US/hfc_female/medium/en_US-hfc_female-medium.onnx',
    'en_US-lessac-medium': 'en/en_US/lessac/medium/en_US-lessac-medium.onnx',
    'en_US-lessac-low': 'en/en_US/lessac/low/en_US-lessac-low.onnx',
}
const OPFS_DIR = 'piper'

const CORRUPT_MODEL = /protobuf|no graph|corrupt|checksum|integrity|invalid model|failed to load model/i

const getPiperDir = async () => {
    const root = await navigator.storage.getDirectory()
    return root.getDirectoryHandle(OPFS_DIR, { create: true })
}

const storedSize = async (dir: FileSystemDirectoryHandle, name: string) => {
    try {
        return (await (await dir.getFileHandle(name)).getFile()).size
    } catch {
        return 0
    }
}

const fetchWithRetry = async (url: string, name: string, attempts = 3): Promise<Blob> => {
    let lastError: unknown
    for (let i = 1; i <= attempts; i++) {
        try {
            const res = await fetch(url)
            if (!res.ok) throw new Error(`Voice download failed (${res.status}) for ${name}`)
            const blob = await res.blob()
            if (!blob.size) throw new Error(`Voice download was empty for ${name}`)
            return blob
        } catch (err) {
            lastError = err
            if (i < attempts) await new Promise((r) => setTimeout(r, 1000 * 2 ** (i - 1)))
        }
    }
    throw lastError
}

/** Make sure the voice's .onnx + .onnx.json are fully written to OPFS. */
const ensureVoiceStored = async (voiceId: string) => {
    const path = VOICE_PATHS[voiceId]
    if (!path || !navigator.storage?.getDirectory) return

    const dir = await getPiperDir()
    for (const url of [`${HF_BASE}/${path}.json`, `${HF_BASE}/${path}`]) {
        const name = url.split('/').pop() as string
        // OPFS writes are committed atomically on close(), so non-empty == complete
        if ((await storedSize(dir, name)) > 0) continue

        const blob = await fetchWithRetry(url, name)

        const handle = await dir.getFileHandle(name, { create: true })
        const writable = await handle.createWritable()
        await writable.write(blob)
        await writable.close()
    }
}

const resetPiper = async () => {
    resetVoiceCache()
    ;(TtsSession as unknown as { _instance: unknown })._instance = null
    try {
        const root = await navigator.storage.getDirectory()
        await root.removeEntry(OPFS_DIR, { recursive: true })
    } catch {
        // Nothing stored yet, or OPFS unavailable
    }
}

let queue: Promise<unknown> = Promise.resolve()

export const ensurePiperReady = (
    initialize: (config: TextToSpeechInitConfig) => Promise<void>,
    isReady: () => boolean,
    config: TextToSpeechInitConfig
): Promise<void> => {
    const run = async () => {
        if (isReady()) return
        try {
            await ensureVoiceStored(config.voiceId)
            await initialize(config)
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err)
            if (!CORRUPT_MODEL.test(message)) throw err
            console.warn('[read-aloud] Stored voice model is broken — re-downloading', message)
            await resetPiper()
            await ensureVoiceStored(config.voiceId)
            await initialize(config)
        }
    }
    const next = queue.then(run, run)
    // Keep the chain alive even if this call fails
    queue = next.catch(() => undefined)
    return next
}
