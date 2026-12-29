import { set } from 'date-fns'
import { toast } from '@/components/ui/use-toast'
import { api } from '@/utils/axios.config'

export function handleDelete(
    deleteCodingQuestionId: any,
    setCodingQuestions: any,
    orgId: number,
    filteredCodingQuestions?: any,
    selectedOptions?: any,
    difficulty?: any,
    offset?: number,
    position?: String
) {
    api({
        method: 'delete',
        url: `Content/${orgId}/deleteCodingQuestion`,
        data: {
            questionIds: [deleteCodingQuestionId],
        },
    })
        .then((res) => {
            toast.success({
                title: 'Success',
                description: res.data.message,
            })
            // getAllCodingQuestions(setCodingQuestions)
            filteredCodingQuestions(
                setCodingQuestions,
                orgId,
                offset,
                position,
                difficulty,
                selectedOptions
            )
        })
        .catch((error) => {
            toast.error({
                title: 'Error',
                description:
                    error.response?.data?.message || 'An error occurred',
            })
        })
}
export function getCleanFileName(url: string) {
    // Decode the URL to handle encoded characters
    const decodedURL = decodeURIComponent(url)

    // Extract the full file name from the URL
    const fullFileName = decodedURL.substring(decodedURL.lastIndexOf('/') + 1)

    // Remove the prefix before the first underscore (_) — assuming it's a timestamp
    const parts = fullFileName.split('_')
    parts.shift() // remove the first part (timestamp)

    // Join the remaining parts back
    const cleanFileName = parts.join('_')

    return cleanFileName
}

export function deleteOpenEndedQuestion(
    deleteOpenEndedQuestionId: any,
    setOpenEndedQuestions: any,
    orgId: number,
    // getAllOpenEndedQuestions?: any,
    filteredOpenEndedQuestions?: any,
    selectedOptions?: any,
    difficulty?: any,
    offset?: number,
    position?: String
) {
    api({
        method: 'delete',
        url: `Content/${orgId}/deleteOpenEndedQuestion`,
        data: {
            questionIds: [deleteOpenEndedQuestionId],
        },
    })
        .then((res) => {
            toast.success({
                title: 'Success',
                description: res.data.message,
            })
            filteredOpenEndedQuestions(
                setOpenEndedQuestions,
                orgId,
                offset,
                position,
                difficulty,
                selectedOptions
            )
        })
        .catch((error) => {
            toast.error({
                title: 'Error',
                description:
                    error?.response?.data?.message || 'An error occurred',
            })
        })
}

export const handleDeleteModal = (
    setDeleteModalOpen: any,
    setDeleteCodingQuestionId: any,
    codingQuestion: any
) => {
    setDeleteModalOpen(true)
    setDeleteCodingQuestionId(codingQuestion.id)
}

export const handleConfirm = (
    handleDelete: any,
    setDeleteModalOpen: any,
    deleteCodingQuestionId: any,
    orgId: number,
    filteredCodingQuestions: any,
    setCodingQuestions: any,
    difficulty?: any,
    selectedOptions?: any,
    offset?: number,
    position?: String
) => {
    handleDelete(
        deleteCodingQuestionId,
        setCodingQuestions,
        orgId,
        filteredCodingQuestions,
        selectedOptions,
        difficulty,
        offset,
        position
    )
    setDeleteModalOpen(false)
}

export async function getAllCodingQuestions(setCodingQuestions: any, orgId: number) {
    try {
        const response = await api.get(`Content/${orgId}/allCodingQuestions`)
        setCodingQuestions(response.data.data)
    } catch (error) {
        console.error(error)
    }
}
export function handleQuizDelete(
    deleteQuizQuestionId: any,
    orgId: number,
    // getAllQUizQuestions: any,
    filteredQuizQuestions?: any,
    setStoreQuizData?: any,
    selectedOptions?: any,
    difficulty?: any,
    offset?: number,
    position?: string
) {
    api({
        method: 'delete',
        url: `Content/${orgId}/deleteMainQuizOrVariant`,
        data: {
            questionIds: [
                {
                    id: deleteQuizQuestionId,
                    type: 'main',
                },
            ],
        },
    })
        .then((res) => {
            toast.success({
                title: 'Success',
                description: res.data.message,
            })
            // getAllQUizQuestions(getAllQUizQuestions,offset,position,difficulty,selectedOptions)
            filteredQuizQuestions(
                setStoreQuizData,
                orgId,
                offset,
                position,
                difficulty,
                selectedOptions
            )
        })
        .catch((error) => {
            toast.error({
                title: 'Error',
                description:
                    error.response?.data?.message || 'An error occurred',
            })
        })
}

export const handleDeleteQuizModal = (
    setDeleteModalOpen: any,
    setDeleteQuizQuestionId: any,
    quizQuestion: any
) => {
    setDeleteModalOpen(true)
    setDeleteQuizQuestionId(quizQuestion.id)
}

export const handleQuizConfirm = (
    handleQuizDelete: any,
    setDeleteModalOpen: any,
    deleteQuizQuestionId: any,
    orgId: number,
    // getAllQuizQuestions: any,
    filteredQuizQuestions: any,
    setQuizQuestions: any,
    difficulty: any,
    selectedOptions: any,
    offset: number,
    position: string
) => {
    handleQuizDelete(
        deleteQuizQuestionId,
        orgId,
        // getAllQuizQuestions,
        filteredQuizQuestions,
        setQuizQuestions,
        difficulty,
        selectedOptions,
        offset,
        position
    )
    setDeleteModalOpen(false)
}

export async function getAllQuizQuestion(
    setQuizQuestion: any,
    orgId: number,
    difficulty?: any,
    mcqSearch?: string
) {
    try {
        const mcqtagId: any = localStorage.getItem('MCQCurrentTag')
        const MCQCurrentTagId = JSON.parse(mcqtagId)
        let url = `/Content/${orgId}/allQuizQuestions`

        let selectedDiff = ''
        difficulty?.map(
            (item: any) => (selectedDiff += '&difficulty=' + item.value)
        )

        const queryParams: string[] = []

        if (mcqSearch && mcqSearch !== 'None') {
            queryParams.push(`searchTerm=${mcqSearch}`)
        }
        if (MCQCurrentTagId?.id !== undefined && MCQCurrentTagId?.id !== -1) {
            queryParams.push(`tagId=${MCQCurrentTagId.id}`)
        }

        if (difficulty.length > 0) {
            if (difficulty[0].value !== 'None') {
                queryParams.push(selectedDiff.substring(1))
            }
        }

        if (queryParams.length > 0) {
            url += `?${queryParams.join('&')}`
        }

        const response = await api.get(url)
        setQuizQuestion(response.data.data)
    } catch (error) {
        console.error(error)
    }
}

export const getAllOpenEndedQuestions = async (
    setAllOpenEndedQuestions: any,
    orgId: number
) => {
    try {
        const response = await api.get(`/Content/${orgId}/openEndedQuestions`)
        setAllOpenEndedQuestions(response.data.data)
    } catch (error) {
        console.error(error)
    }
}

export const handleEditOpenEndedQuestion = (
    openEndedQuestion: any,
    setIsOpenEndDialogOpen: any,
    setEditOpenEndedQuestionId: any
) => {
    setIsOpenEndDialogOpen(true)
    setEditOpenEndedQuestionId(openEndedQuestion.id)
}
export const handleEditCodingQuestion = (
    codingQuestion: any,
    setIsCodingEditDialogOpen: any,
    setEditCodingQuestionId: any,
    setIsQuestionUsed: any
) => {
    setIsCodingEditDialogOpen(true)
    setEditCodingQuestionId(codingQuestion.id)
    if (codingQuestion?.usage) {
        setIsQuestionUsed(true)
    } else {
        setIsQuestionUsed(false)
    }
}
export const handlerQuizQuestions = (
    quizQuestion: any,
    setIsEditModalOpen: any,
    setIsQuizQuestionId: any
) => {
    setIsEditModalOpen(true)
    setIsQuizQuestionId(quizQuestion.id)
}

export async function fetchAllTags() {
    const response = await api.get('Content/allTags')
    return [{ id: -1, tagName: 'All Topics' }, ...response.data.allTags]
}

export async function getAllTags(setTags: any, setOptions?: any) {
    const tagArr = await fetchAllTags()
    if (tagArr) {
        const transformedTags = tagArr.map(
            (item: { id: any; tagName: any }) => ({
                id: item.id,
                tagName: item.tagName,
            })
        )
        const transformedData = tagArr.map(
            (item: { id: any; tagName: any }) => ({
                value: item.id.toString(),
                label: item.tagName,
            })
        )

        setTags(transformedTags)
        setOptions(transformedData)
    }
}

// get tags without filtering:

export async function getAllTagsWithoutFilter(setTags: any) {
    const tagArr = await fetchAllTags()
    if (tagArr) {
        setTags(tagArr)
    }
}

// --------------------------------------------
// AddAssessment.tsx functions:-
// async (offset: number ,position:any) => {
//     let url = `/allCodingQuestions?limit=${position}&offset=${offset}`
//     if (debouncedSearch) {
//         url = `/allCodingQuestions?limit=${position}&searchTerm=${encodeURIComponent(
//             debouncedSearch
//         )}`
//     }

export async function filteredCodingQuestions(
    // offset: number,
    setFilteredQuestions: (newValue: any[]) => void,
    orgId: number,
    offset: number,
    position?: string,
    difficulty?: any,
    selectedOptions?: any,
    setTotalCodingQuestion?: any,
    setLastPage?: any,
    setTotalPages?: any,
    debouncedSearch?: string | undefined,
    selectedLanguage?: string,
) {
    try {
        const safeOffset = Math.max(0, offset)

        let url = `/Content/${orgId}/allCodingQuestions?limit=${position}&offset=${offset}`

        let selectedTagIds = ''
        selectedOptions?.map(
            (item: any) => (selectedTagIds += '&tagId=' + item.value)
        )

        let selectedDiff = ''
        difficulty?.map(
            (item: any) => (selectedDiff += '&difficulty=' + item.value)
        )

        const queryParams = []

        if (selectedTagIds?.length > 0) {
            if (selectedOptions[0].value !== 'None' && selectedOptions[0].value !== '-1') {
                queryParams.push(selectedTagIds.substring(1))
            }
        }
        if (difficulty?.length > 0) {
            if (difficulty[0].value !== 'None' && difficulty[0].value !== '-1') {
                queryParams.push(selectedDiff.substring(1))
            }
        }
        if (debouncedSearch) {
            queryParams.push(`searchTerm=${debouncedSearch}`)
        }

        if (queryParams.length > 0) {
            url += '&' + queryParams.join('&')
        }

        const response = await api.get(url)

        setFilteredQuestions(response.data.data)
        setTotalCodingQuestion(response.data.totalRows)
        setTotalPages(response.data.totalPages)
        setLastPage(response.data.totalPages)
    } catch (error) {
        console.error('Error:', error)
    }
}

export const fetchStudentAssessments = async (
    assessment_Id: string,
    courseId: string,
    offset: number,
    limit: any,
    searchStudent: string = '',
    setTotalPages: (totalPages: number) => void,
    setLastPage: (lastPage: number) => void
) => {
    // Build query params
    const params = new URLSearchParams({
        offset: offset.toString(),
        limit: limit.toString(),
    })
    if (searchStudent) params.set('searchStudent', searchStudent)

    const endpoint = `/admin/assessment/students/assessment_id${assessment_Id}?${params.toString()}`
    const res = await api.get(endpoint)
    const { submitedOutsourseAssessments, ModuleAssessment} =
        res.data

    const passPercentage = ModuleAssessment?.passPercentage
    // Update global pagination
    // const updatedTotalPages = res?.data?.ModuleAssessment?.totalStudents / limit
    // const updatedTotalPages = Math.ceil(
    //     res?.data?.ModuleAssessment?.totalSubmitedStudents / limit
    // )
    // setTotalPages(updatedTotalPages)
    // setLastPage(updatedTotalPages)
    setTotalPages(res?.data?.ModuleAssessment?.totalPages)
    setLastPage(res?.data?.ModuleAssessment?.totalPages)

    // Map and return data
    const assessments = submitedOutsourseAssessments.map((a: any) => ({
        ...a,
        bootcampId: parseInt(courseId, 10),
        assessment_Id: assessment_Id,
        title: ModuleAssessment.title,
    }))

    return {
        assessments,
        moduleAssessment: ModuleAssessment,
        passPercentage,
    }
}

export async function filteredQuizQuestions(
    setStoreQuizData: (newValue: any[]) => void,
    orgId: number,
    offset?: number,
    position?: string,
    difficulty?: any,
    selectedOptions?: any,
    setTotalMCQQuestion?: any,
    // selectedTopic?: any,
    setLastPage?: any,
    setTotalPages?: any,
    debouncedSearch?: string | undefined,
    selectedLanguage?: string
) {
    try {
        // const safeOffset = Math.max(0, offset)
        let url = `/Content/${orgId}/allQuizQuestions?limit=${position}&offset=${offset}`

        let selectedTagIds = ''
        selectedOptions?.map(
            (item: any) => (selectedTagIds += '&tagId=' + item.value)
        )

        let selectedDiff = ''
        difficulty?.map(
            (item: any) => (selectedDiff += '&difficulty=' + item.value)
        )

        const queryParams = []

        if (difficulty?.length > 0) {
            if (difficulty[0].value !== 'None') {
                queryParams.push(selectedDiff.substring(1))
            }
        }
        if (selectedTagIds?.length > 0) {
            if (selectedOptions[0].value !== '-1') {
                queryParams.push(selectedTagIds.substring(1))
            }
        }
        if (debouncedSearch) {
            queryParams.push(
                `searchTerm=${encodeURIComponent(debouncedSearch)}`
            )
        }

        if (queryParams.length > 0) {
            url += `&${queryParams.join('&')}`
        }
        const res = await api.get(url)

        setStoreQuizData(res.data.data)
        setTotalMCQQuestion(res.data.totalRows)
        setTotalPages(res.data.totalPages)
        setLastPage(res.data.totalPages)
    } catch (error) {
        console.error('Error fetching quiz questions:', error)
    }
}

export async function filteredOpenEndedQuestions(
    setFilteredQuestions: (newValue: any[]) => void,
    orgId: number,
    offset: number,
    position?: string,
    difficulty?: any,
    selectedOptions?: any,
    setTotalOpenEndedQuestion?: any,
    setLastPage?: any,
    setTotalPages?: any,
    selectedLanguage?: string,
    debouncedSearch?: string | undefined
) {
    try {
        const safeOffset = Math.max(0, offset)

        let url = `/Content/${orgId}/openEndedQuestions?limit=${position}&offset=${offset}`

        let selectedTagIds = ''
        selectedOptions.map(
            (item: any) => (selectedTagIds += '&tagId=' + item.value)
        )

        let selectedDiff = ''
        difficulty.map(
            (item: any) => (selectedDiff += '&difficulty=' + item.value)
        )

        const queryParams = []

        if (selectedTagIds.length > 0) {
            if (selectedOptions[0].value !== 'None' && selectedOptions[0].value !== '-1') {
                queryParams.push(selectedTagIds.substring(1))
            }
        }
        if (difficulty.length > 0) {
            if (difficulty[0].value !== 'None' && difficulty[0].value !== '-1') {
                queryParams.push(selectedDiff.substring(1))
            }
        }
        if (debouncedSearch) {
            queryParams.push(`searchTerm=${debouncedSearch}`)
        }
        // Add more conditions here as needed, e.g., selectedLanguage, etc.

        // if (queryParams.length > 0) {
        //     url += '?' + queryParams.join('&')
        // }
        if (queryParams.length > 0) {
            url += '&' + queryParams.join('&')
        }

        const response = await api.get(url)

        setFilteredQuestions(response.data.data)
        setTotalOpenEndedQuestion(response.data.totalRows)
        setTotalPages(response.data.totalPages)
        setLastPage(response.data.totalPages)
    } catch (error) {
        console.error('Error:', error)
    }
}

export async function filterQuestions(
    setFilteredQuestions: any,
    orgId: number,
    selectedDifficulties: any[], // Array of difficulties
    selectedTopics: any[], // Array of topics
    selectedLanguage: string,
    debouncedSearch: string,
    questionType: string // Type of question to determine the endpoint
) {
    try {
        // Set the endpoint based on question type
        let url = ''

        switch (questionType) {
            case 'coding':
                url = `/Content/${orgId}/allCodingQuestions`
                break
            case 'mcq':
                url = `/Content/${orgId}/allQuizQuestions`
                break
            case 'open-ended':
                url = `/Content/${orgId}/openEndedQuestions`
                break
        }

        const queryParams: string[] = []

        // Handle multiple selected topics (tags), but ignore 'All Topics' (id: -1 or 0)
        let selectedTagIds = ''
        selectedTopics.forEach((topic: any) => {
            if (topic.id !== -1 && topic.id !== 0) {
                // Skip 'All Topics'
                selectedTagIds += `&tagId=${topic.id}`
            }
        })

        // Handle multiple selected difficulties, but ignore 'Any Difficulty'
        let selectedDiff = ''
        selectedDifficulties.forEach((difficulty: string) => {
            if (difficulty !== 'Any Difficulty') {
                selectedDiff += `&difficulty=${difficulty}`
            }
        })

        // Add valid topics to query params
        if (selectedTagIds.length > 0) {
            queryParams.push(selectedTagIds.substring(1)) // Remove the first '&'
        }

        // Add valid difficulties to query params
        if (selectedDiff.length > 0) {
            queryParams.push(selectedDiff.substring(1)) // Remove the first '&'
        }

        // Add search term if provided
        if (debouncedSearch) {
            queryParams.push(`searchTerm=${debouncedSearch}`)
        }

        // Combine query parameters into the URL
        if (queryParams.length > 0) {
            url += '?' + queryParams.join('&')
        }

        const response = await api.get(url)

        // Additional filtering for quiz questions, if needed
        if (questionType === 'quiz') {
            const filtered = response.data.filter(
                (question: any) =>
                    selectedDifficulties.includes('Any Difficulty') ||
                    selectedDifficulties.includes(question.difficulty)
            )
            setFilteredQuestions(filtered)
        } else {
            setFilteredQuestions(response.data.data || response.data)
        }
    } catch (error) {
        console.error('Error:', error)
    }
}

interface FetchStudentsParams {
    courseId: string
    limit: number
    offset: number
    searchTerm: string
    setLoading: (loading: boolean) => void
    setStudents: (students: any[]) => void
    setTotalPages: (totalPages: number) => void
    setTotalStudents: (totalStudents: number) => void
    setCurrentPage: (currentPage: number) => void
    showError?: boolean
}

export const fetchStudentsHandler = async ({
    courseId,
    limit,
    offset,
    searchTerm,
    setLoading,
    setStudents,
    setTotalPages,
    setTotalStudents,
    setCurrentPage,
    showError = true, // default true
}: FetchStudentsParams) => {
    setLoading(true)

    const endpoint = searchTerm
        ? `/bootcamp/students/${courseId}?searchTerm=${searchTerm}`
        : `/bootcamp/students/${courseId}?limit=${limit}&offset=${offset}`

    try {
        const res = await api.get(endpoint)
        setStudents(res.data.modifiedStudentInfo)
        setTotalPages(res.data.totalPages)
        setTotalStudents(res.data.totalStudentsCount)
        setCurrentPage(res.data.currentPage)
    } catch (error) {
        if (showError){
        toast.error({
            title: 'Error',
            description: 'Failed to fetch the data',
        })
    }
    } finally {
        setLoading(false)
    }
}

interface FetchBatchStudentsParams {
    courseId: string
    batchId: string
    limit: number
    offset: number
    searchTerm: string
    setLoading: (loading: boolean) => void
    setStudents: (students: any[]) => void
    setTotalPages: (pages: number) => void
    setTotalStudents: (count: number) => void
    setCurrentPage: (page: number) => void
    showError?: boolean
}

export const fetchBatchStudentsHandler = async ({
    courseId,
    batchId,
    limit,
    offset,
    searchTerm,
    setLoading,
    setStudents,
    setTotalPages,
    setTotalStudents,
    setCurrentPage,
    showError = true,
}: FetchBatchStudentsParams) => {
    setLoading(true)
    const endpoint = searchTerm
    ? `/bootcamp/students/${courseId}?batch_id=${batchId}&searchTerm=${searchTerm}`
    : `/bootcamp/students/${courseId}?batch_id=${batchId}&limit=${limit}&offset=${offset}`

    try {
        const res = await api.get(endpoint)
        setStudents(res.data.modifiedStudentInfo)
        setTotalPages(res.data.totalPages)
        setTotalStudents(res.data.totalNumberOfStudents || res.data.totalStudentsCount)
        setCurrentPage(res.data.currentPage)

    } catch (error) {
        if (showError) {
            toast.error({
                title: "Error",
                description: "Failed to fetch students",
            })
        }
    } finally {
        setLoading(false)
    }
}


export function cleanUpValues(value: string) {
    if (!value) return ''

    value = value.toString().trim()

    // Remove extra commas, spaces, and clean up the value
    value = value.replace(/,\s*,+/g, ',') // Remove extra commas
    value = value.replace(/\s{2,}/g, ' ') // Remove extra spaces
    value = value.replace(/,\s*$/, '') // Remove trailing commas
    value = value.replace(/^\s*,/, '') // Remove leading commas

    return value
}

// --------------------------
export const convertSeconds = (seconds: number) => {
    const SECONDS_IN_A_MINUTE = 60
    const SECONDS_IN_AN_HOUR = 60 * SECONDS_IN_A_MINUTE
    const SECONDS_IN_A_DAY = 24 * SECONDS_IN_AN_HOUR
    const SECONDS_IN_A_WEEK = 7 * SECONDS_IN_A_DAY
    const SECONDS_IN_A_MONTH = 28 * SECONDS_IN_A_DAY
    const months = Math.floor(seconds / SECONDS_IN_A_MONTH)
    seconds %= SECONDS_IN_A_MONTH
    const weeks = Math.floor(seconds / SECONDS_IN_A_WEEK)
    seconds %= SECONDS_IN_A_WEEK
    const days = Math.floor(seconds / SECONDS_IN_A_DAY)
    seconds %= SECONDS_IN_A_DAY
    return {
        months: months,
        weeks: weeks,
        days: days,
    }
}

// ----- Project Details ----------------

export const fetchProjectDetails = async (
    setProjectData: any,
    projectID: any,
    courseId: any
) => {
    try {
        const response = await api.get(
            `Content/project/${projectID}?bootcampId=${courseId}`
        )
        setProjectData(response.data)
        return response.data
    } catch (error) {
        console.error(error)
    }
}

// --------------------------------------------
// Preview Assessment Page functions:-

export async function fetchPreviewData(
    params: any,
    setPreviewContent: any,
    setAssessmentPreviewCodingContent?: any
) {
    try {
        const response = await api.get(
            `Content/chapterDetailsById/${params?.chapterId}?bootcampId=${params?.courseId}&moduleId=${params?.moduleId}&topicId=${params?.topicId}`
        )
        setPreviewContent(response.data)
        setAssessmentPreviewCodingContent &&
            setAssessmentPreviewCodingContent(response.data.CodingQuestions)
    } catch (error) {
        console.error('Error fetching chapter content:', error)
    }
}
function setPages(totalPages: any) {
    throw new Error('Function not implemented.')
}

export function removeNulls<T>(obj: T): T {
    if (Array.isArray(obj)) {
        return obj
            .map((item) => removeNulls(item))
            .filter(
                (item) => item && Object.keys(item).length > 0
            ) as unknown as T
    } else if (obj && typeof obj === 'object') {
        return Object.entries(obj).reduce((acc, [key, value]) => {
            const filteredValue = removeNulls(value)
            if (filteredValue !== null && filteredValue !== undefined) {
                ;(acc as any)[key] = filteredValue
            }
            return acc
        }, {} as T)
    }
    return obj
}

export function transformQuizzes(data: any): { quizzes: any[] } {
    const quizzesMap: { [key: string]: any } = {}

    data.forEach((item: any) => {
        const title = item['quizzes/title']
        if (!quizzesMap[title]) {
            quizzesMap[title] = {
                title: item['quizzes/title'],
                difficulty: item['quizzes/difficulty'],
                tagId: item['quizzes/tagId'],
                content: item['quizzes/content'],
                isRandomOptions: item['quizzes/isRandomOptions'],
                variantMCQs: [],
            }
        }

        // Collect variantMCQs
        let mcqIndex = 0
        while (true) {
            const questionKey = `quizzes/variantMCQs/${mcqIndex}/question`
            const question = item[questionKey]

            if (!question) break // Exit if no more questions

            const options: any = {}
            let optionIndex = 1

            while (true) {
                const optionKey = `quizzes/variantMCQs/${mcqIndex}/options/${optionIndex}`
                const optionValue = item[optionKey]

                if (!optionValue) break // Exit if no more options

                options[optionIndex.toString()] = optionValue
                optionIndex++
            }

            const correctOption =
                item[`quizzes/variantMCQs/${mcqIndex}/correctOption`]

            quizzesMap[title].variantMCQs.push({
                question,
                options,
                correctOption,
            })
            mcqIndex++
        }
    })

    return { quizzes: Object.values(quizzesMap) }
}

export async function handleSaveChapter(
    moduleId: string,
    contentId: number,
    reqBody: any
) {
    const response = await api.put(
        `/Content/editChapterOfModule/${moduleId}?chapterId=${contentId}`,
        reqBody
    )
    if (response) {
        toast.success({
            title: 'Success',
            description: 'Chapter edited successfully',
        })
    }
}

export const proctoringOptions = [
    {
        label: 'Copy Paste',
        name: 'canCopyPaste' as const,
        tooltip:
            'Prevents users from copying and pasting content during the exam to maintain test integrity.',
    },
    {
        label: 'Tab Change',
        name: 'tabSwitch' as const,
        tooltip:
            'Monitors and restricts switching between browser tabs during the exam to prevent unauthorized access to external resources.',
    },
    {
        label: 'Screen Exit',
        name: 'screenExit' as const,
        tooltip:
            'Detects and logs any attempts to exit the exam screen, helping to identify potential cheating attempts.',
    },
]

// Extract the submission date in YYYY-MM-DD format
export const getSubmissionDate = (submit: string): string => {
    const submitDate = new Date(submit)
    submitDate.setSeconds(submitDate.getSeconds() + 19800)

    return submitDate.toISOString().split('T')[0]
}

export const getPlaceholder = (type: string) => {
    if (type === 'str') {
        return 'Add Strings without Quotes (e.g., hello world)'
    }
    if (type === 'arrayOfnum') {
        return 'Add arrays with brackets (e.g., [23,56,78])'
    }
    if (type === 'arrayOfStr') {
        return 'Arrays with brackets & double-quotes (e.g., ["first", "second"])'
    }
    if (type === 'int') {
        return 'Add a number (e.g., 42)'
    }
    if (type === 'float') {
        return 'Add a float value (e.g., 3.14)'
    }
    if (type === 'bool') {
        return 'Add true or false (e.g., true)'
    }
    if (type === 'jsonType') {
        return 'Add JSON with double-quoted keys (e.g., {"age": 25} or [1, 2])'
    }
    return 'Add Input'
}

export function showSyntaxErrors(testCases: any) {
    let hasErrors = false

    // Validate each test case
    for (let index = 0; index < testCases.length; index++) {
        const testCase = testCases[index]

        // Validate inputs
        for (
            let inputIndex = 0;
            inputIndex < testCase.inputs.length;
            inputIndex++
        ) {
            const input = testCase.inputs[inputIndex]

            if (input.type === 'jsonType') {
                try {
                    JSON.parse(input.value)
                } catch (e) {
                    toast.error({
                        title: `Invalid JSON Format`,
                        description: `Test case ${index + 1}, input ${
                            inputIndex + 1
                        } has invalid JSON format.`,
                    })
                    hasErrors = true
                }
            } else if (
                input.type === 'int' &&
                !Number.isInteger(Number(input.value)) &&
                input.value !== ''
            ) {
                toast.error({
                    title: `Invalid Integer Input`,
                    description: `Test case ${index + 1}, input ${
                        inputIndex + 1
                    } must be a valid integer.`,
                })
                hasErrors = true
            } else if (
                input.type === 'float' &&
                isNaN(Number(input.value)) &&
                input.value !== ''
            ) {
                toast.error({
                    title: `Invalid Float Input`,
                    description: `Test case ${index + 1}, input ${
                        inputIndex + 1
                    } must be a valid float.`,
                })
                hasErrors = true
            } else if (
                input.type === 'bool' &&
                !/^(true|false)$/i.test(input.value) &&
                input.value !== ''
            ) {
                toast.error({
                    title: `Invalid Boolean Input`,
                    description: `Test case ${index + 1}, input ${
                        inputIndex + 1
                    } must be either 'true' or 'false'.`,
                })
                hasErrors = true
            } else if (
                (input.type === 'arrayOfnum' || input.type === 'arrayOfStr') &&
                input.value !== ''
            ) {
                try {
                    const parsed = JSON.parse(input.value)
                    if (!Array.isArray(parsed)) {
                        toast.error({
                            title: `Invalid Array Format`,
                            description: `Test case ${index + 1}, input ${
                                inputIndex + 1
                            } must be a valid array.`,
                        })
                        hasErrors = true
                    }
                } catch (e) {
                    toast.error({
                        title: `Invalid Array Format`,
                        description: `Test case ${index + 1}, input ${
                            inputIndex + 1
                        } has invalid array format.`,
                    })
                    hasErrors = true
                }
            }
        }

        // Validate output
        if (
            testCase.output.type === 'jsonType' &&
            testCase.output.value !== ''
        ) {
            try {
                JSON.parse(testCase.output.value)
            } catch (e) {
                toast.error({
                    title: `Invalid JSON Format`,
                    description: `Test case ${
                        index + 1
                    } output has invalid JSON format.`,
                })
                hasErrors = true
            }
        } else if (
            testCase.output.type === 'int' &&
            testCase.output.value !== ''
        ) {
            if (testCase.output.value.includes(' ')) {
                toast.error({
                    title: 'Invalid Output Format',
                    description: `Test case ${
                        index + 1
                    } output can only have one integer value.`,
                })
                hasErrors = true
            } else if (!Number.isInteger(Number(testCase.output.value))) {
                toast.error({
                    title: `Invalid Integer Output`,
                    description: `Test case ${
                        index + 1
                    } output must be a valid integer.`,
                })
                hasErrors = true
            }
        } else if (
            testCase.output.type === 'float' &&
            testCase.output.value !== ''
        ) {
            if (testCase.output.value.includes(' ')) {
                toast.error({
                    title: 'Invalid Output Format',
                    description: `Test case ${
                        index + 1
                    } output can only have one float value.`,
                })
                hasErrors = true
            } else if (isNaN(Number(testCase.output.value))) {
                toast.error({
                    title: `Invalid Float Output`,
                    description: `Test case ${
                        index + 1
                    } output must be a valid float.`,
                })
                hasErrors = true
            }
        } else if (
            testCase.output.type === 'bool' &&
            !/^(true|false)$/i.test(testCase.output.value) &&
            testCase.output.value !== ''
        ) {
            toast.error({
                title: `Invalid Boolean Output`,
                description: `Test case ${
                    index + 1
                } output must be either 'true' or 'false'.`,
            })
            hasErrors = true
        } else if (
            (testCase.output.type === 'arrayOfnum' ||
                testCase.output.type === 'arrayOfStr') &&
            testCase.output.value !== ''
        ) {
            try {
                const parsed = JSON.parse(testCase.output.value)
                if (!Array.isArray(parsed)) {
                    toast.error({
                        title: `Invalid Array Format`,
                        description: `Test case ${
                            index + 1
                        } output must be a valid array.`,
                    })
                    hasErrors = true
                }
            } catch (e) {
                toast.error({
                    title: `Invalid Array Format`,
                    description: `Test case ${
                        index + 1
                    } output has invalid array format.`,
                })
                hasErrors = true
            }
        }
    }

    // Optional: Enforce minimum and maximum number of test cases
    if (testCases.length < 1) {
        toast.error({
            title: 'Insufficient Test Cases',
            description:
                'Please add at least 3 test cases to ensure comprehensive testing.',
        })
        hasErrors = true
    } else if (testCases.length > 20) {
        toast.error({
            title: 'Too Many Test Cases',
            description:
                'Please limit the number of test cases to 20 or fewer.',
        })
        hasErrors = true
    }

    return hasErrors
}

export const calculateTimeTaken = (start: string, submit: string): string => {
    const startDate = new Date(start)
    const submitDate = new Date(submit)
    const diffInMilliseconds = submitDate.getTime() - startDate.getTime()
    const hours = Math.floor(diffInMilliseconds / (1000 * 60 * 60))
    const minutes = Math.floor(
        (diffInMilliseconds % (1000 * 60 * 60)) / (1000 * 60)
    )
    return `${hours}h & ${minutes}m`
}

export const addClassToCodeTags: any = (
    htmlString: string,
    codeBlockClass: string
) => {
    // Find the positions of the first <code> and the last </code>
    const firstCodeIndex = htmlString.indexOf('<code')
    const lastCodeIndex = htmlString.lastIndexOf('</code>')

    if (
        firstCodeIndex === -1 ||
        lastCodeIndex === -1 ||
        lastCodeIndex < firstCodeIndex
    ) {
        // If no valid code blocks are found, return the string unchanged
        return htmlString
    }

    // Split the content into three parts
    const beforeCode = htmlString.substring(0, firstCodeIndex) // Everything before the first <code>
    const codeContent = htmlString.substring(firstCodeIndex, lastCodeIndex + 7) // From the first <code> to the last </code>
    const afterCode = htmlString.substring(lastCodeIndex + 7) // Everything after the last </code>

    // Wrap the codeContent with <pre> and the given class
    const styledCodeBlock = `
        <pre class="${codeBlockClass}">
            ${codeContent}
        </pre>
    `

    // Combine the parts back together
    return `${beforeCode}${styledCodeBlock}${afterCode}`
}

export const isLinkValid = (link: string) => {
    // const urlRegex = /^(https?:\/\/)?([\w-]+\.)*([\w-]+)(:\d{2,5})?(\/\S*)*$/
    // return urlRegex.test(link)

    try {
        const url = new URL(link.trim())

        const isYouTube =
            url.hostname.includes('youtube.com') ||
            url.hostname.includes('youtu.be')

        const isVimeo = url.hostname === 'vimeo.com' || url.hostname.endsWith('.vimeo.com')

        const isGoogleDrive = url.hostname.includes('drive.google.com')

        const isZoom = url.hostname.includes('zoom')

        return isYouTube || isVimeo || isGoogleDrive || isZoom
    } catch {
        return false // If it's not a valid URL at all
    }
}

export const isYouTubeLink = (url: string) => {
    try {
        const hostname = new URL(url.trim()).hostname
        return hostname.includes('youtube.com') || hostname.includes('youtu.be')
    } catch {
        return false
    }
}

export const isVimeoLink = (url: string) => {
    try {
        const hostname = new URL(url.trim()).hostname
        return hostname === 'vimeo.com' || hostname.endsWith('.vimeo.com')
    } catch {
        return false
    }
}

export const isTrackableVideoLink = (url: string) =>
    isYouTubeLink(url) || isVimeoLink(url)

// ---------------------------------------------------------------------------
// YouTube video validation + duration (YouTube Data API v3)
// ---------------------------------------------------------------------------

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/

/**
 * Extracts the 11-char YouTube video ID from watch, youtu.be, embed,
 * shorts and live URLs. Returns null if the link isn't a YouTube video link.
 */
export const extractYoutubeVideoId = (link: string): string | null => {
    try {
        const url = new URL(link.trim())
        const host = url.hostname.replace(/^(www\.|m\.)/, '')
        let id: string | null = null

        if (host === 'youtu.be') {
            id = url.pathname.split('/')[1] ?? null
        } else if (
            host === 'youtube.com' ||
            host === 'youtube-nocookie.com' ||
            host === 'music.youtube.com'
        ) {
            if (url.pathname === '/watch') {
                id = url.searchParams.get('v')
            } else {
                const [, kind, value] = url.pathname.split('/')
                if (['embed', 'shorts', 'live', 'v'].includes(kind)) {
                    id = value ?? null
                }
            }
        }

        return id && YOUTUBE_VIDEO_ID_REGEX.test(id) ? id : null
    } catch {
        return null
    }
}

/** Converts an ISO 8601 duration (e.g. "PT1H2M3S", "P1DT2H") to seconds. */
export const parseIsoDurationToSeconds = (iso: string): number => {
    const match = iso.match(
        /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/
    )
    if (!match) return 0
    const [, d = '0', h = '0', m = '0', s = '0'] = match
    return Number(d) * 86400 + Number(h) * 3600 + Number(m) * 60 + Number(s)
}

export type YoutubeVideoCheckResult =
    | {
          ok: true
          videoId: string
          embedLink: string
          durationSeconds: number
      }
    | { ok: false; error: string }

/**
 * Validates that a link is an existing, embeddable YouTube video and
 * fetches its duration via the YouTube Data API.
 * Requires NEXT_PUBLIC_YOUTUBE_API_KEY.
 */
export const getYoutubeVideoDetails = async (
    link: string
): Promise<YoutubeVideoCheckResult> => {
    const videoId = extractYoutubeVideoId(link)
    if (!videoId) {
        return { ok: false, error: 'Please enter a valid YouTube video link.' }
    }

    const apiKey = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY
    if (!apiKey) {
        return {
            ok: false,
            error: 'YouTube API key is not configured. Please contact support.',
        }
    }

    try {
        const params = new URLSearchParams({
            id: videoId,
            part: 'contentDetails,status',
            key: apiKey,
        })
        const res = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`
        )
        if (!res.ok) {
            return {
                ok: false,
                error: 'Could not verify the YouTube video. Please try again.',
            }
        }

        const data = await res.json()
        const video = data?.items?.[0]
        if (!video) {
            return {
                ok: false,
                error: 'This YouTube video does not exist or is private.',
            }
        }
        if (video.status?.privacyStatus === 'private') {
            return { ok: false, error: 'This YouTube video is private.' }
        }
        if (video.status?.embeddable === false) {
            return {
                ok: false,
                error: 'This YouTube video does not allow embedding.',
            }
        }

        const durationSeconds = parseIsoDurationToSeconds(
            video.contentDetails?.duration ?? ''
        )
        if (durationSeconds <= 0) {
            return {
                ok: false,
                error: 'Could not read the video duration (live streams are not supported).',
            }
        }

        return {
            ok: true,
            videoId,
            embedLink: `https://www.youtube.com/embed/${videoId}`,
            durationSeconds,
        }
    } catch {
        return {
            ok: false,
            error: 'Could not verify the YouTube video. Please check your connection.',
        }
    }
}

export const getEmbedLink = (url: string) => {
    if (!url) return ''
    try {
        const urlObj = new URL(url)

        if (url.includes('embed')) {
            return url
        }

        // YouTube
        if (urlObj.hostname.includes('youtube.com') && urlObj.searchParams.has('v')) {
            return `https://www.youtube.com/embed/${urlObj.searchParams.get('v')}`
        }

        if (urlObj.hostname.includes('youtu.be')) {
            const videoId = urlObj.pathname.slice(1)
            return `https://www.youtube.com/embed/${videoId}`
        }

        // Vimeo links are supported directly by ReactPlayer.
        if (
            urlObj.hostname === 'vimeo.com' ||
            urlObj.hostname.endsWith('.vimeo.com')
        ) {
            return url
        }

        // Google Drive
        if (urlObj.hostname.includes('drive.google.com')) {
            const match = url.match(/\/file\/d\/([^/]+)/)
            if (match && match[1]) {
                return `https://drive.google.com/file/d/${match[1]}/preview`
            }
        }

        // Dailymotion
        if (urlObj.hostname.includes('dailymotion.com')) {
            const match = url.match(/video\/([^_/]+)/)
            if (match && match[1]) {
                return `https://geo.dailymotion.com/player.html?video=${match[1]}`
            }
        }

        if (urlObj.hostname.includes('dai.ly')) {
            const videoId = urlObj.pathname.slice(1)
            return `https://geo.dailymotion.com/player.html?video=${videoId}`
        }

        // Zoom Meetings
        if (urlObj.hostname.includes('zoom.us')) {
          return url
        }
    } catch (error) {
        console.error('Invalid URL:', url, error)
    }

    return ''
}

 export const hasPermissionMismatchForResource = (
        fetchedPerms: any,
        selectedPerms: Record<number, boolean>,
        resourceId: number | undefined
    ): boolean => {
        if (!fetchedPerms || !resourceId) return false

        // Normalize fetchedPerms to an array of { id, granted, resourceId }
        const permsArray: Array<any> = Array.isArray(fetchedPerms)
            ? fetchedPerms
            : Object.keys(fetchedPerms).map((k) => ({ id: Number(k), granted: fetchedPerms[k] }))

        const relevant = permsArray.filter((p) => p.resourceId === resourceId || p.resource_id === resourceId || !('resourceId' in p))

        if (relevant.length === 0) {
            // If no permissions are associated (fallback), compare any keys present in selectedPerms
            return Object.keys(selectedPerms).some((k) => {
                const id = Number(k)
                const selected = !!selectedPerms[id]
                const original = !!(Array.isArray(fetchedPerms) ? fetchedPerms.find((x: any) => x.id === id)?.granted : fetchedPerms[id])
                return selected !== original
            })
        }

        // If any permission's selected state differs from the original granted state => mismatch
        for (const p of relevant) {
            const id = Number(p.id)
            const originalGranted = !!p.granted
            const selected = !!selectedPerms[id]
            if (selected !== originalGranted) return true
        }
        return false
    }

export const normalizeLinks = (links?: string | string[]): string[] => {
    if (!links) return []
    if (Array.isArray(links)) {
        return links.map((link) => link.trim()).filter(Boolean)
    }
    return links
        .split(/\r?\n+/)
        .map((link) => link.trim())
        .filter(Boolean)
}