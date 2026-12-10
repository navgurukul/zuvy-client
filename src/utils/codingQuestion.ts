import * as z from 'zod'
import {
    CODING_DATA_TYPES,
    DEFAULT_INPUT_NAME_PREFIX,
    EXAMPLE_VALUE_MAX_CHARS,
    INPUT_NAME_PATTERN,
    INTEGER_TYPE_RANGES,
    JSON_DATA_TYPES,
    LARGE_VALUE_PREVIEW_CHARS,
    MAX_TEST_CASES,
    MAX_TEST_INPUTS,
    MIN_TEST_CASES,
    MIN_TEST_INPUTS,
    TEST_CASE_SIZE_LIMITS,
    TEST_CASES_WINDOW_NAME_PREFIX,
    TEST_FILE_KINDS,
    TEST_UPLOAD_ERROR_CODES,
    TEST_VALUE_PATTERNS,
    BAD_NUMBER_PREVIEW_DIGITS,
} from './adminConstants'
import { formatBytes, getUtf8ByteLength, normalizeLineBreaks } from './common'
import type {
    ActiveTestSet,
    CodingQuestionDetails,
    CodingTestPlan,
    InlineTestCase,
    TestCaseSizes,
    TestFieldNote,
    TestSetupChange,
    TestSetupInput,
    TestSignature,
    TestUploadApiError,
    TestUploadFileMeta,
    TestUploadSession,
} from '@/app/[admin]/hooks/hookType'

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
 * Cleans the "How many more test cases?" field: digits only, at most two, no
 * leading zero. Unlike the field above, a number that is too big is kept, so
 * the admin sees why it is refused (see getMoreTestsError).
 */
export const sanitizeMoreTestsInput = (raw: string) =>
    raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 2)

/**
 * Why the "How many more test cases?" value cannot be used, or null when it
 * can. An empty field has no error yet; the button just stays off.
 */
export const getMoreTestsError = (value: string, savedCount: number) => {
    if (value === '') return null
    const count = Number(value)
    const maxMore = MAX_TEST_CASES - savedCount
    if (count < 1) return 'Enter at least 1.'
    if (count > maxMore) {
        return `Total number of allowed test cases is ${MAX_TEST_CASES}, so you can add only up to ${maxMore} test case${maxMore === 1 ? '' : 's'}.`
    }
    return null
}

// ---- Question details (Details tab) ----

/** Turns the Details tab values into the details the create and update requests expect. */
export const toCodingQuestionDetails = (values: {
    title: string
    problemStatement: string
    constraints: string
    difficulty: CodingQuestionDetails['difficulty']
    topics: number
}): CodingQuestionDetails => ({
    title: values.title,
    description: values.problemStatement,
    difficulty: values.difficulty,
    tagId: values.topics,
    constraints: values.constraints,
})

/** True when nothing in the details changed, so saving again needs no request. */
export const areSameCodingDetails = (
    first: CodingQuestionDetails,
    second: CodingQuestionDetails
) =>
    first.title === second.title &&
    first.description === second.description &&
    first.difficulty === second.difficulty &&
    first.tagId === second.tagId &&
    first.constraints === second.constraints

// ---- Test setup: inputs, output type and number of test cases ----

/**
 * Form rules for the test setup, shared by the create form and the edit
 * dialog. Spread it into a zod object: `z.object({ ...testSetupSchemaShape })`.
 * - `inputs`: 1 to 20, each with a valid, unique name and a data type. The
 *   names become function parameters, so the server has the same rules.
 *   `from` is used only in the edit dialog: the input's position in the live
 *   test cases, or null for a new input.
 * - `outputType`: the data type of the expected output.
 * - `testCount`: kept as text while typing so the box can be empty.
 */
export const testSetupSchemaShape = {
    inputs: z
        .array(
            z.object({
                name: z
                    .string()
                    .min(1, 'Enter a name.')
                    .regex(
                        INPUT_NAME_PATTERN,
                        'Start with a letter or _, then use only letters, digits or _.'
                    ),
                type: z.enum(CODING_DATA_TYPES),
                from: z.number().nullable().optional(),
            })
        )
        .min(MIN_TEST_INPUTS, `Add at least ${MIN_TEST_INPUTS} input.`)
        .max(MAX_TEST_INPUTS, `You can add at most ${MAX_TEST_INPUTS} inputs.`)
        .superRefine((inputs, ctx) => {
            const seen = new Set<string>()
            inputs.forEach((input, index) => {
                if (seen.has(input.name)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        path: [index, 'name'],
                        message: 'This name is already used.',
                    })
                }
                seen.add(input.name)
            })
        }),
    outputType: z.enum(CODING_DATA_TYPES),
    testCount: z
        .string()
        .min(1, `Enter a number from ${MIN_TEST_CASES} to ${MAX_TEST_CASES}.`)
        .refine(
            (value) =>
                Number(value) >= MIN_TEST_CASES &&
                Number(value) <= MAX_TEST_CASES,
            `Enter a number from ${MIN_TEST_CASES} to ${MAX_TEST_CASES}.`
        ),
}

/** The test setup fields, checked on their own before a session is opened. */
const testSetupSchema = z.object(testSetupSchemaShape)

/**
 * Checks the test setup right away (no waiting), and returns the plan to send
 * when opening a session, or null when something is invalid. It must not
 * wait, because the click that opens the test-case tab has to open it
 * straight away, or the browser blocks it.
 */
export const parseTestPlan = (values: {
    inputs: ReadonlyArray<{ name: string; type: string }>
    outputType: string
    testCount: string
}): CodingTestPlan | null => {
    const result = testSetupSchema.safeParse(values)
    if (!result.success) return null
    return {
        inputs: result.data.inputs.map(({ name, type }) => ({ name, type })),
        output: result.data.outputType,
        testCount: Number(result.data.testCount),
    }
}

/**
 * Works out what a new test setup means for the live test cases, so the edit
 * dialog knows which request to send:
 * - 'none': nothing changed.
 * - 'remove-inputs': only inputs were removed (same types, same output, same
 *   count). Applied straight away with the remove-inputs endpoint.
 * - 'add-tests': same inputs and output, more test cases. A session starts as
 *   a copy of the live test cases, and the admin adds the new ones.
 * - 'fewer-tests': same inputs and output, fewer test cases. Not done here:
 *   the admin deletes test cases from the list instead.
 * - 'start-empty': a type changed, an input was added, the output type
 *   changed, or there are no live test cases. A session starts empty and every
 *   test case is entered again (unchanged values are prefilled on the page).
 *
 * Existing inputs cannot be renamed in the edit dialog, so an input keeps its
 * name; `from` says where it was in the live test cases.
 */
export const getTestSetupChange = (
    live: Pick<ActiveTestSet, 'signature' | 'testCount'> | null,
    next: { inputs: TestSetupInput[]; output: string; testCount: number }
): TestSetupChange => {
    if (!live) return { kind: 'start-empty' }

    const liveInputs = live.signature.inputs
    const kept = next.inputs.filter(
        (input): input is TestSetupInput & { from: number } =>
            input.from !== null && input.from !== undefined
    )
    const hasNewInputs = kept.length < next.inputs.length
    const typesUnchanged =
        kept.every((input) => liveInputs[input.from]?.type === input.type) &&
        next.output === live.signature.output

    if (!hasNewInputs && typesUnchanged) {
        if (kept.length === liveInputs.length) {
            if (next.testCount === live.testCount) return { kind: 'none' }
            return next.testCount > live.testCount
                ? { kind: 'add-tests' }
                : { kind: 'fewer-tests' }
        }
        if (next.testCount === live.testCount) {
            return {
                kind: 'remove-inputs',
                keep: kept.map(({ name, from }) => ({ name, from })),
            }
        }
    }
    return { kind: 'start-empty' }
}

/**
 * True when a session replaces the live test cases with a different setup
 * (new inputs or types). Its test cases start empty, and the page prefills
 * the values whose type did not change.
 */
export const isReplacementSession = (
    session: Pick<TestUploadSession, 'signature'>,
    live: Pick<ActiveTestSet, 'signature'> | null
) => {
    if (!live) return false
    const a = session.signature
    const b = live.signature
    return (
        a.output !== b.output ||
        a.inputs.length !== b.inputs.length ||
        a.inputs.some(
            (input, index) =>
                input.name !== b.inputs[index].name ||
                input.type !== b.inputs[index].type
        )
    )
}

/**
 * For each field of a replacement session (its inputs, then the output), where
 * its old value comes from: the position of the live input with the same name
 * and type, `'output'` for an output whose type did not change, or null for a
 * new or changed field that needs a new value.
 */
export const getPrefillSources = (
    session: Pick<TestUploadSession, 'signature'>,
    live: Pick<ActiveTestSet, 'signature'>
): Array<number | 'output' | null> => [
    ...session.signature.inputs.map((input) => {
        const index = live.signature.inputs.findIndex(
            (old) => old.name === input.name && old.type === input.type
        )
        return index >= 0 ? index : null
    }),
    session.signature.output === live.signature.output ? 'output' : null,
]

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

// ---- Test case files (01.in / 01.out) ----

/** Test cases are numbered with two digits: 1 -> "01". */
export const getTestCaseName = (testNumber: number) =>
    String(testNumber).padStart(2, '0')

/** File name for one side of a test case, e.g. (3, 'in') -> "03.in". */
export const getTestFileName = (
    testNumber: number,
    kind: (typeof TEST_FILE_KINDS)[keyof typeof TEST_FILE_KINDS]
) => `${getTestCaseName(testNumber)}.${kind}`

/** Strings and characters are kept exactly as typed, because spaces can matter. */
const isTextDataType = (type: string) => type === 'str' || type === 'char'

/**
 * A JSON value written the way the server saves it: on one line, with no
 * spaces or line breaks (the server does `JSON.stringify(JSON.parse(value))`).
 * Text that is not valid JSON is left as it is, so the server can still say
 * where the mistake is.
 */
const toCompactJson = (text: string) => {
    try {
        return JSON.stringify(JSON.parse(text))
    } catch {
        return text
    }
}

/**
 * The text saved for one value, exactly as the server will store it, so the
 * size meters show the saved size. Strings and characters are kept as typed
 * (only Windows line endings are changed to "\n"). Lists and objects are
 * written compactly, like the server does (a pasted, indented value can shrink
 * a lot; its data is the same). Other values are trimmed, and booleans are
 * lower-cased.
 */
export const toTestFileValue = (type: string, value: string) => {
    if (isTextDataType(type)) return normalizeLineBreaks(value)
    if (isJsonDataType(type)) return toCompactJson(value.trim())
    return type === 'bool' ? value.trim().toLowerCase() : value.trim()
}

/** A value is missing when it is empty (or only spaces, for non-text types). */
export const isTestValueEmpty = (type: string, value: string) =>
    isTextDataType(type) ? value.length === 0 : value.trim() === ''

// ---- Checking test case values before they are saved ----
// The same rules as the server, so mistakes show up under the field before
// anything is uploaded. The server still checks every file.

/** True for types written as JSON (lists and objects). */
export const isJsonDataType = (type: string) => JSON_DATA_TYPES.includes(type)

const isPlainObject = (value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** One character, counting an emoji as one. */
const isOneCharacter = (text: string) =>
    text.length > 0 && text.length <= 2 && Array.from(text).length === 1

/** True when `text` is a whole number inside the type's range. */
const isIntegerInRange = (
    text: string,
    [low, high]: readonly [string, string]
) => {
    if (!TEST_VALUE_PATTERNS.INTEGER.test(text)) return false
    // A number with this many digits is out of every range. Checking this
    // first skips a slow conversion of a huge pasted number.
    if (text.replace(/^[+-]?0*/, '').length > 19) return false
    const value = BigInt(text)
    return value >= BigInt(low) && value <= BigInt(high)
}

/** What is wrong with the parsed value of a JSON type, or null when it fits. */
const getJsonShapeError = (type: string, value: unknown): string | null => {
    switch (type) {
        case 'arrayOfnum':
            return Array.isArray(value) &&
                value.every((item) => typeof item === 'number')
                ? null
                : 'Must be a JSON list of numbers, like [1, 2, 3].'
        case 'arrayOfStr':
            return Array.isArray(value) &&
                value.every((item) => typeof item === 'string')
                ? null
                : 'Must be a JSON list of texts, like ["a", "b"].'
        case 'arrayOfChar':
            return Array.isArray(value) &&
                value.every(
                    (item) => typeof item === 'string' && isOneCharacter(item)
                )
                ? null
                : 'Must be a JSON list of single characters, like ["a", "b"].'
        case 'arrayOfObj':
            return Array.isArray(value) && value.every(isPlainObject)
                ? null
                : 'Must be a JSON list of objects, like [{"id": 1}].'
        case 'object':
        case 'map':
            return isPlainObject(value)
                ? null
                : 'Must be a JSON object, like {"a": 1}.'
        default:
            // jsonType takes any JSON value.
            return null
    }
}

/** The start of a long number, for an error message. */
const shortenNumber = (text: string) =>
    text.length > BAD_NUMBER_PREVIEW_DIGITS
        ? `${text.slice(0, BAD_NUMBER_PREVIEW_DIGITS)}… (${text.length} characters)`
        : text

/**
 * A number in valid JSON text that would not be saved as typed, with the
 * reason, or null when every number is kept.
 *
 * The server saves JSON values as `JSON.stringify(JSON.parse(value))`. A JS
 * number keeps about 15 to 17 digits, so:
 * - a number too big for it (over about 309 digits) becomes `null`;
 * - a whole number with more digits than that is rounded
 *   (12345678901234567890 becomes 12345678901234567000).
 * Both change the test case without telling anyone, so the value is refused.
 * Decimals are left alone: rounding their last digits is normal for floats.
 *
 * Numbers inside JSON strings ("123…") are skipped; text is kept exactly.
 */
const findChangedJsonNumber = (text: string): string | null => {
    const numberPattern = new RegExp(TEST_VALUE_PATTERNS.JSON_NUMBER)
    let inString = false
    let index = 0
    while (index < text.length) {
        const char = text[index]
        if (inString) {
            // A backslash escapes the next character, so skip both.
            if (char === '\\') index += 2
            else {
                if (char === '"') inString = false
                index += 1
            }
            continue
        }
        if (char === '"') {
            inString = true
            index += 1
            continue
        }
        if (char !== '-' && (char < '0' || char > '9')) {
            index += 1
            continue
        }

        numberPattern.lastIndex = index
        const match = numberPattern.exec(text)
        // Cannot happen in valid JSON; move on rather than loop forever.
        if (!match) {
            index += 1
            continue
        }
        const token = match[0]
        index += token.length

        const saved = Number(token)
        if (!Number.isFinite(saved)) {
            return `The number ${shortenNumber(token)} is too big to save; it would be saved as null. To keep it, put it in quotes as text (like "123…"), or use a smaller number.`
        }
        const isWholeNumber = match[1] === undefined && match[2] === undefined
        if (
            isWholeNumber &&
            !Number.isSafeInteger(saved) &&
            BigInt(token) !== BigInt(saved)
        ) {
            return `The number ${shortenNumber(token)} has too many digits to keep exactly; it would be saved as ${shortenNumber(String(saved))}. Whole numbers keep up to 15 digits exactly. To keep all digits, put it in quotes as text.`
        }
    }
    return null
}

/**
 * Checks one value against its data type. Returns a message for the admin,
 * or null when the value is fine.
 * - Every value is required.
 * - JSON types must be valid JSON of the right shape, on one or more lines,
 *   and every number in them must be saved exactly (see findChangedJsonNumber).
 * - The expected output of type `str` can be any text, on several lines.
 * - Every other value must be on one line.
 */
export const getTestValueError = (
    type: string,
    value: string,
    isOutput: boolean
): string | null => {
    if (isTestValueEmpty(type, value)) return 'Enter a value.'

    if (isJsonDataType(type)) {
        let parsed: unknown
        try {
            parsed = JSON.parse(value)
        } catch (error) {
            const reason = error instanceof Error ? ` (${error.message})` : ''
            return `Must be valid JSON${reason}.`
        }
        return getJsonShapeError(type, parsed) ?? findChangedJsonNumber(value)
    }

    if (type === 'str') {
        return isOutput || !value.includes('\n')
            ? null
            : 'Must be on one line. Only an expected output of type str can have several lines.'
    }

    const text = type === 'char' ? value : value.trim()
    // The type is checked first, so the message says what is wrong with the
    // value (for example a pasted list in an int field), not only "one line".
    const typeError = getSimpleValueError(type, text)
    if (typeError) {
        // A list or object pasted into a simple type: say which type this
        // field has, and how to allow lists or objects.
        return /^[[{]/.test(text)
            ? `${typeError} This field's type is ${type}, so a list or object cannot go here. To use one, change the data types (Change inputs).`
            : typeError
    }
    return text.includes('\n') ? 'Must be on one line.' : null
}

/** Checks a one-line value of a simple type (numbers, true/false, one character). */
const getSimpleValueError = (type: string, text: string): string | null => {
    const range = INTEGER_TYPE_RANGES[type]
    if (range) {
        return isIntegerInRange(text, range)
            ? null
            : `Must be a whole number from ${range[0]} to ${range[1]}.`
    }
    switch (type) {
        case 'float':
        case 'double':
            return TEST_VALUE_PATTERNS.DECIMAL.test(text)
                ? null
                : 'Must be a number, like 3 or 2.5.'
        case 'bool':
            return TEST_VALUE_PATTERNS.BOOLEAN.test(text)
                ? null
                : 'Must be true or false.'
        case 'char':
            return isOneCharacter(text) ? null : 'Must be exactly one character.'
        default:
            // A type this page does not know: the server checks it.
            return null
    }
}

/**
 * Checks every value of a test case (the inputs, then the expected output).
 * Returns the messages by field index; empty when everything is fine.
 */
export const getTestCaseValueErrors = (
    fieldTypes: ReadonlyArray<string>,
    values: ReadonlyArray<string>
) => {
    const errors: Record<number, string> = {}
    const outputIndex = fieldTypes.length - 1
    fieldTypes.forEach((type, index) => {
        const error = getTestValueError(type, values[index] ?? '', index === outputIndex)
        if (error) errors[index] = error
    })
    return errors
}

/**
 * The field messages with one field's message set (or removed when `error` is
 * null). Returns the same object when nothing changes, so React skips a render.
 */
export const withFieldError = (
    errors: Record<number, string>,
    fieldIndex: number,
    error: string | null
) => {
    if (error) {
        return errors[fieldIndex] === error ? errors : { ...errors, [fieldIndex]: error }
    }
    if (!(fieldIndex in errors)) return errors
    const remaining = { ...errors }
    delete remaining[fieldIndex]
    return remaining
}

/**
 * The message to show for one value while the admin is still entering it, or
 * null. An empty value gets no message yet: it is reported when saving.
 */
export const getLiveValueError = (
    fieldTypes: ReadonlyArray<string>,
    fieldIndex: number,
    value: string
) =>
    value === ''
        ? null
        : getTestValueError(
              fieldTypes[fieldIndex],
              value,
              fieldIndex === fieldTypes.length - 1
          )

// ---- Test case sizes (UTF-8 bytes) ----

/**
 * Size of one value as the server saves it (see toTestFileValue): lists and
 * objects are counted without spaces, so the size does not drop after saving.
 */
export const getTestValueBytes = (type: string, value: string) =>
    getUtf8ByteLength(toTestFileValue(type, value))

/** Size of an `.in` file from the size of each value: the values plus a line break between each. */
export const getInputFileBytes = (valueBytes: ReadonlyArray<number>) =>
    valueBytes.reduce((sum, bytes) => sum + bytes, 0) +
    Math.max(0, valueBytes.length - 1)

/** Size of every saved file in the session except the two files of one test case. */
export const getOtherTestFilesBytes = (
    files: Record<string, TestUploadFileMeta>,
    testNumber: number | null
) => {
    const own =
        testNumber === null
            ? []
            : [
                  getTestFileName(testNumber, TEST_FILE_KINDS.INPUT),
                  getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT),
              ]
    return Object.entries(files).reduce(
        (sum, [fileName, meta]) =>
            own.includes(fileName) ? sum : sum + (Number(meta.bytes) || 0),
        0
    )
}

/** A message when a test case is over a size limit, or null when it fits. */
export const getTestCaseSizeError = ({
    inBytes,
    outBytes,
    totalBytes,
}: TestCaseSizes): string | null => {
    if (inBytes > TEST_CASE_SIZE_LIMITS.INPUT_BYTES) {
        return `The inputs of this test case are ${formatBytes(inBytes)}, above the ${formatBytes(TEST_CASE_SIZE_LIMITS.INPUT_BYTES)} limit. Make them smaller.`
    }
    if (outBytes > TEST_CASE_SIZE_LIMITS.OUTPUT_BYTES) {
        return `The expected output is ${formatBytes(outBytes)}, above the ${formatBytes(TEST_CASE_SIZE_LIMITS.OUTPUT_BYTES)} limit. Make it smaller.`
    }
    if (totalBytes > TEST_CASE_SIZE_LIMITS.TOTAL_BYTES) {
        return `All test cases together would be ${formatBytes(totalBytes)}, above the ${formatBytes(TEST_CASE_SIZE_LIMITS.TOTAL_BYTES)} limit. Make this or another test case smaller.`
    }
    return null
}

/** Shown under a value too long to show in full (see LARGE_VALUE_PREVIEW_CHARS). */
export const getLargeValueNote = (characters: number) =>
    `Long value (${characters.toLocaleString()} characters). Showing the first ${LARGE_VALUE_PREVIEW_CHARS.toLocaleString()}. The full value is kept and saved. Clear it to enter a different value.`

/**
 * Notes for the type tags on the test-case page when new test cases replace
 * the live ones: a field that needs a new value has a new or changed type.
 * Returns the note by field index (inputs first, then the output).
 */
export const getChangedTypeNotes = (notes: ReadonlyArray<TestFieldNote>) =>
    notes.reduce<Record<number, string>>((changed, note, index) => {
        if (note === 'new') changed[index] = '(new or changed)'
        return changed
    }, {})

// ---- Live test case rows (previews and download) ----

/** True when the server cut a file preview short (it then ends with "…"). */
export const isPreviewCut = (preview: string, bytes: number) =>
    getUtf8ByteLength(preview) !== bytes && preview.endsWith('…')

/**
 * Splits the preview of an `.in` file into one preview per input (the file has
 * one line per input). Returns null when the preview was cut short before the
 * last input, so the inputs cannot be told apart; the page then shows the
 * preview as one box. (When it is cut inside the last input, only that last
 * preview is short.)
 */
export const splitInputPreview = (
    preview: string,
    inputCount: number
): string[] | null => {
    const lines = preview.split('\n')
    return lines.length === inputCount ? lines : null
}

/**
 * Says how the test cases after a deleted one are renumbered, e.g.
 * "04 → 03, 05 → 04", or "05 to 20 become 04 to 19" when more than three move.
 * Empty when it is the last one. `testNames` are the names in order.
 */
export const describeRenumbering = (
    testNames: ReadonlyArray<string>,
    deletedIndex: number
) => {
    const moved = testNames.slice(deletedIndex + 1)
    if (deletedIndex < 0 || moved.length === 0) return ''
    // Each moved test case takes the name of the one before it.
    const newNameOf = (offset: number) => testNames[deletedIndex + offset]
    if (moved.length <= 3) {
        return moved.map((name, offset) => `${name} → ${newNameOf(offset)}`).join(', ')
    }
    return `${moved[0]} to ${moved[moved.length - 1]} become ${newNameOf(0)} to ${newNameOf(moved.length - 1)}`
}

/** File name for the "Download full test case" button, e.g. "testcase03-full.txt". */
export const getFullTestCaseFileName = (testName: string) =>
    `testcase${testName}-full.txt`

/**
 * The text of the "Download full test case" file: a short header (the inputs
 * in order and the output type), then the whole input file and the whole
 * expected output, as saved.
 */
export const buildFullTestCaseText = (
    testName: string,
    signature: TestSignature,
    inputText: string,
    outputText: string
) => {
    const inputs = signature.inputs
        .map((input, index) => `Input ${index + 1} (${input.name}): ${input.type}`)
        .join(', ')
    return (
        `Test case ${testName}\n` +
        `Inputs (in order): ${inputs}\n` +
        `Output type: ${signature.output}\n\n` +
        `=== INPUT (one value per line) ===\n${inputText}\n\n` +
        `=== EXPECTED OUTPUT ===\n${outputText}\n`
    )
}

/** True when two lists of test case values are exactly the same. */
export const areSameTestValues = (
    first: ReadonlyArray<string>,
    second: ReadonlyArray<string>
) =>
    first.length === second.length &&
    first.every((value, index) => value === second[index])

/** The text of an `.in` file: one value per line, in the order of the inputs. */
export const buildInputFileText = (
    values: ReadonlyArray<string>,
    types: ReadonlyArray<string>
) => values.map((value, index) => toTestFileValue(types[index], value)).join('\n')

/**
 * Splits a saved `.in` file back into its values. The server stores exactly one
 * line per input (JSON values are compacted to one line), so this is safe.
 */
export const splitInputFileText = (text: string) => text.split('\n')

/**
 * Which field a failed file upload belongs to, so its message can be shown
 * under that field. For an `.in` file the server names the input in
 * `details.parameter`; an `.out` error is always the expected output (the last
 * field). Returns -1 when the server does not say.
 */
export const getUploadErrorFieldIndex = (
    error: TestUploadApiError,
    kind: (typeof TEST_FILE_KINDS)[keyof typeof TEST_FILE_KINDS],
    inputs: ReadonlyArray<{ name: string }>
) =>
    kind === TEST_FILE_KINDS.OUTPUT
        ? inputs.length
        : inputs.findIndex((input) => input.name === error.details?.parameter)

// ---- Changing live test cases (edit and delete) ----

/**
 * Errors that mean the live test cases on screen are out of date: a newer
 * version was published, a test session was opened, the inputs or output
 * changed, the live test cases are gone, or fewer are left than shown.
 */
const OUT_OF_DATE_ERROR_CODES: ReadonlyArray<string> = [
    TEST_UPLOAD_ERROR_CODES.VERSION_CONFLICT,
    TEST_UPLOAD_ERROR_CODES.UPLOAD_IN_PROGRESS,
    TEST_UPLOAD_ERROR_CODES.SIGNATURE_CHANGED,
    TEST_UPLOAD_ERROR_CODES.NO_ACTIVE_TESTS,
    TEST_UPLOAD_ERROR_CODES.TOO_FEW_TESTS,
]

/**
 * True when a change to the live test cases was refused because something
 * changed meanwhile. The screen must reload before the admin tries again.
 */
export const isLiveTestsOutOfDate = (error: TestUploadApiError) =>
    Boolean(error.errorCode && OUT_OF_DATE_ERROR_CODES.includes(error.errorCode))

/** A plain-English message, with what to do next, for a refused change to the live test cases. */
export const getLiveTestChangeErrorMessage = (error: TestUploadApiError) => {
    switch (error.errorCode) {
        case TEST_UPLOAD_ERROR_CODES.VERSION_CONFLICT:
            return 'The live test cases were changed somewhere else meanwhile, so nothing was changed. The list has been reloaded. Check it and try again.'
        case TEST_UPLOAD_ERROR_CODES.UPLOAD_IN_PROGRESS:
            return 'A test session is open for this question, so nothing was changed. Publish or discard that session first.'
        case TEST_UPLOAD_ERROR_CODES.SIGNATURE_CHANGED:
            return 'The inputs or output of the live test cases were changed somewhere else, so nothing was changed. The list has been reloaded. Check it and try again.'
        case TEST_UPLOAD_ERROR_CODES.SIGNATURE_MISMATCH:
            // Opening a session: an example uses other inputs or types than the ones chosen.
            return `The examples students see use other inputs or types than this change, so nothing was changed. Delete those examples first (or keep the inputs and types the same), then try again. Server message: ${toExampleErrorMessage(error.message)}`
        case TEST_UPLOAD_ERROR_CODES.NO_ACTIVE_TESTS:
            return 'This question has no live test cases any more, so nothing was changed. The list has been reloaded. Set up its test cases again.'
        case TEST_UPLOAD_ERROR_CODES.TOO_FEW_TESTS:
            return `A question needs at least ${MIN_TEST_CASES} test cases, so this one was not deleted. The list has been reloaded. Add another test case before deleting this one.`
        default:
            return error.message
    }
}

/** True when both files of a test case are saved in the session. */
export const isTestCaseSaved = (
    files: Record<string, TestUploadFileMeta>,
    testNumber: number
) =>
    Boolean(files[getTestFileName(testNumber, TEST_FILE_KINDS.INPUT)]) &&
    Boolean(files[getTestFileName(testNumber, TEST_FILE_KINDS.OUTPUT)])

/** How many test cases have both files saved. */
export const countSavedTestCases = (
    files: Record<string, TestUploadFileMeta>,
    testCount: number
) => {
    let saved = 0
    for (let testNumber = 1; testNumber <= testCount; testNumber++) {
        if (isTestCaseSaved(files, testNumber)) saved++
    }
    return saved
}

/** The first test case still missing a file, or null when all are saved. */
export const getFirstUnsavedTestNumber = (
    files: Record<string, TestUploadFileMeta>,
    testCount: number
) => {
    for (let testNumber = 1; testNumber <= testCount; testNumber++) {
        if (!isTestCaseSaved(files, testNumber)) return testNumber
    }
    return null
}

// ---- Examples students see (the question's inline test cases) ----
// Examples are short test cases shown in full to students. They are saved with
// the update-question request and judged on Run and Submit, like the hidden
// test cases. The server builds the program input from them with toString()
// for one-line types and JSON.stringify for JSON types, so these helpers save
// the same text a hidden test case would have.

/** The saved value of one example field: the text for one-line types, the parsed value for JSON types. */
export const toExampleValue = (type: string, value: string): unknown =>
    isJsonDataType(type) ? JSON.parse(value) : toTestFileValue(type, value)

/** The text of a saved example value, as shown in its box. */
export const fromExampleValue = (type: string, value: unknown): string =>
    isJsonDataType(type) ? JSON.stringify(value) : String(value ?? '')

/**
 * Builds one example from its field values (one per input, then the output).
 * Pass the saved example's `id` when editing, so the server updates that row
 * instead of deleting it (with students' results for it) and adding a new one.
 */
export const buildExample = (
    signature: TestSignature,
    values: ReadonlyArray<string>,
    id?: number
): InlineTestCase => ({
    ...(id !== undefined ? { id } : {}),
    inputs: signature.inputs.map((input, index) => ({
        parameterName: input.name,
        parameterType: input.type,
        parameterValue: toExampleValue(input.type, values[index] ?? ''),
    })),
    expectedOutput: {
        parameterType: signature.output,
        parameterValue: toExampleValue(
            signature.output,
            values[signature.inputs.length] ?? ''
        ),
    },
})

/** The field values of a saved example (one per input, then the output). */
export const getExampleValues = (example: InlineTestCase): string[] => [
    ...example.inputs.map((input) =>
        fromExampleValue(input.parameterType, input.parameterValue)
    ),
    fromExampleValue(
        example.expectedOutput.parameterType,
        example.expectedOutput.parameterValue
    ),
]

/**
 * Keeps only what an example needs from the question's saved inline test
 * cases: its id and values (the server adds other fields). Anything that is
 * not a test case is dropped. Sorted by id, the order students see them in.
 */
export const toInlineTestCases = (raw: unknown): InlineTestCase[] => {
    if (!Array.isArray(raw)) return []
    return raw
        .filter(
            (testCase) =>
                Array.isArray(testCase?.inputs) &&
                typeof testCase?.expectedOutput?.parameterType === 'string'
        )
        .sort(
            (a, b) =>
                (Number.isInteger(a?.id) ? a.id : Infinity) -
                (Number.isInteger(b?.id) ? b.id : Infinity)
        )
        .map((testCase) => ({
            ...(Number.isInteger(testCase?.id) ? { id: testCase.id } : {}),
            inputs: testCase.inputs.map((input: any) => ({
                parameterName: String(input?.parameterName ?? ''),
                parameterType: String(input?.parameterType ?? ''),
                parameterValue: input?.parameterValue,
            })),
            expectedOutput: {
                parameterType: testCase.expectedOutput.parameterType,
                parameterValue: testCase.expectedOutput.parameterValue,
            },
        }))
}

/**
 * The same examples without their ids, to save them again as new rows (for
 * example, to put back examples that were deleted). Old ids would make the
 * server look for rows that no longer exist, and add nothing.
 */
export const withoutExampleIds = (examples: ReadonlyArray<InlineTestCase>) =>
    examples.map(({ id: _id, ...example }) => example)

/**
 * True when a question from the question list has no test cases at all yet:
 * no inline test cases and no published uploaded ones (for example, its first
 * test session expired before publishing). Students could not be judged on
 * it, so it is marked in the list and cannot be added to a chapter or an
 * assessment. When the server could not count the uploaded test cases
 * (`hiddenTestCount` missing), the question is not marked.
 */
export const hasNoTestCasesYet = (
    question: { testCases?: unknown; hiddenTestCount?: unknown } | null | undefined
) =>
    Array.isArray(question?.testCases) &&
    question.testCases.length === 0 &&
    question.hiddenTestCount === 0

/**
 * A server message about the examples, in the words the admin sees. The server
 * calls them "test case N" or "inline test case N", counted in id order, which
 * is the order of the examples list. For example, "Test case 2: the expected
 * output should be a 32-bit integer" becomes "Example 2: the expected output
 * should be a 32-bit integer".
 */
export const toExampleErrorMessage = (message: string) =>
    message.replace(/\b(?:inline )?test case (\d+)/gi, 'Example $1')

/**
 * True when an example has the same input names and types (in order) and the
 * same output type as the hidden test cases. The server refuses examples that
 * do not match.
 */
export const exampleMatchesSignature = (
    example: InlineTestCase,
    signature: TestSignature
) =>
    example.inputs.length === signature.inputs.length &&
    example.inputs.every(
        (input, index) =>
            input.parameterName === signature.inputs[index].name &&
            input.parameterType === signature.inputs[index].type
    ) &&
    example.expectedOutput.parameterType === signature.output

const EXAMPLE_TOO_LONG_MESSAGE = `Students read the examples, so keep each value under ${EXAMPLE_VALUE_MAX_CHARS} characters. Put bigger cases in the hidden test cases.`

/**
 * Checks every value of an example: the same type rules as a hidden test case,
 * and short enough for students to read. Returns the messages by field index.
 */
export const getExampleValueErrors = (
    fieldTypes: ReadonlyArray<string>,
    values: ReadonlyArray<string>
) => {
    const errors = getTestCaseValueErrors(fieldTypes, values)
    values.forEach((value, index) => {
        if (!errors[index] && value.length > EXAMPLE_VALUE_MAX_CHARS) {
            errors[index] = EXAMPLE_TOO_LONG_MESSAGE
        }
    })
    return errors
}

/** The message for one example value while it is being entered, or null (see getLiveValueError). */
export const getExampleLiveValueError = (
    fieldTypes: ReadonlyArray<string>,
    fieldIndex: number,
    value: string
) =>
    getLiveValueError(fieldTypes, fieldIndex, value) ??
    (value.length > EXAMPLE_VALUE_MAX_CHARS ? EXAMPLE_TOO_LONG_MESSAGE : null)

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