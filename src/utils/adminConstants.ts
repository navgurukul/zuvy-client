// Constants used only on the admin side.
// Shared constants (used by both admin and student pages) stay in `constant.ts`.

// ---- Coding questions: test cases ----

/** Data types an admin can choose for each input and for the expected output. */
export const CODING_DATA_TYPES = [
    'str',
    'int',
    'float',
    'arrayOfnum',
    'arrayOfStr',
    'bool',
    'jsonType',
] as const

export type CodingDataType = (typeof CODING_DATA_TYPES)[number]

/**
 * Names of the Details tab fields in the coding question create and edit
 * forms. Saving on the Details tab checks only these fields.
 */
export const CODING_DETAIL_FIELDS = [
    'title',
    'problemStatement',
    'constraints',
    'difficulty',
    'topics',
] as const

/** Names of the test setup fields on the create form's Test Cases tab. */
export const TEST_SETUP_FIELDS = ['inputs', 'outputType', 'testCount'] as const

/** Every coding question needs between 2 and 20 test cases. */
export const MIN_TEST_CASES = 2
export const MAX_TEST_CASES = 20

/** A coding question takes between 1 and 20 inputs. */
export const MIN_TEST_INPUTS = 1
export const MAX_TEST_INPUTS = 20

/**
 * Input names become parameter names in the student's starter code, so the
 * server only accepts names that start with a letter or `_` and contain only
 * letters, digits and `_` (at most 64 characters). This matches that check.
 */
export const INPUT_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/

/**
 * Size limits for test cases, counted in UTF-8 bytes (the server has the same
 * limits). The inputs of one test case include the line breaks between values.
 */
export const TEST_CASE_SIZE_LIMITS = {
    INPUT_BYTES: 5 * 1024 * 1024,
    OUTPUT_BYTES: 1 * 1024 * 1024,
    TOTAL_BYTES: 30 * 1024 * 1024,
} as const

/**
 * Test files at least this big (in bytes) are gzipped before upload, so large
 * test cases send far fewer bytes. Smaller files are sent as they are, because
 * gzip would barely help. The server unzips them itself.
 */
export const TEST_UPLOAD_GZIP_MIN_BYTES = 1024

/** A size meter turns amber once this share of its limit is used. */
export const SIZE_METER_WARNING_RATIO = 0.8

/**
 * Values longer than this are shown shortened and read-only, so very large
 * values don't slow the page down. The full value is kept and saved.
 */
export const LARGE_VALUE_PREVIEW_CHARS = 1000

/**
 * The server keeps the first this many characters of each saved file as its
 * preview, which the saved test cases list shows. The full file is read when
 * the admin downloads or edits the test case.
 */
export const LIVE_TEST_PREVIEW_CHARS = 200

/** A value is checked against its type this long after the admin stops typing (ms). */
export const TEST_VALUE_CHECK_DELAY_MS = 600

/**
 * Types written as JSON. Their values may span several lines (the server
 * compacts them to one line). All other types are one line of text.
 */
export const JSON_DATA_TYPES: ReadonlyArray<string> = [
    'arrayOfnum',
    'arrayOfStr',
    'arrayOfChar',
    'arrayOfObj',
    'object',
    'map',
    'jsonType',
]

/**
 * Whole-number types and their allowed range, the same as the server's. Kept
 * as text because the largest ones do not fit in a JavaScript number.
 */
export const INTEGER_TYPE_RANGES: Readonly<Record<string, readonly [string, string]>> = {
    int: ['-2147483648', '2147483647'],
    long: ['-9223372036854775808', '9223372036854775807'],
    short: ['-32768', '32767'],
    byte: ['-128', '127'],
}

/** Patterns for one-line values, the same as the server's checks. */
export const TEST_VALUE_PATTERNS = {
    INTEGER: /^[+-]?\d+$/,
    DECIMAL: /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/,
    BOOLEAN: /^(true|false)$/i,
    /** One JSON number, read from where the scan stands (sticky). */
    JSON_NUMBER: /-?\d+(\.\d+)?([eE][+-]?\d+)?/y,
} as const

/**
 * Digits shown of a number that cannot be saved exactly, in its error
 * message (a pasted number can be thousands of digits long).
 */
export const BAD_NUMBER_PREVIEW_DIGITS = 20

// ---- Coding questions: examples students see ----

/**
 * Most examples a question can have. Examples are short test cases shown in
 * full to students under the problem; the student page shows the first two.
 */
export const MAX_CODING_EXAMPLES = 2

/**
 * Students read the examples, so each value is kept short (in characters).
 * Bigger cases belong in the hidden test cases.
 */
export const EXAMPLE_VALUE_MAX_CHARS = 500

/** Badge for a coding question that has no test cases yet (see hasNoTestCasesYet). */
export const NO_TEST_CASES_LABEL = 'No test cases yet'

/** Why such a question cannot be added to a chapter or an assessment. */
export const NO_TEST_CASES_PICKER_HINT =
    'This question has no test cases yet, so students could not be judged on it. Add its test cases in the question bank first.'

/** Prefix for the default input names: input1, input2, ... */
export const DEFAULT_INPUT_NAME_PREFIX = 'input'

/**
 * Each test case is saved as two files named by its number: `01.in` holds the
 * input values (one per line, in input order) and `01.out` the expected output.
 */
export const TEST_FILE_KINDS = {
    INPUT: 'in',
    OUTPUT: 'out',
} as const

/**
 * `errorCode` values returned by the test upload APIs (see backend_apis.md,
 * "Errors to handle"). Use these instead of typing the strings by hand.
 */
export const TEST_UPLOAD_ERROR_CODES = {
    INVALID_TEST_COUNT: 'INVALID_TEST_COUNT',
    INVALID_SIGNATURE: 'INVALID_SIGNATURE',
    BAD_VALUE: 'BAD_VALUE',
    UPLOAD_IN_PROGRESS: 'UPLOAD_IN_PROGRESS',
    UPLOAD_NOT_FOUND: 'UPLOAD_NOT_FOUND',
    UPLOAD_CLOSED: 'UPLOAD_CLOSED',
    VERSION_CONFLICT: 'VERSION_CONFLICT',
    TOO_FEW_TESTS: 'TOO_FEW_TESTS',
    NO_ACTIVE_TESTS: 'NO_ACTIVE_TESTS',
    SIGNATURE_MISMATCH: 'SIGNATURE_MISMATCH',
    SIGNATURE_CHANGED: 'SIGNATURE_CHANGED',
} as const

/**
 * What a new session starts with (`startFrom`):
 * - ACTIVE: a copy of the live test cases, so only the changed files are
 *   uploaded (used to edit one test case). The inputs and output must stay the same.
 * - EMPTY: no test cases; every test case is uploaded again.
 */
export const TEST_UPLOAD_START_FROM = {
    ACTIVE: 'active',
    EMPTY: 'empty',
} as const

/**
 * Labels shown above a field when the test cases are replaced with new inputs
 * or types (wording from frontend_how.md).
 */
export const TEST_FIELD_NOTE_LABELS = {
    PREFILLED: 'unchanged type - old values prefilled',
    NEW: 'new value needed',
} as const

/** How long the renumbered rows stay highlighted after a test case is deleted. */
export const RENUMBER_HIGHLIGHT_MS = 1500

/** A test upload session stays open for 24 hours. Warn the admin in its last hour. */
export const TEST_UPLOAD_EXPIRY_WARNING_MS = 60 * 60 * 1000

// ---- Coding questions: test-case page in a separate browser tab ----

/**
 * The test-case page opens in its own tab. Tabs tell each other about changes
 * through this BroadcastChannel. A message only asks the other tab to refresh;
 * the server always has the real state.
 */
export const TEST_CASES_CHANNEL_NAME = 'coding_test_cases_channel'

/** Message types sent on the test-cases channel. */
export const TEST_CASES_MESSAGE_TYPES = {
    SESSION_OPENED: 'session-opened',
    SESSION_REPLACED: 'session-replaced',
    TESTS_COMMITTED: 'tests-committed',
    TAB_CLOSED: 'tab-closed',
} as const

/**
 * Window name prefix for the test-case tab. Opening the page with the same
 * name (one per question) reuses that tab instead of opening a duplicate.
 */
export const TEST_CASES_WINDOW_NAME_PREFIX = 'zuvy-tests-'
