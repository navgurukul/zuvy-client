'use client'

import { Loader2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LARGE_VALUE_PREVIEW_CHARS } from '@/utils/adminConstants'
import TestCaseEntryForm from './TestCaseEntryForm'
import TestSizeMeters from './TestSizeMeters'
import { LiveTestCaseEditorProps } from './adminResourceComponentType'

/**
 * Edits one live test case inside the edit dialog. The fields are the same as
 * on the test-case page; the data types are shown but cannot be changed here.
 * "Save and publish" makes the change live straight away (see useLiveTestCaseEdit).
 */
export default function LiveTestCaseEditor({
    inputs,
    outputType,
    edit,
}: LiveTestCaseEditorProps) {
    const { editingTest, values, fieldErrors, error, loading, saving } = edit

    return (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4">
            <div className="space-y-1">
                <h3 className="text-lg font-semibold text-foreground">
                    Edit test case {editingTest}
                </h3>
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                    <Lock size={14} className="mt-0.5 shrink-0" />
                    Only this test case changes, and it keeps its number. Data
                    types are locked. Saving makes the change live straight away.
                    Long values show only the first{' '}
                    {LARGE_VALUE_PREVIEW_CHARS.toLocaleString()} characters; use
                    Clear to replace one.
                </p>
            </div>

            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}

            {loading ? (
                <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                    <Loader2 size={16} className="animate-spin" />
                    Loading test case {editingTest}...
                </p>
            ) : (
                values.length > 0 && (
                    <>
                        <TestSizeMeters sizes={edit.sizes} />
                        <TestCaseEntryForm
                            inputs={inputs}
                            outputType={outputType}
                            values={values}
                            fieldErrors={fieldErrors}
                            onChange={edit.updateValue}
                            onCheck={edit.checkValue}
                            disabled={saving}
                        />
                    </>
                )
            )}

            <div className="flex justify-end gap-2">
                <Button
                    type="button"
                    variant="outline"
                    onClick={edit.cancelEdit}
                    disabled={saving}
                >
                    Cancel
                </Button>
                <Button
                    type="button"
                    onClick={edit.saveEdit}
                    disabled={loading || saving || values.length === 0}
                >
                    {saving ? 'Saving...' : 'Save and publish'}
                </Button>
            </div>
        </div>
    )
}
