'use client'

import { useCallback, useState } from 'react'
import { api } from '@/utils/axios.config'
import {
    ReadingDisplaySettings,
    ReadingDisplaySettingsApiResponse,
    ReadingDisplaySettingsPayload,
} from '@/hooks/useReadingDisplaySettings'

const getErrorMessage = (error: unknown): string => {
    const message = (error as { response?: { data?: { message?: string } } })
        ?.response?.data?.message

    return message || 'Failed to update reading & display settings'
}

export function useUpdateReadingDisplaySettings() {
    const [updating, setUpdating] = useState<boolean>(false)
    const [error, setError] = useState<string | null>(null)
    const [updatedSettings, setUpdatedSettings] =
        useState<ReadingDisplaySettings | null>(null)

    const updateReadingDisplaySettings = useCallback(
        async (
            payload: ReadingDisplaySettingsPayload
        ): Promise<ReadingDisplaySettings | null> => {
            try {
                setUpdating(true)
                setError(null)

                const response =
                    await api.post<ReadingDisplaySettingsApiResponse>(
                        '/reading-display',
                        payload
                    )
                const data = response.data?.data ?? null
                setUpdatedSettings(data)
                return data
            } catch (error) {
                console.error(
                    'Error updating reading & display settings:',
                    error
                )
                setError(getErrorMessage(error))
                throw error
            } finally {
                setUpdating(false)
            }
        },
        []
    )

    return {
        updateReadingDisplaySettings,
        updatedSettings,
        updating,
        error,
    }
}

export default useUpdateReadingDisplaySettings
