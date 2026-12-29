import { useEffect, useState } from 'react'
import { TEST_UPLOAD_EXPIRY_WARNING_MS } from '@/utils/adminConstants'
import { UseTestUploadExpiryReturn } from './hookType'

/**
 * Tracks a session's expiry time on this computer's clock. It sets timers for
 * the two moments that matter (one hour before expiry, and expiry) instead of
 * checking every second.
 */
export const useTestUploadExpiry = (
    expiresAt: string | null | undefined
): UseTestUploadExpiryReturn => {
    const [now, setNow] = useState(() => Date.now())
    const expiryTime = expiresAt ? new Date(expiresAt).getTime() : null

    useEffect(() => {
        setNow(Date.now())
        if (expiryTime === null) return

        const timers = [expiryTime - TEST_UPLOAD_EXPIRY_WARNING_MS, expiryTime]
            .map((moment) => moment - Date.now())
            .filter((delay) => delay > 0)
            .map((delay) => window.setTimeout(() => setNow(Date.now()), delay))

        return () => timers.forEach((timer) => window.clearTimeout(timer))
    }, [expiryTime])

    if (expiryTime === null) return { isExpired: false, isExpiringSoon: false }
    const isExpired = now >= expiryTime
    return {
        isExpired,
        isExpiringSoon:
            !isExpired && expiryTime - now <= TEST_UPLOAD_EXPIRY_WARNING_MS,
    }
}
