import {
    DEFAULT_INPUT_NAME_PREFIX,
    MAX_TEST_CASES,
    TEST_CASES_WINDOW_NAME_PREFIX,
} from './adminConstants'
import type { TestUploadApiError } from '@/app/[admin]/hooks/hookType'

export const getAvailableInputTypes = <T extends string>(
    inputTypes: readonly T[],
    inputs: ReadonlyArray<{ type: string }>
): T[] => {
    const usedTypes = new Set(inputs.map((input) => input.type))

    return inputTypes.filter((type) => !usedTypes.has(type))
}

export const removeInputFromTestCases = <
    T extends { id: number; inputs: Array<{ id: number; type: string; value: string }> }
>(
    prevTestCases: T[],
    testCaseId: number,
    inputIndex: number,
    firstTestCaseId: number | undefined
) => {
    if (testCaseId !== firstTestCaseId) return prevTestCases

    return prevTestCases.map((testCase) => ({
        ...testCase,
        inputs: testCase.inputs.filter((_, idx) => idx !== inputIndex),
    }))
}

export const validateCodingInputValue = (
    value: string,
    type: string,
    toastError: (options: { title: string; description: string; className?: string }) => void
) => {
    switch (type) {
        case 'arrayOfStr':
        case 'arrayOfnum':
        case 'str': {
            return true
        }
        case 'int': {
            if (!Number.isInteger(Number(value)) && value !== '') {
                toastError({
                    title: 'Invalid Integer Input',
                    description: 'Please enter a valid integer value',
                })
                return false
            }
            break
        }
        case 'float': {
            if (isNaN(Number(value)) && value !== '') {
                toastError({
                    title: 'Invalid Float Input',
                    description: 'Please enter a valid float value',
                })
                return false
            }
            break
        }
        case 'bool': {
            if (
                value &&
                !/^(true|false)$/.test(value) &&
                !/^(t(r(u(e)?)?)?|f(a(l(s(e)?)?)?)?)$/.test(value)
            ) {
                toastError({
                    title: 'Invalid Boolean Input',
                    description: "Please enter either 'true' or 'false'",
                })
                return false
            }
            break
        }
    }

    return true
}

/**
 * Returns the first default input name (input1, input2, ...) that is not
 * already used, so a newly added input never clashes with an existing name.
 */
export const getNextInputName = (usedNames: ReadonlyArray<string>) => {
    const taken = new Set(usedNames)
    let number = usedNames.length + 1
    while (taken.has(`${DEFAULT_INPUT_NAME_PREFIX}${number}`)) number++
    return `${DEFAULT_INPUT_NAME_PREFIX}${number}`
}

/**
 * Cleans what the admin types in the "Number of test cases" box: keeps digits
 * only, drops leading zeros and caps the value at the maximum. The minimum is
 * checked by form validation so the admin can still type "1" on the way to "12".
 */
export const sanitizeTestCountInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 2)
    if (digits !== '' && Number(digits) > MAX_TEST_CASES) {
        return String(MAX_TEST_CASES)
    }
    return digits
}

/**
 * Reads the error body sent by the test upload APIs
 * ({ message, errorCode, details }) from a failed axios request.
 */
export const getTestUploadApiError = (err: any): TestUploadApiError => {
    const body = err?.response?.data
    return {
        message:
            body?.message ||
            err?.message ||
            'Something went wrong. Please try again.',
        errorCode: body?.errorCode,
        details: body?.details,
    }
}

/** Shows when a test upload session expires, in the admin's local time. */
export const formatTestUploadExpiry = (expiresAt: string) =>
    new Date(expiresAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    })

/** URL of the separate page where test cases are added for one question. */
export const getTestCasesPagePath = (
    roleSegment: string,
    orgId: number,
    questionId: number
) =>
    `/${roleSegment}/organizations/${orgId}/resource/coding/${questionId}/test-cases`

/** One window name per question, so the same question always reuses one tab. */
export const getTestCasesWindowName = (questionId: number) =>
    `${TEST_CASES_WINDOW_NAME_PREFIX}${questionId}`

// ---- Opening the test-case tab without being blocked ----
// Browsers block tabs opened after an `await`, because they no longer count as
// a user click. So we open (or find) the tab right away on click, then point it
// at the page once the API call succeeds, or close it if the call fails.

/**
 * Call this directly inside the click handler. It opens a blank tab, or returns
 * the question's test-case tab if one is already open. Returns null if blocked.
 */
export const reserveTestCasesTab = (questionId: number): Window | null =>
    window.open('', getTestCasesWindowName(questionId))

/** Sends the reserved tab to the test-case page and brings it to the front. */
export const showTestCasesTab = (tab: Window, url: string) => {
    tab.location.href = url
    tab.focus()
}

/**
 * Closes the reserved tab if it is still blank (we opened it for nothing).
 * A test-case tab that was already open is left as it is.
 */
export const releaseTestCasesTab = (tab: Window | null) => {
    try {
        if (tab && !tab.closed && tab.location.href === 'about:blank') {
            tab.close()
        }
    } catch {
        // The tab is on another page we cannot read; leave it alone.
    }
}