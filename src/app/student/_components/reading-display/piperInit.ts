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
 * It also reports what it is doing (see PiperStatus / subscribePiperStatus) so the UI can
 * tell the learner whether the voice is being downloaded or loaded from this device, and
 * lets the download be cancelled (cancelPiperDownload).
 *
 * Remove the workarounds once the upstream package awaits writeBlob().
 */

const HF_BASE = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main'
// Same paths as piper-tts-web's PATH_MAP (it stores files under OPFS "piper/<file name>")
const VOICE_PATHS: Record<string, string> = {
    'en_US-hfc_female-medium': 'en/en_US/hfc_female/medium/en_US-hfc_female-medium.onnx',
    'en_US-lessac-medium': 'en/en_US/lessac/medium/en_US-lessac-medium.onnx',
    'en_US-lessac-low': 'en/en_US/lessac/low/en_US-lessac-low.onnx',
}
const OPFS_DIR = 'piper'

/** The one voice used everywhere in the student area */
export const TTS_CONFIG = { voiceId: 'en_US-hfc_female-medium', autoPlay: true, enableWasmCache: true }

const CORRUPT_MODEL = /protobuf|no graph|corrupt|checksum|integrity|invalid model|failed to load model/i

/* ---------------------------------------------------------------------------------- */
/* Status reporting                                                                    */
/* ---------------------------------------------------------------------------------- */

export type VoiceSetupFailureReason = 'offline' | 'storage-full' | 'network' | 'unknown'
export type VoiceCancelOrigin = 'user' | 'feature-off'
/** Where the voice came from: fetched now, already in OPFS, or unknown (no OPFS) */
export type VoiceSource = 'download' | 'saved' | 'unknown'

export type PiperStatus =
    /** Voice files are already on this device; loading them */
    | { phase: 'loading-saved' }
    /** Downloading the voice; total is null when the server sends no Content-Length */
    | { phase: 'downloading'; loaded: number; total: number | null; redownload: boolean }
    /** Files are in place; creating the ONNX session (may fetch small runtime files) */
    | { phase: 'setting-up'; source: VoiceSource }
    | { phase: 'ready'; source: VoiceSource }
    | { phase: 'cancelled'; by: VoiceCancelOrigin }
    | { phase: 'failed'; reason: VoiceSetupFailureReason }

type StatusListener = (status: PiperStatus) => void
const listeners = new Set<StatusListener>()

export const subscribePiperStatus = (listener: StatusListener) => {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

const emit = (status: PiperStatus) => {
    listeners.forEach((listener) => {
        try {
            listener(status)
        } catch (err) {
            console.warn('[read-aloud] status listener failed', err)
        }
    })
}

/** A setup failure whose cause we already know */
class VoiceSetupError extends Error {
    constructor(
        readonly reason: VoiceSetupFailureReason,
        message: string
    ) {
        super(message)
        this.name = 'VoiceSetupError'
    }
}

const abortError = () => new DOMException('Voice download cancelled', 'AbortError')
const isAbortError = (err: unknown) => err instanceof DOMException && err.name === 'AbortError'
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

const classify = (err: unknown): VoiceSetupFailureReason => {
    if (err instanceof VoiceSetupError) return err.reason
    if (err instanceof DOMException && err.name === 'QuotaExceededError') return 'storage-full'
    if (isOffline()) return 'offline'
    // fetch() rejects with a TypeError on network failure ("Failed to fetch", "NetworkError…")
    if (err instanceof TypeError && /fetch|network|load failed/i.test(err.message)) return 'network'
    return 'unknown'
}

/* ---------------------------------------------------------------------------------- */
/* Cancellation                                                                        */
/* ---------------------------------------------------------------------------------- */

// Bumped on every cancel so calls queued before it don't quietly start a new download
let generation = 0
let active: { controller: AbortController; by: VoiceCancelOrigin } | null = null

/** Stop a voice download in progress (no-op when nothing is downloading). */
export const cancelPiperDownload = (by: VoiceCancelOrigin) => {
    generation++
    if (active) {
        active.by = by
        active.controller.abort()
    }
}

const sleep = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        if (signal.aborted) return reject(abortError())
        const t = setTimeout(() => {
            signal.removeEventListener('abort', onAbort)
            resolve()
        }, ms)
        const onAbort = () => {
            clearTimeout(t)
            reject(abortError())
        }
        signal.addEventListener('abort', onAbort, { once: true })
    })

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

/** Fail before downloading if the file clearly won't fit in this origin's storage */
const assertRoomFor = async (bytes: number) => {
    try {
        const { quota, usage } = (await navigator.storage?.estimate?.()) ?? {}
        if (quota && usage !== undefined && quota - usage < bytes) {
            throw new VoiceSetupError('storage-full', `Need ${bytes} bytes, ${quota - usage} free`)
        }
    } catch (err) {
        if (err instanceof VoiceSetupError) throw err
        // estimate() unavailable — let the write itself report a full disk
    }
}

const download = async (
    url: string,
    name: string,
    signal: AbortSignal,
    onProgress?: (loaded: number, total: number | null) => void
): Promise<Blob> => {
    const res = await fetch(url, { signal })
    if (!res.ok) throw new VoiceSetupError('network', `Voice download failed (${res.status}) for ${name}`)

    const total = Number(res.headers.get('content-length')) || null
    if (total) await assertRoomFor(total)
    onProgress?.(0, total)

    if (!res.body) {
        const blob = await res.blob()
        onProgress?.(blob.size, total)
        return blob
    }

    // Stream it so we can report progress
    const reader = res.body.getReader()
    const chunks: Uint8Array[] = []
    let loaded = 0
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        loaded += value.byteLength
        onProgress?.(loaded, total)
    }
    if (!loaded) throw new VoiceSetupError('network', `Voice download was empty for ${name}`)
    return new Blob(chunks as BlobPart[])
}

const fetchWithRetry = async (
    url: string,
    name: string,
    signal: AbortSignal,
    onProgress?: (loaded: number, total: number | null) => void,
    attempts = 3
): Promise<Blob> => {
    let lastError: unknown
    for (let i = 1; i <= attempts; i++) {
        if (signal.aborted) throw abortError()
        // No point retrying without a connection
        if (isOffline()) throw new VoiceSetupError('offline', `Offline while downloading ${name}`)
        try {
            return await download(url, name, signal, onProgress)
        } catch (err) {
            // Cancelled, or a problem a retry can't fix
            if (isAbortError(err) || signal.aborted) throw abortError()
            if (err instanceof VoiceSetupError && err.reason === 'storage-full') throw err
            lastError = err
            if (i < attempts) await sleep(1000 * 2 ** (i - 1), signal)
        }
    }
    throw lastError
}

const voiceFiles = (path: string) =>
    [`${HF_BASE}/${path}.json`, `${HF_BASE}/${path}`].map((url) => ({
        url,
        name: url.split('/').pop() as string,
    }))

/**
 * Make sure the voice's .onnx + .onnx.json are fully written to OPFS.
 * Returns where they came from; 'unknown' when we can't manage storage ourselves
 * (no OPFS, e.g. some private-browsing modes) and the library downloads instead.
 */
const ensureVoiceStored = async (
    voiceId: string,
    signal: AbortSignal,
    redownload: boolean
): Promise<VoiceSource> => {
    const path = VOICE_PATHS[voiceId]
    if (!path || !navigator.storage?.getDirectory) return 'unknown'

    let dir: FileSystemDirectoryHandle
    try {
        dir = await getPiperDir()
    } catch {
        // OPFS exists but is blocked (e.g. Firefox private window)
        return 'unknown'
    }

    // OPFS writes are committed atomically on close(), so non-empty == complete
    const missing = []
    for (const file of voiceFiles(path)) {
        if ((await storedSize(dir, file.name)) === 0) missing.push(file)
    }
    if (!missing.length) return 'saved'

    if (isOffline()) throw new VoiceSetupError('offline', 'Offline and the voice is not downloaded yet')
    emit({ phase: 'downloading', loaded: 0, total: null, redownload })

    for (const file of missing) {
        // Only the .onnx is big enough to be worth reporting (the .json is a few KB)
        const isModel = file.name.endsWith('.onnx')
        const blob = await fetchWithRetry(
            file.url,
            file.name,
            signal,
            isModel ? (loaded, total) => emit({ phase: 'downloading', loaded, total, redownload }) : undefined
        )
        if (signal.aborted) throw abortError()

        try {
            const handle = await dir.getFileHandle(file.name, { create: true })
            const writable = await handle.createWritable()
            await writable.write(blob)
            await writable.close()
        } catch (err) {
            if (err instanceof DOMException && err.name === 'QuotaExceededError') {
                throw new VoiceSetupError('storage-full', `Not enough space to save ${file.name}`)
            }
            throw err
        }
    }
    return 'download'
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

/**
 * Download (first time) or load (from OPFS) the voice, then initialise Piper.
 * Resolves immediately when it is already initialised. Rejects with an AbortError when
 * cancelled. Progress and outcome are reported through subscribePiperStatus().
 */
export const ensurePiperReady = (
    initialize: (config: TextToSpeechInitConfig) => Promise<void>,
    isReady: () => boolean,
    config: TextToSpeechInitConfig
): Promise<void> => {
    const queuedAt = generation

    // Once the files are on the device a cancel no longer "stops a download"
    let filesInPlace = false

    const setUp = async (signal: AbortSignal, redownload: boolean) => {
        filesInPlace = false
        const source = await ensureVoiceStored(config.voiceId, signal, redownload)
        filesInPlace = true
        if (signal.aborted) throw abortError()
        emit(source === 'saved' ? { phase: 'loading-saved' } : { phase: 'setting-up', source })
        await initialize(config)
        return source
    }

    const run = async () => {
        if (isReady()) return
        // Cancelled after this call was queued: don't start another download
        if (queuedAt !== generation) throw abortError()

        const current = { controller: new AbortController(), by: 'user' as VoiceCancelOrigin }
        active = current
        const { signal } = current.controller
        try {
            let source: VoiceSource
            try {
                source = await setUp(signal, false)
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err)
                if (signal.aborted || !CORRUPT_MODEL.test(message)) throw err
                console.warn('[read-aloud] Stored voice model is broken — re-downloading', message)
                await resetPiper()
                source = await setUp(signal, true)
            }
            // initialize() can't be interrupted; if read-aloud was turned off meanwhile, stay quiet
            if (signal.aborted) throw abortError()
            emit({ phase: 'ready', source })
        } catch (err) {
            if (isAbortError(err) || signal.aborted) {
                if (!filesInPlace) emit({ phase: 'cancelled', by: current.by })
                throw abortError()
            }
            emit({ phase: 'failed', reason: classify(err) })
            throw err
        } finally {
            if (active === current) active = null
        }
    }
    const next = queue.then(run, run)
    // Keep the chain alive even if this call fails
    queue = next.catch(() => undefined)
    return next
}
