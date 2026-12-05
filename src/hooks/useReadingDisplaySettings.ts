'use client'

import { useCallback, useEffect, useState } from 'react'
import { api } from '@/utils/axios.config'

export interface ReadingDisplaySettingsPayload {
    font: string
    textSize: number
    lineSpacing: string
    widerSpacing: boolean
    pageColor: string
    readAloud: boolean
}

export interface ReadingDisplaySettings extends ReadingDisplaySettingsPayload {
    isCustom: boolean
    updatedAt: string | null
}

export interface ReadingDisplaySettingsApiResponse {
    status: string
    statusCode: number
    message: string
    data: ReadingDisplaySettings
}

const getErrorMessage = (error: unknown): string => {
    const message = (error as { response?: { data?: { message?: string } } })
        ?.response?.data?.message

    return message || 'Failed to fetch reading & display settings'
}

export function useReadingDisplaySettings(initialFetch = true) {
    const [settings, setSettings] = useState<ReadingDisplaySettings | null>(
        null
    )
    const [loading, setLoading] = useState<boolean>(initialFetch)
    const [error, setError] = useState<string | null>(null)

    const getReadingDisplaySettings = useCallback(async () => {
        try {
            setLoading(true)
            setError(null)

            const response = await api.get<ReadingDisplaySettingsApiResponse>(
                '/reading-display'
            )
            const data = response.data?.data ?? null
            setSettings(data)
            return data
        } catch (error) {
            console.error('Error fetching reading & display settings:', error)
            setError(getErrorMessage(error))
            return null
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        if (initialFetch) getReadingDisplaySettings()
    }, [initialFetch, getReadingDisplaySettings])

    return {
        settings,
        loading,
        error,
        refetchReadingDisplaySettings: getReadingDisplaySettings,
    }
}

export default useReadingDisplaySettings
