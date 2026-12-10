'use client'

import { useRef, useState } from 'react'
import * as z from 'zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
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
import {
    SelectValue,
    SelectTrigger,
    SelectContent,
    SelectContentWithScrollArea,
    SelectItem,
    Select,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Lock, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NewCodingProblemFormProps } from './adminResourceComponentType'
import {
    TEST_CARD_CLASS,
    TEST_CARD_HEAD_CLASS,
    TEST_CARD_SUB_CLASS,
    TEST_CARD_TITLE_CLASS,
    TEST_FIELD_LABEL_CLASS,
    TEST_LOCK_BOX_CLASS,
    TEST_SECTION_TITLE_CLASS,
    TEST_TABS_LIST_CLASS,
    TEST_TABS_TRIGGER_CLASS,
} from './testCaseStyles'
import CodingExamples from './CodingExamples'
import TestUploadLauncher from './TestUploadLauncher'
import { useActiveTestSet } from '@/app/[admin]/hooks/useActiveTestSet'
import { useCodingExamples } from '@/app/[admin]/hooks/useCodingExamples'
import { useCreateCodingQuestion } from '@/app/[admin]/hooks/useCreateCodingQuestion'
import { useEditCodingQuestion } from '@/app/[admin]/hooks/useEditCodingQuestion'
import { CodingQuestionDetails } from '@/app/[admin]/hooks/hookType'
import { useParams } from 'next/navigation'
import {
    areSameCodingDetails,
    getNextInputName,
    parseTestPlan,
    sanitizeTestCountInput,
    testSetupSchemaShape,
    toCodingQuestionDetails,
} from '@/utils/codingQuestion'
import {
    CODING_DATA_TYPES,
    CODING_DETAIL_FIELDS,
    MAX_TEST_CASES,
    MAX_TEST_INPUTS,
    MIN_TEST_CASES,
    MIN_TEST_INPUTS,
    TEST_SETUP_FIELDS,
} from '@/utils/adminConstants'

const noSpecialCharacters = /^[a-zA-Z0-9\s]*$/

const formSchema = z.object({
    // ---- Details tab ----
    title: z
        .string()
        .min(5, 'Title must be at least 5 characters long.')
        .max(60, 'Title must be at most 60 characters long.')
        .refine((value) => noSpecialCharacters.test(value), {
            message: 'Title must not contain special characters.',
        })
        .refine((value) => !/^\d/.test(value), {
            message: 'Title must not start with a number.',
        }),
    problemStatement: z
        .string()
        .min(10, 'Problem statement must be at least 10 characters long.'),
    constraints: z
        .string()
        .min(5, 'Constraints must be at least 5 characters long.'),
    difficulty: z.enum(['Easy', 'Medium', 'Hard'], {
        required_error: 'You need to select a Difficulty type.',
    }),
    topics: z.number().min(1, 'You need to select a Topic'),

    // ---- Test Cases tab: the setup every test case will follow ----
    // (inputs, outputType, testCount; shared with the edit dialog)
    ...testSetupSchemaShape,
})

type FormValues = z.infer<typeof formSchema>

const DEFAULT_VALUES: FormValues = {
    title: '',
    problemStatement: '',
    constraints: '',
    difficulty: 'Easy',
    topics: 0,
    inputs: [{ name: getNextInputName([]), type: 'int' }],
    outputType: 'int',
    testCount: '',
}

export default function NewCodingProblemForm({
    tags,
    setIsDialogOpen,
    filteredCodingQuestions,
    setCodingQuestions,
    selectedOptions,
    difficulty,
    offset,
    position,
}: NewCodingProblemFormProps) {
    const { createQuestion, loading: creating } = useCreateCodingQuestion()
    const { editQuestion, loading: updating } = useEditCodingQuestion()
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [activeTab, setActiveTab] = useState('details')

    // Set once the Details tab is saved: the question's ID and the details as
    // last saved. Saving again updates this question instead of creating a new one.
    const [savedQuestion, setSavedQuestion] = useState<{
        id: number
        details: CodingQuestionDetails
    } | null>(null)
    // True once a test session is open. Its setup is fixed from then on.
    const [isSessionStarted, setIsSessionStarted] = useState(false)
    // True once the test-case tab says the test cases were published.
    const [isPublished, setIsPublished] = useState(false)
    const isSaving = creating || updating
    // True from the moment Save is clicked until the request finishes.
    const savingRef = useRef(false)
    // The test setup can be changed only after the question exists and before
    // a session is opened for it.
    const isSetupLocked = !savedQuestion || isSessionStarted

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: DEFAULT_VALUES,
    })

    const {
        fields: inputFields,
        append: appendInput,
        remove: removeInput,
    } = useFieldArray({ control: form.control, name: 'inputs' })

    const handleAddInput = () => {
        const usedNames = form.getValues('inputs').map((input) => input.name)
        appendInput({ name: getNextInputName(usedNames), type: 'int' })
    }

    /** Shows the new or changed question in the list behind the dialog. */
    const refreshList = () =>
        filteredCodingQuestions(
            setCodingQuestions,
            orgId,
            offset,
            position,
            difficulty,
            selectedOptions,
            '',
            ''
        )

    // Examples students see can be added once the test cases are published:
    // they must use the published inputs and types, loaded here at that point.
    const publishedTests = useActiveTestSet(savedQuestion?.id ?? 0, isPublished)
    const codingExamples = useCodingExamples({
        questionId: savedQuestion?.id ?? 0,
        initialExamples: [],
        // Sent with every examples save, unchanged (the update request needs them).
        getDetails: () => savedQuestion?.details ?? null,
        onSaved: refreshList,
    })

    /** The test-case tab published the test cases (again): load their inputs and types. */
    const handlePublished = () => {
        if (isPublished) publishedTests.refetch({ silent: true })
        else setIsPublished(true)
    }

    /**
     * "Save" on the Details tab. Only the question details are sent, never
     * test cases.
     * - First save: creates the question and keeps its ID.
     * - Later saves: update the same question, or send nothing when the
     *   details did not change.
     * Then it moves on to the Test Cases tab. On failure the hook shows the
     * error, and everything entered stays in the form.
     */
    const handleSaveDetails = async () => {
        // A quick second click (or Enter) must never create a second question.
        if (savingRef.current) return
        savingRef.current = true
        try {
            const isValid = await form.trigger([...CODING_DETAIL_FIELDS])
            if (!isValid) return

            const details = toCodingQuestionDetails(form.getValues())
            const now = new Date().toISOString()

            if (!savedQuestion) {
                const created = await createQuestion({
                    ...details,
                    content: {},
                    createdAt: now,
                    updatedAt: now,
                })
                if (!created) return
                setSavedQuestion({ id: created.id, details })
            } else if (areSameCodingDetails(details, savedQuestion.details)) {
                setActiveTab('testcases')
                return
            } else {
                const updated = await editQuestion(orgId, savedQuestion.id, {
                    ...details,
                    content: {},
                    updatedAt: now,
                })
                if (!updated) return
                setSavedQuestion({ id: savedQuestion.id, details })
            }

            setActiveTab('testcases')
            await refreshList()
        } finally {
            savingRef.current = false
        }
    }

    /**
     * Gives the launcher the test setup when "Add Test Cases" is clicked. It
     * checks the values without waiting (see parseTestPlan); when they are
     * invalid, it asks the form to show the errors under the fields.
     */
    const getTestPlan = () => {
        const values = form.getValues()
        const testPlan = parseTestPlan(values)
        // Show what is wrong, or clear errors left from an earlier try (the
        // form only checks again on typing after a real submit).
        if (testPlan) form.clearErrors([...TEST_SETUP_FIELDS])
        else form.trigger([...TEST_SETUP_FIELDS])
        return testPlan
    }

    return (
        <main className="flex flex-col p-3 w-full h-[600px] items-center text-foreground">
            <Form {...form}>
                <form
                    // Enter in a Details field saves the details. Elsewhere it does nothing.
                    onSubmit={(event) => {
                        event.preventDefault()
                        if (activeTab === 'details') handleSaveDetails()
                    }}
                    className="w-full flex flex-col gap-4"
                >
                    <Tabs
                        value={activeTab}
                        onValueChange={setActiveTab}
                        className="w-full"
                    >
                        <TabsList className={TEST_TABS_LIST_CLASS}>
                            <TabsTrigger
                                value="details"
                                className={TEST_TABS_TRIGGER_CLASS}
                            >
                                Details
                            </TabsTrigger>

                            <TabsTrigger
                                value="testcases"
                                className={TEST_TABS_TRIGGER_CLASS}
                            >
                                Test Cases
                            </TabsTrigger>
                        </TabsList>

                        {/* Details Tab: saved on its own with the Save button below. */}
                        <TabsContent value="details" className="mt-6">
                            <fieldset
                                disabled={isSaving}
                                className="min-w-0 space-y-4"
                            >
                                <FormField
                                    control={form.control}
                                    name="title"
                                    render={({ field }) => (
                                        <FormItem className="text-left">
                                            <FormLabel>Title</FormLabel>
                                            <FormControl>
                                                <Input
                                                    placeholder="Title"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="problemStatement"
                                    render={({ field }) => (
                                        <FormItem className="text-left">
                                            <FormLabel>Problem Statement</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Write the Detailed Description Here"
                                                    className="h-[150px]"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="constraints"
                                    render={({ field }) => (
                                        <FormItem className="text-left">
                                            <FormLabel>Constraints</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Write the Constraints Here"
                                                    className="min-h-[100px]"
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="difficulty"
                                    render={({ field }) => (
                                        <FormItem className="space-y-3 text-left">
                                            <FormLabel>Difficulty</FormLabel>
                                            <FormControl>
                                                <RadioGroup
                                                    onValueChange={field.onChange}
                                                    defaultValue={field.value}
                                                    disabled={isSaving}
                                                    className="flex space-y-1"
                                                >
                                                    {(['Easy', 'Medium', 'Hard'] as const).map(
                                                        (level) => (
                                                            <FormItem
                                                                key={level}
                                                                className="flex items-center space-x-1 space-y-0 ml-2"
                                                            >
                                                                <FormControl>
                                                                    <RadioGroupItem
                                                                        value={level}
                                                                        className="text-primary border-primary"
                                                                    />
                                                                </FormControl>
                                                                <FormLabel className="font-normal">
                                                                    {level}
                                                                </FormLabel>
                                                            </FormItem>
                                                        )
                                                    )}
                                                </RadioGroup>
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <FormField
                                    control={form.control}
                                    name="topics"
                                    render={({ field }) => (
                                        <FormItem className="text-left w-full !mb-12">
                                            <FormLabel>Topics</FormLabel>
                                            <Select
                                                value={
                                                    field.value && field.value !== 0
                                                        ? tags.find((tag: any) => tag.id === field.value)?.tagName || ''
                                                        : ''
                                                }
                                                onValueChange={(value) => {
                                                    const selectedTag = tags.find(
                                                        (tag: any) =>
                                                            tag?.tagName === value
                                                    )
                                                    if (selectedTag) {
                                                        field.onChange(
                                                            selectedTag.id
                                                        )
                                                    }
                                                }}
                                                disabled={isSaving}
                                            >
                                                <FormControl>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Choose Topic" />
                                                    </SelectTrigger>
                                                </FormControl>
                                                <SelectContentWithScrollArea>
                                                    {tags
                                                        .filter((tag: any) => tag.id !== -1) // Filter out "All Topics"
                                                        .map((tag: any) => (
                                                            <SelectItem
                                                                key={tag.id}
                                                                value={tag?.tagName}
                                                            >
                                                                {tag?.tagName}
                                                            </SelectItem>
                                                        ))}
                                                </SelectContentWithScrollArea>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </fieldset>

                            <div className="space-y-3 border-t border-border pt-4 text-left">
                                <p className="text-sm text-muted-foreground">
                                    {savedQuestion
                                        ? 'The question is saved. Save changes updates its details; test cases are never changed here.'
                                        : 'Save creates the question. You then set up its test cases on the Test Cases tab.'}
                                </p>
                                <div className="flex justify-end gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setIsDialogOpen(false)}
                                    >
                                        {savedQuestion ? 'Close' : 'Cancel'}
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={handleSaveDetails}
                                        disabled={isSaving}
                                    >
                                        {isSaving
                                            ? 'Saving...'
                                            : savedQuestion
                                              ? 'Save changes'
                                              : 'Save'}
                                    </Button>
                                </div>
                            </div>
                        </TabsContent>

                        {/* Test Cases Tab: choose the setup here; the cases themselves are added on a separate page. */}
                        <TabsContent
                            value="testcases"
                            className="space-y-4 mt-6 mb-12 text-left"
                        >
                            <h2 className={TEST_SECTION_TITLE_CLASS}>Test Cases</h2>
                            {!savedQuestion && (
                                <div role="status" className={TEST_LOCK_BOX_CLASS}>
                                    <Lock size={14} className="shrink-0" aria-hidden="true" />
                                    <span className="min-w-0 flex-1">
                                        Save the details first. The question must exist before test cases can be added.
                                    </span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-8 bg-card text-foreground"
                                        onClick={() => setActiveTab('details')}
                                    >
                                        Go to Details
                                    </Button>
                                </div>
                            )}
                            <fieldset
                                disabled={isSetupLocked}
                                className={cn('min-w-0', TEST_CARD_CLASS)}
                            >
                                <div className={TEST_CARD_HEAD_CLASS}>
                                    <div>
                                        <h3 className={TEST_CARD_TITLE_CLASS}>
                                            Inputs and output
                                        </h3>
                                        <p className={TEST_CARD_SUB_CLASS}>
                                            Choose the name and data type of each input and the data type of the output. Every test case follows this.
                                        </p>
                                    </div>
                                </div>
                                {isSessionStarted && (
                                    <div className={cn(TEST_LOCK_BOX_CLASS, 'mb-4')}>
                                        <Lock size={14} className="shrink-0" aria-hidden="true" />
                                        <span>
                                            Test cases are being added, so the inputs, types and output are locked.
                                        </span>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 gap-x-[18px] gap-y-4 sm:grid-cols-2">
                                    {inputFields.map((inputField, index) => (
                                        <div key={inputField.id}>
                                            <div className={TEST_FIELD_LABEL_CLASS}>
                                                <span>Input {index + 1}</span>
                                                {inputFields.length > MIN_TEST_INPUTS && !isSetupLocked && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-[30px] w-[30px] rounded-lg text-muted-foreground hover:bg-destructive-light hover:text-destructive"
                                                        aria-label={`Remove input ${index + 1}`}
                                                        onClick={() => removeInput(index)}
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
                                                            <FormLabel className="text-xs text-muted-foreground">
                                                                Name
                                                            </FormLabel>
                                                            <FormControl>
                                                                <Input
                                                                    placeholder="e.g. nums"
                                                                    autoComplete="off"
                                                                    spellCheck={false}
                                                                    {...field}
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
                                                                disabled={isSetupLocked}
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
                                    ))}
                                </div>

                                <div className="mt-[18px] flex items-center gap-3.5">
                                    {!isSetupLocked && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleAddInput}
                                            disabled={inputFields.length >= MAX_TEST_INPUTS}
                                            className="h-11 rounded-[10px] bg-card px-[18px] font-semibold"
                                        >
                                            <Plus size={16} className="mr-2" />
                                            Add Input
                                        </Button>
                                    )}
                                    <span className="text-xs text-muted-foreground">
                                        {inputFields.length} of {MAX_TEST_INPUTS} inputs
                                    </span>
                                </div>

                                <Separator className="mb-5 mt-[22px]" />

                                <div className="grid grid-cols-1 items-start gap-[18px] sm:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="outputType"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Output type</FormLabel>
                                                <Select
                                                    value={field.value}
                                                    onValueChange={field.onChange}
                                                    disabled={isSetupLocked}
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
                                                        onChange={(e) => {
                                                            field.onChange(
                                                                sanitizeTestCountInput(e.target.value)
                                                            )
                                                            // An error shown from an earlier try goes away as soon as the number is fixed.
                                                            if (form.getFieldState('testCount').error) {
                                                                form.trigger('testCount')
                                                            }
                                                        }}
                                                    />
                                                </FormControl>
                                                <FormMessage />
                                                <p className="text-xs text-muted-foreground">
                                                    {isSessionStarted
                                                        ? 'Locked once test cases are being added.'
                                                        : `Between ${MIN_TEST_CASES} and ${MAX_TEST_CASES}.`}
                                                </p>
                                            </FormItem>
                                        )}
                                    />
                                </div>
                            </fieldset>

                            {savedQuestion ? (
                                // Opens the session and the test-case tab with the setup above.
                                <>
                                    <TestUploadLauncher
                                        questionId={savedQuestion.id}
                                        getTestPlan={getTestPlan}
                                        onSessionStarted={() => setIsSessionStarted(true)}
                                        onSessionEnded={() => setIsSessionStarted(false)}
                                        onPublished={handlePublished}
                                        onClose={() => setIsDialogOpen(false)}
                                    />
                                    {/* After publishing: optional examples for students. */}
                                    {isPublished &&
                                        (publishedTests.activeSet ? (
                                            <CodingExamples
                                                key={JSON.stringify(publishedTests.activeSet.signature)}
                                                signature={publishedTests.activeSet.signature}
                                                examples={codingExamples}
                                            />
                                        ) : publishedTests.error ? (
                                            <div
                                                role="alert"
                                                className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/50 p-3 text-sm text-destructive"
                                            >
                                                Could not load the published test cases, so examples cannot be added yet: {publishedTests.error.message}
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => publishedTests.refetch()}
                                                >
                                                    Try again
                                                </Button>
                                            </div>
                                        ) : publishedTests.loading ? (
                                            <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <Loader2 size={16} className="animate-spin" />
                                                Loading the published test cases...
                                            </p>
                                        ) : null)}
                                </>
                            ) : (
                                <div className="flex justify-end">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setIsDialogOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            )}
                        </TabsContent>
                    </Tabs>
                </form>
            </Form>
        </main>
    )
}
