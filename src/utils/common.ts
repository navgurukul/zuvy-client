// Generate user initials from name
export const getUserInitials = (name: string | undefined): string => {
    if (!name) return 'JD' // fallback

    const words = name.trim().split(' ')
    if (words.length >= 2) {
        // First and last name initials
        return (
            words[0].charAt(0) + words[words.length - 1].charAt(0)
        ).toUpperCase()
    } else if (words.length === 1) {
        // Just first name, take first two characters or duplicate first character
        return words[0].length >= 2
            ? (words[0].charAt(0) + words[0].charAt(1)).toUpperCase()
            : (words[0].charAt(0) + words[0].charAt(0)).toUpperCase()
    }
    return 'JD' // fallback
}

// Show a size in bytes in a readable way, e.g. 512 B, 4.2 KB, 1.35 MB
export const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * How many bytes a text takes in UTF-8 (what the server counts), without
 * copying it. Fast enough for texts of several MB.
 */
export const getUtf8ByteLength = (text: string): number => {
    let bytes = 0
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i)
        if (code < 0x80) bytes += 1
        else if (code < 0x800) bytes += 2
        else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
            // A surrogate pair (for example an emoji) is one 4-byte character.
            const next = text.charCodeAt(i + 1)
            if (next >= 0xdc00 && next <= 0xdfff) {
                bytes += 4
                i++
            } else {
                bytes += 3
            }
        } else bytes += 3
    }
    return bytes
}

/**
 * Compresses bytes with gzip using the browser's built-in CompressionStream.
 * Returns null when the browser cannot do it, so the caller can send the
 * bytes uncompressed instead.
 */
export const gzipBytes = async (bytes: Uint8Array): Promise<Uint8Array | null> => {
    if (typeof CompressionStream === 'undefined') return null
    try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
        return new Uint8Array(await new Response(stream).arrayBuffer())
    } catch {
        return null
    }
}

/**
 * The SHA-256 of some bytes as lower-case hex, or null when the browser does
 * not offer it (crypto.subtle needs https or localhost).
 */
export const sha256Hex = async (bytes: Uint8Array): Promise<string | null> => {
    if (typeof crypto === 'undefined' || !crypto.subtle) return null
    try {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
        return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
    } catch {
        return null
    }
}

/** Turns Windows (\r\n) and old Mac (\r) line breaks into \n. */
export const normalizeLineBreaks = (text: string) =>
    text.includes('\r') ? text.replace(/\r\n?/g, '\n') : text

/** Saves text as a file in the browser's downloads (a plain .txt file, for example). */
export const downloadTextFile = (text: string, fileName: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    // Give the browser a moment to start the download before freeing the file.
    setTimeout(() => URL.revokeObjectURL(url), 2000)
}
