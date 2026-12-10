import { useCallback, useEffect, useRef } from 'react'
import { TEST_CASES_CHANNEL_NAME } from '@/utils/adminConstants'
import { TestCasesChannelMessage } from './hookType'

const isChannelSupported = () =>
    typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'

/**
 * Lets the coding question tab and the test-case tab tell each other about
 * changes (session opened, replaced, committed, tab closed).
 *
 * Messages are only hints to refresh: a message can be missed (for example if
 * the tab crashed), so always reload real state from the server.
 *
 * @param questionId Only messages about this question are passed to `onMessage`.
 *   Pass null to hear about every question (the coding list does this); a hook
 *   with null cannot send messages.
 * @param onMessage Called for each message from another tab about this question.
 */
export const useTestCasesChannel = (
    questionId: number | null,
    onMessage?: (message: TestCasesChannelMessage) => void
) => {
    // Keep the latest callback in a ref so the channel is not reopened on every render.
    const onMessageRef = useRef(onMessage)
    onMessageRef.current = onMessage

    // Marks messages sent from here, so this hook ignores its own messages.
    const senderIdRef = useRef(
        `${Date.now()}-${Math.random().toString(36).slice(2)}`
    )

    useEffect(() => {
        if (!isChannelSupported()) return

        const channel = new BroadcastChannel(TEST_CASES_CHANNEL_NAME)
        channel.onmessage = (event: MessageEvent<TestCasesChannelMessage>) => {
            const message = event.data
            const isForThisQuestion =
                questionId === null || message?.questionId === questionId
            if (
                message &&
                isForThisQuestion &&
                message.senderId !== senderIdRef.current
            ) {
                onMessageRef.current?.(message)
            }
        }
        return () => channel.close()
    }, [questionId])

    /** Sends a message to the other open tabs. */
    const postMessage = useCallback(
        (type: TestCasesChannelMessage['type'], uploadId?: string) => {
            if (!questionId || !isChannelSupported()) return
            // A short-lived channel still works during `beforeunload`, when effects may already be cleaned up.
            const channel = new BroadcastChannel(TEST_CASES_CHANNEL_NAME)
            const message: TestCasesChannelMessage = {
                type,
                questionId,
                uploadId,
                senderId: senderIdRef.current,
            }
            channel.postMessage(message)
            channel.close()
        },
        [questionId]
    )

    return { postMessage }
}
