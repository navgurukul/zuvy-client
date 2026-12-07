'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import * as z from 'zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Lock, Plus, Trash2 } from 'lucide-react'
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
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
import { useOpenTestUpload } from '@/app/[admin]/hooks/useOpenTestUpload'
import { useRemoveTestInputs } from '@/app/[admin]/hooks/useRemoveTestInputs'
import {
    InlineTestCase,
    TestSetupChange,
    TestSetupInput,
} from '@/app/[admin]/hooks/hookType'
import {
    CODING_DATA_TYPES,
    EXAMPLES_IN_USE_MESSAGE,
    MAX_TEST_CASES,
    MAX_TEST_INPUTS,
    MIN_TEST_CASES,
    MIN_TEST_INPUTS,
    TEST_CASES_MESSAGE_TYPES,
    TEST_UPLOAD_START_FROM,
} from '@/utils/adminConstants'
import {
    getLiveTestChangeErrorMessage,
    getNextInputName,
    getTestCasesPagePath,
    getTestSetupChange,
    isLiveTestsOutOfDate,
    releaseTestCasesTab,
    reserveTestCasesTab,
    sanitizeTestCountInput,
    showTestCasesTab,
    testSetupSchemaShape,
    withoutExampleIds,
} from '@/utils/codingQuestion'
import { TestSetupEditorProps } from './adminResourceComponentType'

const setupSchema = z.object({ ...testSetupSchemaShape })
type SetupValues = z.infer<typeof setupSchema>

/** A change the admin asked for, waiting for them to confirm it. */
type PendingChange = {
    change: Exclude<TestSetupChange, { kind: 'none' } | { kind: 'fewer-tests' }>
    setup: { inputs: TestSetupInput[]; output: string; testCount: number }
}

/**
 * Changes the inputs, the data types or the number of test cases of a
 * question, from the edit dialog. It also sets up a question that has no live
 * test cases yet.
 *
 * What happens depends on the change (see getTestSetupChange):
 * - Only inputs removed: after confirming, they are removed from every live
 *   test case straight away. No new tab.
 * - More test cases, same inputs: a session opens as a copy of the live test
 *   cases, and the admin adds the new ones in the test-case tab.
 * - A type changed, an input was added, or the output type changed: a session
 *   opens empty, and the admin enters every test case again in the test-case
 *   tab (values whose type did not change are prefilled there).
 *
 * The live test cases stay as they are until that session is published.
 * Existing inputs cannot be renamed, because their name links them to their
 * old values.
 *
 * Examples students see use the current inputs, and the server refuses a
 * change of inputs or types while they exist. So every change except "more
 * test cases" deletes them first (the confirmation says so). If the change
 * then fails, they are put back. Once a session is open they stay deleted:
 * the admin adds new ones after publishing.
 *
 * Examples are not versioned yet, and deleting one also deletes students'
 * results for it. So while the question is in use and has examples, only
 * "more test cases" is allowed here.
 */
export default function TestSetupEditor({
    questionId,
    activeSet,
    examples,
    isInUse,
    onCancel,
    onApplied,
    onOutOfDate,
    postMessage,
}: TestSetupEditorProps) {
    // `admin` is the role segment of the URL ([admin] folder), e.g. "admin".
    const { admin: roleSegment, organizationId } = useParams()
    const testCasesUrl = getTestCasesPagePath(
        String(roleSegment),
        Number(organizationId),
        questionId
    )
    const { openTestUpload, loading: opening } = useOpenTestUpload()
    const { removeTestInputs, removing } = useRemoveTestInputs(questionId)
    const isBusy = opening || removing || examples.saving
    const exampleCount = examples.examples.length
    // A change of inputs or types would delete the examples (and students'
    // results for them), which is not allowed while the question is in use.
    const examplesBlockChanges = isInUse && exampleCount > 0

    const [pending, setPending] = useState<PendingChange | null>(null)

    const form = useForm<SetupValues>({
        resolver: zodResolver(setupSchema),
        // Start from the live setup; a question with none starts like the create form.
        defaultValues: activeSet
            ? {
                  inputs: activeSet.signature.inputs.map((input, index) => ({
                      name: input.name,
                      type: input.type as SetupValues['outputType'],
                      from: index,
                  })),
                  outputType: activeSet.signature.output as SetupValues['outputType'],
                  testCount: String(activeSet.testCount),
              }
            : {
                  inputs: [{ name: getNextInputName([]), type: 'int', from: null }],
                  outputType: 'int',
                  testCount: '',
              },
    })
    const {
        fields: inputFields,
        append: appendInput,
        remove: removeInput,
    } = useFieldArray({ control: form.control, name: 'inputs' })

    const handleAddInput = () => {
        const usedNames = form.getValues('inputs').map((input) => input.name)
        appendInput({ name: getNextInputName(usedNames), type: 'int', from: null })
    }

    const handleValid = (values: SetupValues) => {
        const setup = {
            inputs: values.inputs.map(({ name, type, from }) => ({
                name,
                type,
                from: from ?? null,
            })),
            output: values.outputType,
            testCount: Number(values.testCount),
        }
        const change = getTestSetupChange(activeSet, setup)
        if (change.kind === 'none') {
            toast.info({ title: 'Nothing changed', description: 'The test cases stay as they are.' })
            onCancel()
            return
        }
        if (change.kind === 'fewer-tests') {
            form.setError('testCount', {
                message: `To have fewer test cases, delete them from the list instead. There are ${activeSet?.testCount} now.`,
            })
            return
        }
        if (examplesBlockChanges && change.kind !== 'add-tests') {
            toast.error({
                title: 'This change is not allowed',
                description: EXAMPLES_IN_USE_MESSAGE,
            })
            return
        }
        setPending({ change, setup })
    }

    /**
     * Deletes the examples before a change of inputs or types. Resolves to the
     * deleted examples (so they can be put back), or null when they could not
     * be deleted; then nothing was changed and the admin has been told.
     */
    const clearExamples = async (): Promise<InlineTestCase[] | null> => {
        const previous = examples.examples
        if (previous.length === 0) return previous
        const error = await examples.saveExamples([])
        if (error) {
            toast.error({
                title: 'Nothing was changed',
                description: `The examples students see must be deleted before the inputs or types change, and they could not be: ${error}`,
            })
            return null
        }
        return previous
    }

    /** Puts the examples back after the change failed. Returns a sentence to add to the error message. */
    const restoreExamples = async (previous: InlineTestCase[]) => {
        if (previous.length === 0) return ''
        // Their rows were deleted, so they are added again as new examples
        // (the server would skip an old id instead of adding it).
        const error = await examples.saveExamples(withoutExampleIds(previous))
        return error
            ? ' The examples students see were deleted and could not be put back. Add them again.'
            : ' The examples students see were put back.'
    }

    const applyRemoval = async (keep: Array<{ name: string; from: number }>) => {
        if (!activeSet) return
        const previousExamples = await clearExamples()
        if (previousExamples === null) return
        const { result, error } = await removeTestInputs(keep, activeSet.version)
        if (error) {
            const examplesNote = await restoreExamples(previousExamples)
            toast.error({
                title: 'The inputs were not removed',
                description: `${getLiveTestChangeErrorMessage(error)}${examplesNote}`,
            })
            if (isLiveTestsOutOfDate(error)) onOutOfDate()
            return
        }
        toast.success({
            title: 'Inputs removed',
            description: `All ${result.testCount} test cases are live without them (version ${result.version}).`,
        })
        onApplied()
    }

    /**
     * Opens the session for the change. `previousExamples` are the examples
     * deleted just before it; they are put back if the session does not open.
     */
    const openSession = async (
        tab: Window | null,
        setup: PendingChange['setup'],
        copyLiveTests: boolean,
        previousExamples: InlineTestCase[]
    ) => {
        const result = await openTestUpload(questionId, {
            inputs: setup.inputs.map(({ name, type }) => ({ name, type })),
            output: setup.output,
            testCount: setup.testCount,
            baseVersion: activeSet?.version ?? null,
            startFrom: copyLiveTests
                ? TEST_UPLOAD_START_FROM.ACTIVE
                : TEST_UPLOAD_START_FROM.EMPTY,
        })

        if (result.status === 'opened') {
            postMessage(TEST_CASES_MESSAGE_TYPES.SESSION_OPENED, result.session.uploadId)
            if (tab) {
                showTestCasesTab(tab, testCasesUrl)
            }
            toast.success({
                title: 'Test session opened',
                description: tab
                    ? 'Continue in the test-case tab. Nothing changes until you publish there.'
                    : 'Your browser blocked the new tab. Use "Resume in test-case tab" to open it.',
            })
            onApplied()
            return
        }

        releaseTestCasesTab(tab)
        const examplesNote = await restoreExamples(previousExamples)
        if (result.status === 'in-progress') {
            toast.error({
                title: 'A test session is already open',
                description: `Publish or discard it first, then try again.${examplesNote}`,
            })
            onOutOfDate()
            return
        }
        toast.error({
            title: 'Could not open a test session',
            description: `${getLiveTestChangeErrorMessage(result.error)}${examplesNote}`,
        })
        if (isLiveTestsOutOfDate(result.error)) onOutOfDate()
    }

    /** Deletes the examples if the change needs it, then opens the session. */
    const startSession = async (
        tab: Window | null,
        setup: PendingChange['setup'],
        copyLiveTests: boolean
    ) => {
        // More test cases with the same inputs keep the examples. Any other
        // change gives the test cases new inputs or types, so they go first.
        const previousExamples = copyLiveTests ? [] : await clearExamples()
        if (previousExamples === null) {
            releaseTestCasesTab(tab)
            return
        }
        await openSession(tab, setup, copyLiveTests, previousExamples)
    }

    const confirmChange = () => {
        if (!pending) return
        const { change, setup } = pending
        setPending(null)
        if (change.kind === 'remove-inputs') {
            applyRemoval(change.keep)
            return
        }
        // Reserve the tab now, while this still counts as a click (see reserveTestCasesTab).
        const tab = reserveTestCasesTab(questionId)
        startSession(tab, setup, change.kind === 'add-tests')
    }

    /**
     * Added to the confirmation when the change deletes the examples students
     * see (every change except more test cases with the same inputs).
     */
    const getExamplesNote = (change: PendingChange['change']) => {
        if (exampleCount === 0 || change.kind === 'add-tests') return ''
        const examplesText =
            exampleCount === 1
                ? 'The example students see uses the current inputs, so it is deleted first.'
                : `The ${exampleCount} examples students see use the current inputs, so they are deleted first.`
        return change.kind === 'remove-inputs'
            ? ` ${examplesText} Add new examples once the inputs are removed.`
            : ` ${examplesText} Add new examples once the new test cases are published. If you discard the session instead, add the examples again.`
    }

    /** Title, text and button of the confirmation, for each kind of change. */
    const describePending = (pendingChange: PendingChange) => {
        const { change, setup } = pendingChange
        if (change.kind === 'remove-inputs') {
            const removed = (activeSet?.signature.inputs ?? [])
                .filter((_, index) => !change.keep.some((input) => input.from === index))
                .map((input) => input.name)
            return {
                title: `Remove ${removed.join(', ')} from every test case?`,
                description:
                    'This applies straight away, as a new version of the live test cases. All other values stay as they are.',
                action: 'Remove inputs',
            }
        }
        if (change.kind === 'add-tests') {
            const added = setup.testCount - (activeSet?.testCount ?? 0)
            return {
                title: `Add ${added} more test case${added > 1 ? 's' : ''}?`,
                description: `A test session opens in a new tab with the current ${activeSet?.testCount} test cases already saved. Add the new ones there and publish. The current test cases stay live until then.`,
                action: 'Open test-case tab',
            }
        }
        if (!activeSet) {
            return {
                title: 'Start adding test cases?',
                description: `A test session opens in a new tab. Add the ${setup.testCount} test cases there one at a time, then publish them together.`,
                action: 'Open test-case tab',
            }
        }
        return {
            title: 'Replace the test cases with the new inputs and types?',
            description: `A test session opens in a new tab, where every test case is entered again. Values whose type did not change are filled in for you, and new or changed fields are highlighted. The current test cases stay live until you publish. Discarding the session keeps them as they are.`,
            action: 'Open test-case tab',
        }
    }
    const pendingText = pending ? describePending(pending) : null
    const pendingDescription = pending && pendingText
        ? `${pendingText.description}${getExamplesNote(pending.change)}`
        : ''

    return (
        <Form {...form}>
            <div
                className="space-y-4 rounded-lg border border-border bg-card p-4"
                // This editor sits inside the edit dialog's <form>. Enter in a
                // box here must not submit that form (Update Question).
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
                        event.preventDefault()
                    }
                }}
            >
                <div className="space-y-1">
                    <h3 className="text-lg font-semibold text-foreground">
                        {activeSet ? 'Change inputs and types' : 'Set up test cases'}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        {activeSet
                            ? 'Remove inputs, add inputs, change data types or add more test cases. The current test cases stay live until the change is applied or published.'
                            : 'Choose the name and data type of each input and of the output, and how many test cases there will be.'}
                    </p>
                    {examplesBlockChanges && (
                        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
                            <Lock size={14} className="mt-0.5 shrink-0" />
                            {EXAMPLES_IN_USE_MESSAGE}
                        </p>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {inputFields.map((inputField, index) => {
                        // Existing inputs keep their name; it links them to their old values.
                        const isExisting =
                            inputField.from !== null && inputField.from !== undefined
                        return (
                            <div
                                key={inputField.id}
                                className="rounded-md border border-border p-3"
                            >
                                <div className="mb-2 flex min-h-8 items-center justify-between">
                                    <span className="text-sm font-semibold">
                                        Input {index + 1}
                                        {!isExisting && activeSet && (
                                            <span className="ml-2 text-xs font-normal text-warning">
                                                New
                                            </span>
                                        )}
                                    </span>
                                    {inputFields.length > MIN_TEST_INPUTS && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                            aria-label={`Remove input ${index + 1}`}
                                            onClick={() => removeInput(index)}
                                            disabled={isBusy}
                                        >
                                            <Trash2 size={16} />
                                        </Button>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <FormField
                                        control={form.control}
                                        name={`inputs.${index}.name`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="flex items-center gap-1 text-xs text-muted-foreground">
                                                    Name
                                                    {isExisting && (
                                                        <Lock size={12} aria-label="Cannot be renamed" />
                                                    )}
                                                </FormLabel>
                                                <FormControl>
                                                    <Input
                                                        placeholder="e.g. nums"
                                                        autoComplete="off"
                                                        spellCheck={false}
                                                        {...field}
                                                        disabled={isExisting || isBusy}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name={`inputs.${index}.type`}
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel className="text-xs text-muted-foreground">
                                                    Type
                                                </FormLabel>
                                                <Select
                                                    value={field.value}
                                                    onValueChange={field.onChange}
                                                    disabled={isBusy}
                                                >
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Input type" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {CODING_DATA_TYPES.map((type) => (
                                                            <SelectItem key={type} value={type}>
                                                                {type}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </div>
                        )
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Button
                        type="button"
                        onClick={handleAddInput}
                        disabled={inputFields.length >= MAX_TEST_INPUTS || isBusy}
                        className="border border-input bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    >
                        <Plus size={16} className="mr-2" />
                        Add Input
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        {inputFields.length} of {MAX_TEST_INPUTS} inputs
                    </span>
                </div>
                {activeSet && (
                    <p className="text-xs text-muted-foreground">
                        Existing inputs cannot be renamed. An input keeps its old
                        values when its type stays the same.
                    </p>
                )}

                <Separator />

                <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                    <FormField
                        control={form.control}
                        name="outputType"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Output type</FormLabel>
                                <Select
                                    value={field.value}
                                    onValueChange={field.onChange}
                                    disabled={isBusy}
                                >
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Output type" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {CODING_DATA_TYPES.map((type) => (
                                            <SelectItem key={type} value={type}>
                                                {type}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="testCount"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Number of test cases</FormLabel>
                                <FormControl>
                                    <Input
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        maxLength={2}
                                        placeholder={`${MIN_TEST_CASES} to ${MAX_TEST_CASES}`}
                                        {...field}
                                        disabled={isBusy}
                                        onChange={(event) =>
                                            field.onChange(
                                                sanitizeTestCountInput(event.target.value)
                                            )
                                        }
                                    />
                                </FormControl>
                                <FormMessage />
                                <p className="text-xs text-muted-foreground">
                                    Between {MIN_TEST_CASES} and {MAX_TEST_CASES}.
                                </p>
                            </FormItem>
                        )}
                    />
                </div>

                <div className="flex justify-end gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancel}
                        disabled={isBusy}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        onClick={form.handleSubmit(handleValid)}
                        disabled={isBusy}
                    >
                        {isBusy ? 'Applying...' : 'Apply changes'}
                    </Button>
                </div>
            </div>

            <AlertDialog
                open={pending !== null}
                onOpenChange={(open) => {
                    if (!open) setPending(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{pendingText?.title}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {pendingDescription}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Go back</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmChange}>
                            {pendingText?.action}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Form>
    )
}
