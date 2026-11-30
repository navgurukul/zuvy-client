'use client'

import { useEffect } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

const RULER_HEIGHT = 56

/**
 * Reading ruler: keeps a horizontal band around the pointer clear and
 * softly dims the rest of the page, so the learner can track one line.
 */
const ReadingRuler = () => {
    const pointerY = useMotionValue(-1000)
    const y = useSpring(pointerY, { stiffness: 600, damping: 45, mass: 0.4 })
    const topHeight = useTransform(y, (v) => Math.max(0, v - RULER_HEIGHT / 2))
    const bottomTop = useTransform(y, (v) => v + RULER_HEIGHT / 2)

    useEffect(() => {
        const onMove = (e: PointerEvent) => pointerY.set(e.clientY)
        window.addEventListener('pointermove', onMove, { passive: true })
        return () => window.removeEventListener('pointermove', onMove)
    }, [pointerY])

    return (
        <motion.div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-[55]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
        >
            <motion.div
                className="absolute inset-x-0 top-0 bg-black/25"
                style={{ height: topHeight }}
            />
            <motion.div
                className="absolute inset-x-0 border-y-2 border-primary/60"
                style={{ top: topHeight, height: RULER_HEIGHT }}
            />
            <motion.div
                className="absolute inset-x-0 bottom-0 bg-black/25"
                style={{ top: bottomTop }}
            />
        </motion.div>
    )
}

export default ReadingRuler
