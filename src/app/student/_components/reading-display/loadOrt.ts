/**
 * onnxruntime-web is marked as a webpack external (see next.config.js), so the
 * global `ort` must exist before `speech-to-speech` is imported. Version must
 * match the ORT WASM that @realtimex/piper-tts-web loads (ONNX_BASE = 1.22.0).
 */
export const ORT_VERSION = '1.22.0'
const ORT_SRC = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort.min.js`

let ortPromise: Promise<void> | null = null

export const loadOrt = (): Promise<void> => {
    if (typeof window === 'undefined') return Promise.resolve()
    if ((window as unknown as { ort?: unknown }).ort) return Promise.resolve()
    if (ortPromise) return ortPromise

    ortPromise = new Promise<void>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = ORT_SRC
        script.async = true
        script.crossOrigin = 'anonymous'
        script.onload = () => resolve()
        script.onerror = () => {
            ortPromise = null
            script.remove()
            reject(new Error('Failed to load onnxruntime-web'))
        }
        document.head.appendChild(script)
    })
    return ortPromise
}
