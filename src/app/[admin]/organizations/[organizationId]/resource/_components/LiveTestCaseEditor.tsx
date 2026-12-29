'use client'

import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LARGE_VALUE_PREVIEW_CHARS } from '@/utils/adminConstants'
import TestCaseEntryForm from './TestCaseEntryForm'
import TestSizeMeters from './TestSizeMeters'
import TestTypePills from './TestTypePills'
import { LiveTestCaseEditorProps } from './adminResourceComponentType'
import { TEST_ERROR_BANNER_CLASS } from './testCaseStyles'

/**
 * Edits one live test case inside the edit dialog, laid out like the design's
 * "Edit test case" page. The fields are the same as on the test-case page; the
 * data types are shown but cannot be changed here. "Save and publish" makes
 * the change live straight away (see useLiveTestCaseEdit).
 */
export default function LiveTestCaseEditor({
    inputs,
    outputType,
    edit,
}: LiveTestCaseEditorProps) {
    const { editingTest, values, fieldErrors, error, loading, saving } = edit

    return (
        <div className="rounded-xl border border-border bg-muted-light p-4 sm:p-5">
            {error && (
                <p role="alert" className={`${TEST_ERROR_BANNER_CLASS} mb-3`}>
                    {error}
                </p>
            )}

            {!loading && values.length > 0 && (
                <div className="mb-3 border-b border-border pb-3">
                    <TestSizeMeters sizes={edit.sizes} />
                </div>
            )}

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                <h3 className="text-[17px] font-bold text-foreground">
                    Test case {editingTest}
                </h3>
                <span className="text-xs text-muted-foreground">
                    Only this test case is changed.
                </span>
            </div>
            <TestTypePills inputs={inputs} outputType={outputType} />
            <p className="text-xs text-muted-foreground">
                The data types are locked. Change a value, or use Clear and paste
                a replacement. It keeps its number, and saving makes the change
                live straight away. Long values show only the first{' '}
                {LARGE_VALUE_PREVIEW_CHARS.toLocaleString()} characters.
            </p>

            {loading ? (
                <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                    <Loader2 size={16} className="animate-spin" />
                    Loading test case {editingTest}...
                </p>
            ) : (
                values.length > 0 && (
                    <TestCaseEntryForm
                        inputs={inputs}
                        outputType={outputType}
                        values={values}
                        fieldErrors={fieldErrors}
                        onChange={edit.updateValue}
                        onCheck={edit.checkValue}
                        disabled={saving}
                    />
                )
            )}

            {/* Like the design: the main button first, then Cancel. */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Button
                    type="button"
                    onClick={edit.saveEdit}
                    disabled={loading || saving || values.length === 0}
                >
                    {saving ? 'Saving...' : 'Save and publish'}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={edit.cancelEdit}
                    disabled={saving}
                >
                    Cancel
                </Button>
            </div>
        </div>
    )
}
