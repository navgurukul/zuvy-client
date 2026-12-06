import { DEFAULT_INPUT_NAME_PREFIX, MAX_TEST_CASES } from './adminConstants'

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