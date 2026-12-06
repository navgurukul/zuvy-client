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

/** Prefix for the default input names: input1, input2, ... */
export const DEFAULT_INPUT_NAME_PREFIX = 'input'
