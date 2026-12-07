/**
 * Helpers for showing past coding results (one row per test case of a Run or
 * Submit), shared by the student and admin result pages.
 *
 * Where a row's input and expected output come from:
 * - Newer results store the values they were judged with, as plain text, in
 *   `stdIn` and `expectedOutput` (the same text as the Run / Submit response).
 *   These are shown first, because the test case may have changed since.
 * - Older results have both set to null. They still link to their test case
 *   (`testCases`), whose current values are shown, as before.
 * - When the test case was deleted later, the server sends a stand-in in
 *   `testCases` with `id: null` (it can also be null on older servers). A
 *   stand-in is never treated as a link: newer rows show their stored text,
 *   and older rows (stand-in with no inputs and an empty expected output)
 *   show that the test case was deleted. The page must not break.
 * - Hidden (uploaded) test cases never show their values: `hidden` is true,
 *   or `testSetId` is set, and the stored values are null.
 */

/** The test case a result links to (current values, older results only). */
export type LinkedResultTestCase = {
    /** Null on a stand-in for a deleted test case. */
    id?: number | null
    inputs?: unknown
    expectedOutput?: { parameterType?: string; parameterValue?: unknown } | null
}

/** The fields of one result row that decide what is shown. */
export type ResultTestRow = {
    hidden?: boolean
    testSetId?: number | null
    stdIn?: string | null
    expectedOutput?: unknown
    testCases?: LinkedResultTestCase | null
}

/** What a result page shows for one row's input and expected output. */
export type ResultTestView = {
    /** A hidden test case: show only its result, never its values. */
    isHidden: boolean
    /** The input it was judged with, as plain text (newer results). */
    inputText: string | null
    /** The linked test case's inputs (older results), shown when there is no `inputText`. */
    linkedInputs: unknown
    /** The expected output it was judged with, as plain text (newer results). */
    expectedText: string | null
    /** The linked test case's expected output (older results), shown when there is no `expectedText`. */
    linkedExpected: { parameterType?: string; parameterValue?: unknown } | null
}

const EMPTY_VIEW: Omit<ResultTestView, 'isHidden'> = {
    inputText: null,
    linkedInputs: null,
    expectedText: null,
    linkedExpected: null,
}

/**
 * Works out what to show for one result row. When both the text and the
 * linked value of a field are null, the page shows RESULT_TEST_DELETED_MESSAGE.
 */
export const getResultTestView = (
    row: ResultTestRow | null | undefined
): ResultTestView => {
    const isHidden =
        row?.hidden === true ||
        (row?.testSetId !== null && row?.testSetId !== undefined)
    if (!row || isHidden) return { isHidden, ...EMPTY_VIEW }

    // A deleted test case comes back as a stand-in with `id: null`. Its values
    // are the judged text (or empty, for older results), so never show it as a link.
    const linked =
        row.testCases && row.testCases.id !== null ? row.testCases : null
    return {
        isHidden: false,
        inputText: typeof row.stdIn === 'string' ? row.stdIn : null,
        linkedInputs: linked?.inputs ?? null,
        expectedText:
            typeof row.expectedOutput === 'string' ? row.expectedOutput : null,
        linkedExpected: linked?.expectedOutput ?? null,
    }
}
