'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from '@/components/ui/use-toast'
import {
    EXAMPLE_VALUE_MAX_CHARS,
    MAX_CODING_EXAMPLES,
} from '@/utils/adminConstants'
import {
    buildExample,
    exampleMatchesSignature,
    fromExampleValue,
    getExampleLiveValueError,
    getExampleValueErrors,
    getExampleValues,
    withFieldError,
} from '@/utils/codingQuestion'
import TestCaseEntryForm from './TestCaseEntryForm'
import { CodingExamplesProps } from './adminResourceComponentType'

/** The example being added ('new'), the position of the one being edited, or null. */
type EditingTarget = number | 'new' | null

/** Shared look of the small boxes that show an example's values. */
const VALUE_BOX_CLASS =
    'max-h-20 overflow-y-auto whitespace-pre-wrap break-all rounded-md bg-muted px-2 py-1 font-mono text-xs text-muted-foreground'

/**
 * "Examples students see": up to MAX_CODING_EXAMPLES short test cases that
 * students see in full under the problem. Run and Submit check them too.
 *
 * - Every example uses the inputs and output type of the published (hidden)
 *   test cases. They cannot be changed here.
 * - Add, edit and delete save straight away (see useCodingExamples). An edit
 *   keeps the example's id, so the server updates that row only.
 * - Examples are not versioned yet. Once the question is used in a chapter or
 *   assessment, saved examples cannot be edited or deleted: the server would
 *   show students' past results next to the new values, or delete those
 *   results. New examples can still be added; they do not touch old results.
 * - Examples saved with other inputs (the server should never allow this) are
 *   shown with a warning and can only be deleted (not while in use).
 */
export default function CodingExamples({
    signature,
    examples,
    lockedReason = null,
    isInUse = false,
}: CodingExamplesProps) {
    const { examples: saved, saving, saveExamples } = examples
    // One type per field: the inputs in order, then the output.
    const fieldTypes = [
        ...signature.inputs.map((input) => input.type),
        signature.output,
    ]

    const [editing, setEditing] = useState<EditingTarget>(null)
    const [values, setValues] = useState<string[]>([])
    const [fieldErrors, setFieldErrors] = useState<Record<number, string>>({})
    const [exampleToDelete, setExampleToDelete] = useState<number | null>(null)
    const [isDeleteAllOpen, setIsDeleteAllOpen] = useState(false)

    const hasMismatch = saved.some(
        (example) => !exampleMatchesSignature(example, signature)
    )
    const isLocked = Boolean(lockedReason) || saving
    const canAdd =
        !isLocked &&
        !hasMismatch &&
        editing === null &&
        saved.length < MAX_CODING_EXAMPLES
    // Editing or deleting a saved example would change or delete students'
    // results for it, so it is only allowed while the question is not in use.
    const canChangeSaved = !isLocked && !hasMismatch && editing === null && !isInUse

    const closeEditor = () => {
        setEditing(null)
        setValues([])
        setFieldErrors({})
    }

    // The example being edited was deleted meanwhile (for example by a change
    // of inputs): close the editor instead of saving into a missing example.
    useEffect(() => {
        if (typeof editing === 'number' && !saved[editing]) {
            setEditing(null)
            setValues([])
            setFieldErrors({})
        }
    }, [saved, editing])

    const startAdd = () => {
        setEditing('new')
        setValues(fieldTypes.map(() => ''))
        setFieldErrors({})
    }

    const startEdit = (index: number) => {
        setEditing(index)
        setValues(getExampleValues(saved[index]))
        setFieldErrors({})
    }

    const updateValue = (fieldIndex: number, value: string) => {
        setValues((previous) =>
            previous.map((item, index) => (index === fieldIndex ? value : item))
        )
        // A changed value is checked again shortly (see TestValueInput).
        setFieldErrors((previous) => withFieldError(previous, fieldIndex, null))
    }

    const checkValue = (fieldIndex: number, value: string) => {
        setFieldErrors((previous) =>
            withFieldError(
                previous,
                fieldIndex,
                getExampleLiveValueError(fieldTypes, fieldIndex, value)
            )
        )
    }

    const handleSave = async () => {
        if (editing === null || isLocked) return
        // The question came into use while the editor was open.
        if (editing !== 'new' && isInUse) return
        const errors = getExampleValueErrors(fieldTypes, values)
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors)
            return
        }

        // An edited example keeps its id, so only its own row is updated.
        const example = buildExample(
            signature,
            values,
            editing === 'new' ? undefined : saved[editing]?.id
        )
        const next =
            editing === 'new'
                ? [...saved, example]
                : saved.map((item, index) => (index === editing ? example : item))
        const error = await saveExamples(next)
        if (error) {
            // The values stay in the form, so the admin can fix them and try again.
            toast.error({ title: 'The example was not saved', description: error })
            return
        }
        toast.success({
            title: editing === 'new' ? 'Example added' : 'Example updated',
            description: 'Students see it under the problem straight away.',
        })
        closeEditor()
    }

    const confirmDelete = async () => {
        if (exampleToDelete === null || isInUse) return
        const index = exampleToDelete
        setExampleToDelete(null)
        const error = await saveExamples(saved.filter((_, i) => i !== index))
        if (error) {
            toast.error({ title: 'The example was not deleted', description: error })
            return
        }
        toast.success({
            title: `Example ${index + 1} deleted`,
            description: 'Students no longer see it.',
        })
    }

    const confirmDeleteAll = async () => {
        setIsDeleteAllOpen(false)
        if (isInUse) return
        const error = await saveExamples([])
        if (error) {
            toast.error({ title: 'The examples were not deleted', description: error })
            return
        }
        toast.success({
            title: 'Examples deleted',
            description: 'Add new ones that use the current inputs.',
        })
    }

    return (
        <section
            aria-labelledby="coding-examples-title"
            className="space-y-3 rounded-lg border border-border bg-card p-4 text-left"
        >
            <div className="space-y-1">
                <h3
                    id="coding-examples-title"
                    className="text-lg font-semibold text-foreground"
                >
                    Examples students see{' '}
                    <span className="text-sm font-normal text-muted-foreground">
                        (optional)
                    </span>
                </h3>
                <p className="text-sm text-muted-foreground">
                    Short examples shown in full to students under the problem,
                    to explain it. Run and Submit check them too, next to the
                    hidden test cases. Up to {MAX_CODING_EXAMPLES} examples.
                </p>
            </div>

            {lockedReason && (
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                    <Lock size={14} className="mt-0.5 shrink-0" />
                    {lockedReason}
                </p>
            )}

            {isInUse && saved.length > 0 && (
                <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                    <Lock size={14} className="mt-0.5 shrink-0" />
                    This question is used in a chapter or assessment. Examples
                    are not versioned yet, so saved examples cannot be edited or
                    deleted: that would change or delete students&apos; past
                    results. You can still add a new example.
                </p>
            )}

            {hasMismatch && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-md border border-border bg-muted p-3"
                >
                    <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
                    <div className="space-y-2 text-sm text-foreground">
                        <p>
                            These examples use different inputs or types from the
                            hidden test cases, so they cannot be edited. Delete
                            them, then add new ones.
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="text-destructive hover:text-destructive"
                            disabled={isLocked || isInUse}
                            onClick={() => setIsDeleteAllOpen(true)}
                        >
                            Delete all examples
                        </Button>
                    </div>
                </div>
            )}

            {saved.length === 0 && editing === null && (
                <p className="text-sm text-muted-foreground">
                    No examples yet. Students see only the problem statement.
                </p>
            )}

            {saved.length > 0 && (
                <ul className="space-y-2" aria-label="Examples students see">
                    {saved.map((example, index) => (
                        <li
                            key={index}
                            className="flex items-start gap-3 rounded-lg border border-border p-3"
                        >
                            <span className="shrink-0 pt-0.5 text-sm font-semibold text-foreground">
                                Example {index + 1}
                            </span>
                            {/* Values wrap inside small boxes, so the dialog keeps its width. */}
                            <div className="min-w-0 flex-1 space-y-1 text-sm">
                                <span className="block font-medium text-foreground">
                                    Input
                                </span>
                                <p className={VALUE_BOX_CLASS}>
                                    {example.inputs
                                        .map(
                                            (input) =>
                                                `${input.parameterName} = ${fromExampleValue(input.parameterType, input.parameterValue)}`
                                        )
                                        .join('\n')}
                                </p>
                                <span className="block font-medium text-foreground">
                                    Output
                                </span>
                                <p className={VALUE_BOX_CLASS}>
                                    {fromExampleValue(
                                        example.expectedOutput.parameterType,
                                        example.expectedOutput.parameterValue
                                    )}
                                </p>
                            </div>
                            <div className="flex shrink-0 gap-1">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Edit example ${index + 1}`}
                                    disabled={!canChangeSaved}
                                    onClick={() => startEdit(index)}
                                >
                                    <Pencil size={16} />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Delete example ${index + 1}`}
                                    className="text-destructive hover:text-destructive"
                                    disabled={!canChangeSaved}
                                    onClick={() => setExampleToDelete(index)}
                                >
                                    <Trash2 size={16} />
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {editing !== null ? (
                <div className="space-y-4 rounded-md border border-border p-3">
                    <div className="space-y-1">
                        <h4 className="font-semibold text-foreground">
                            {editing === 'new'
                                ? 'New example'
                                : `Edit example ${editing + 1}`}
                        </h4>
                        <p className="text-xs text-muted-foreground">
                            Use small values a student can follow, up to{' '}
                            {EXAMPLE_VALUE_MAX_CHARS} characters each. The inputs
                            and types are the same as the hidden test cases.
                        </p>
                    </div>
                    <TestCaseEntryForm
                        idPrefix="example-field"
                        inputs={signature.inputs}
                        outputType={signature.output}
                        values={values}
                        fieldErrors={fieldErrors}
                        onChange={updateValue}
                        onCheck={checkValue}
                        disabled={isLocked}
                    />
                    <div className="flex justify-end gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={closeEditor}
                            disabled={saving}
                        >
                            Cancel
                        </Button>
                        <Button type="button" onClick={handleSave} disabled={isLocked}>
                            {saving ? 'Saving...' : 'Save example'}
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="flex flex-wrap items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={startAdd}
                        disabled={!canAdd}
                    >
                        <Plus size={16} className="mr-2" />
                        Add example
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        {saved.length} of {MAX_CODING_EXAMPLES} examples
                    </span>
                </div>
            )}

            <AlertDialog
                open={exampleToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) setExampleToDelete(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete example {(exampleToDelete ?? 0) + 1}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Students stop seeing it straight away.
                            {exampleToDelete !== null &&
                                exampleToDelete < saved.length - 1 &&
                                ` Example ${exampleToDelete + 2} becomes example ${exampleToDelete + 1}.`}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={confirmDelete}
                        >
                            Delete example
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={isDeleteAllOpen} onOpenChange={setIsDeleteAllOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete all examples?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Students stop seeing them straight away. The hidden
                            test cases are not changed.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep them</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={confirmDeleteAll}
                        >
                            Delete all examples
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    )
}
