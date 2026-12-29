import { useMemo, useRef } from 'react'
import { getInputFileBytes, getTestValueBytes } from '@/utils/codingQuestion'
import { TestCaseSizes } from './hookType'

/**
 * Works out the size of the test case being edited, for the size meters and
 * the limit check before saving.
 *
 * `values` and `fieldTypes` are the inputs, then the expected output.
 * `otherBytes` is the size of all the other test cases.
 *
 * Each value's size is remembered per field, so a very large value is only
 * measured again when that value changes, not on every key press elsewhere.
 */
export const useTestCaseSizes = (
    values: ReadonlyArray<string>,
    fieldTypes: ReadonlyArray<string>,
    otherBytes: number
): TestCaseSizes => {
    const cacheRef = useRef<Array<{ type: string; value: string; bytes: number }>>([])

    return useMemo(() => {
        const cache = cacheRef.current
        const fieldBytes = fieldTypes.map((type, index) => {
            const value = values[index] ?? ''
            const cached = cache[index]
            if (cached && cached.type === type && cached.value === value) {
                return cached.bytes
            }
            const bytes = getTestValueBytes(type, value)
            cache[index] = { type, value, bytes }
            return bytes
        })
        const outBytes = fieldBytes.length > 0 ? fieldBytes[fieldBytes.length - 1] : 0
        const inBytes = getInputFileBytes(fieldBytes.slice(0, -1))
        return { inBytes, outBytes, totalBytes: otherBytes + inBytes + outBytes }
    }, [values, fieldTypes, otherBytes])
}
