'use client'

import { useState } from 'react'
import * as z from 'zod'
import { FieldErrors, useFieldArray, useForm } from 'react-hook-form'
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
import { CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { NewCodingProblemFormProps } from './adminResourceComponentType'
import { useCreateCodingQuestion } from '@/app/[admin]/hooks/useCreateCodingQuestion'
import { CodingTestPlan } from '@/app/[admin]/hooks/hookType'
import { useParams } from 'next/navigation'
import {
    getNextInputName,
    sanitizeTestCountInput,
} from '@/utils/codingQuestion'
import {
    CODING_DATA_TYPES,
    INPUT_NAME_PATTERN,
    MAX_TEST_CASES,
    MAX_TEST_INPUTS,
    MIN_TEST_CASES,
    MIN_TEST_INPUTS,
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
            })
        )
        .min(MIN_TEST_INPUTS, `Add at least ${MIN_TEST_INPUTS} input.`)
        .max(MAX_TEST_INPUTS, `You can add at most ${MAX_TEST_INPUTS} inputs.`)
        .superRefine((inputs, ctx) => {
            // Each name must be unique because the names become function parameters.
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
    // Kept as text while typing so the box can be empty; converted to a number on submit.
    testCount: z
        .string()
        .min(1, `Enter a number from ${MIN_TEST_CASES} to ${MAX_TEST_CASES}.`)
        .refine(
            (value) =>
                Number(value) >= MIN_TEST_CASES &&
                Number(value) <= MAX_TEST_CASES,
            `Enter a number from ${MIN_TEST_CASES} to ${MAX_TEST_CASES}.`
        ),
})

type FormValues = z.infer<typeof formSchema>

/** Fields shown on the Details tab, used to open that tab when one of them is invalid. */
const DETAIL_FIELDS: ReadonlyArray<keyof FormValues> = [
    'title',
    'problemStatement',
    'constraints',
    'difficulty',
    'topics',
]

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
    const { createQuestion, loading } = useCreateCodingQuestion()
    const { organizationId } = useParams()
    const orgId = Number(organizationId)
    const [activeTab, setActiveTab] = useState('details')

    // Set once the question is saved. The ID and the chosen test setup are kept
    // so the test upload session can be opened for this question next.
    const [createdQuestion, setCreatedQuestion] = useState<{
        id: number
        testPlan: CodingTestPlan
    } | null>(null)
    // After saving, the form becomes read-only so the same question cannot be created twice.
    const isLocked = createdQuestion !== null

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

    // Only the question details are sent here. The test setup is used later,
    // when the test upload session is opened.
    const handleValidSubmit = async (values: FormValues) => {
        const now = new Date().toISOString()
        const created = await createQuestion({
            title: values.title,
            description: values.problemStatement,
            difficulty: values.difficulty,
            tagId: values.topics,
            constraints: values.constraints,
            content: {},
            createdAt: now,
            updatedAt: now,
        })

        // On failure the hook shows the error, and everything entered stays in the form.
        if (!created) return

        setCreatedQuestion({
            id: created.id,
            testPlan: {
                inputs: values.inputs.map(({ name, type }) => ({ name, type })),
                output: values.outputType,
                testCount: Number(values.testCount),
            },
        })

        // The question now exists, so show it in the list behind the dialog.
        await filteredCodingQuestions(
            setCodingQuestions,
            orgId,
            offset,
            position,
            difficulty,
            selectedOptions,
            '',
            ''
        )
    }

    // Opens the tab that contains the first invalid field.
    const handleInvalidSubmit = (errors: FieldErrors<FormValues>) => {
        const hasDetailErrors = DETAIL_FIELDS.some((field) => errors[field])
        setActiveTab(hasDetailErrors ? 'details' : 'testcases')
    }

    const handleCreateClick = form.handleSubmit(
        handleValidSubmit,
        handleInvalidSubmit
    )

    return (
        <main className="flex flex-col p-3 w-full h-[600px] items-center text-foreground">
            <Form {...form}>
                <form
                    onSubmit={handleCreateClick}
                    className="w-full flex flex-col gap-4"
                >
                    <Tabs
                        value={activeTab}
                        onValueChange={setActiveTab}
                        className="w-full"
                    >
                        <TabsList className="grid w-full grid-cols-2 bg-card">
                            <TabsTrigger
                                value="details"
                                className="
        bg-card text-foreground
        data-[state=active]:bg-primary
        data-[state=active]:text-white
      "
                            >
                                Details
                            </TabsTrigger>

                            <TabsTrigger
                                value="testcases"
                                className="
        bg-card text-foreground
        data-[state=active]:bg-primary
        data-[state=active]:text-white
      "
                            >
                                Test Cases
                            </TabsTrigger>
                        </TabsList>

                        {/* Details Tab */}
                        <TabsContent value="details" className="mt-6">
                            {/* A disabled fieldset makes every native field inside read-only after saving. */}
                            <fieldset
                                disabled={isLocked}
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
                                                    disabled={isLocked}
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
                                                disabled={isLocked}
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
                        </TabsContent>

                        {/* Test Cases Tab: choose the setup here; the cases themselves are added on a separate page. */}
                        <TabsContent
                            value="testcases"
                            className="space-y-4 mt-6 mb-12 text-left"
                        >
                            <fieldset
                                disabled={isLocked}
                                className="min-w-0 rounded-lg border border-border bg-card p-4"
                            >
                                <h3 className="text-lg font-semibold text-foreground">
                                    Inputs and output
                                </h3>
                                <p className="text-sm text-muted-foreground mb-4">
                                    Choose the name and data type of each input and the data type of the output. Every test case follows this.
                                </p>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {inputFields.map((inputField, index) => (
                                        <div
                                            key={inputField.id}
                                            className="rounded-md border border-border p-3"
                                        >
                                            <div className="flex items-center justify-between min-h-8 mb-2">
                                                <span className="text-sm font-semibold">
                                                    Input {index + 1}
                                                </span>
                                                {inputFields.length > MIN_TEST_INPUTS && !isLocked && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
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
                                                                disabled={isLocked}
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

                                <div className="flex items-center gap-3 mt-4">
                                    {!isLocked && (
                                        <Button
                                            type="button"
                                            onClick={handleAddInput}
                                            disabled={inputFields.length >= MAX_TEST_INPUTS}
                                            className="text-muted-foreground border border-input bg-background hover:bg-accent hover:text-accent-foreground"
                                        >
                                            <Plus size={16} className="mr-2" />
                                            Add Input
                                        </Button>
                                    )}
                                    <span className="text-xs text-muted-foreground">
                                        {inputFields.length} of {MAX_TEST_INPUTS} inputs
                                    </span>
                                </div>

                                <Separator className="my-5" />

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                                    <FormField
                                        control={form.control}
                                        name="outputType"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Output type</FormLabel>
                                                <Select
                                                    value={field.value}
                                                    onValueChange={field.onChange}
                                                    disabled={isLocked}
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
                                                        onChange={(e) =>
                                                            field.onChange(
                                                                sanitizeTestCountInput(e.target.value)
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
                            </fieldset>

                            {createdQuestion ? (
                                <div
                                    role="status"
                                    className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4"
                                >
                                    <div className="flex items-start gap-3">
                                        <CheckCircle2
                                            size={20}
                                            className="mt-0.5 shrink-0 text-primary"
                                        />
                                        <div>
                                            <p className="font-semibold text-foreground">
                                                Question saved
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                Test cases are added next, one at a time, on a separate page.
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setIsDialogOpen(false)}
                                    >
                                        Close
                                    </Button>
                                </div>
                            ) : (
                                <>
                                    <p className="text-sm text-muted-foreground">
                                        Saving creates the question first. You then add its test cases one at a time on a separate page.
                                    </p>
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => setIsDialogOpen(false)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" disabled={loading}>
                                            {loading ? 'Creating...' : 'Create Question'}
                                        </Button>
                                    </div>
                                </>
                            )}
                        </TabsContent>
                    </Tabs>
                </form>
            </Form>
        </main>
    )
}
