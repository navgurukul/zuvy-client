'use client'

import { set } from 'date-fns'
import { create } from 'zustand'
import { useEffect } from 'react'
import { api } from '@/utils/axios.config'
import { string } from 'zod'
import { OFFSET, POSITION } from '@/utils/constant'
import { persist } from 'zustand/middleware'
import axios from 'axios'
import { fetchCourseById } from '@/app/[admin]/hooks/useCourseExistenceCheck'

type CounterStore = {
    studentData: {
        name: string
        profile_picture: string
        email: string
        id: number
        rolesList: string[]
        orgId: number | null
    } | null
    studentsInfo: any[]
    setStudentsInfo: (newStudentsInfo: any[]) => void
    anotherStudentState: any[] // Add another state
    setAnotherStudentState: (newValue: any[]) => void
    token: any
}

interface CourseData {
    id: number
    name: string
    bootcampTopic: string
    description: string
    coverImage: string
    collaborator: string
    duration: number | string
    language: string
    startTime: string
    unassigned_students: number
    students_in_bootcamp?: number
}
interface Permissions {
    editCourse: boolean
    viewBatch: boolean
    viewModule: boolean
    viewSetting: boolean
    viewStudent: boolean
    viewSubmission: boolean
}

interface BatchData {
    id: number
    name: string
    bootcampId: number
    instructorId: number
    capEnrollment: number
    createdAt: string
    updatedAt: string
    status: string
    startDate: string | null
    endDate: string | null
    students_enrolled: number
    instructorEmail: string
}

interface StoreCourseData {
    courseData: CourseData | null
    Permissions: Permissions
    mentorshipByCourseId: Record<number, boolean>
    setBootcamps: (bootcamps: { id: number; mentorshipEnabled?: boolean }[]) => void
    setCourseData: (newValue: CourseData) => void
    setPermissions: (newValue: Permissions) => void
    fetchCourseDetails: (courseId: number) => Promise<boolean>
}

interface StoreBatchData {
    batchData: BatchData[] | null
    setBatchData: (newValue: BatchData[]) => void
    fetchBatches: (courseId: number) => void
    totalBatches?: number
    totalPages?: number
}

export interface quiz {
    title: any
    id: number
    question: string
    options: {
        [key: string]: string
    }
    correctOption: number
    marks: number
    difficulty: 'Easy' | 'Medium' | 'Hard'
    tagId: number
    usage: number
    quizVariants: any[]
    createdAt: string
}

export const getCourseData = create<StoreCourseData>((set) => ({
    mentorshipByCourseId: {},
    setBootcamps: (bootcamps) => set((state) => ({
        mentorshipByCourseId: {
            ...state.mentorshipByCourseId,
            ...Object.fromEntries(bootcamps.map(({ id, mentorshipEnabled }) => [id, mentorshipEnabled === true])),
        },
    })),
    courseData: {
        id: 0,
        name: '',
        bootcampTopic: '',
        description: '',
        coverImage: '',
        collaborator: '',
        duration: 0,
        language: 'string',
        startTime: '',
        unassigned_students: 0,
    },
    Permissions: {
        editCourse: false,
        viewBatch: false,
        viewModule: false,
        viewSetting: false,
        viewStudent: false,
        viewSubmission: false,
    },
    setCourseData: (newValue: CourseData) => {
        set({ courseData: newValue })
    },
    setPermissions: (newValue: Permissions) => {
        set({ Permissions: newValue })
    },
    fetchCourseDetails: async (courseId: number): Promise<boolean> => {
        try {
            await fetchCourseById(courseId.toString())
            return true
        } catch (error: unknown) {
            console.error('Error fetching course details:', error)
            if (axios.isAxiosError(error)) {
                if (error?.response?.data.message === 'Bootcamp not found!')
                    return false
            } else {
                console.error('Unknown error', error)
            }
            return true
        }
    },
}))

export const getBatchData = create<StoreBatchData>((set) => ({
    batchData: [],
    setBatchData: (newValue: BatchData[]) => {
        set({ batchData: newValue })
    },
    fetchBatches: async (courseId: number) => {
        try {
            const response = await api.get(`/bootcamp/batches/${courseId}`)
            const data = response.data
            set({
                batchData: data.data,
                totalBatches: data.totalBatches,
                totalPages: data.totalPages,
            })
        } catch (error) {
            console.error('Error fetching batches', error)
            set({ batchData: [] })
        }
    },
}))
// ------------------------------
type deleteStudentStore = {
    isDeleteModalOpen: boolean
    setDeleteModalOpen: (newValue: boolean) => void
    deleteStudentId: any
    setDeleteStudentId: (newValue: any) => void
}

export const getDeleteStudentStore = create<deleteStudentStore>((set) => ({
    isDeleteModalOpen: false,
    setDeleteModalOpen: (newValue: boolean) => {
        set({ isDeleteModalOpen: newValue })
    },
    deleteStudentId: null,
    setDeleteStudentId: (newValue: any) => {
        set({ deleteStudentId: newValue })
    },
}))
// ------------------------------

// set assessment preview content in a state:

type assessmentPreviewStore = {
    assessmentPreviewContent: any
    setAssessmentPreviewContent: (newValue: any) => void
}

export const getAssessmentPreviewStore = create<assessmentPreviewStore>(
    (set) => ({
        assessmentPreviewContent: null,
        setAssessmentPreviewContent: (newValue: any) => {
            set({ assessmentPreviewContent: newValue })
        },
    })
)

type videoPreviewStore = {
    videoPreviewContent: any
    setVideoPreviewContent: (newValue: any) => void
}

export const getVideoPreviewStore = create<videoPreviewStore>((set) => ({
    videoPreviewContent: null,
    setVideoPreviewContent: (newValue: any) => {
        set({ videoPreviewContent: newValue })
    },
}))

type articlePreviewStore = {
    articlePreviewContent: any
    setArticlePreviewContent: (newValue: any) => void
}

export const getArticlePreviewStore = create<articlePreviewStore>((set) => ({
    articlePreviewContent: null,
    setArticlePreviewContent: (newValue: any) => {
        set({ articlePreviewContent: newValue })
    },
}))

type quizPreviewStore = {
    quizPreviewContent: any
    setQuizPreviewContent: (newValue: any) => void
}

export const getQuizPreviewStore = create<quizPreviewStore>((set) => ({
    quizPreviewContent: null,
    setQuizPreviewContent: (newValue: any) => {
        set({ quizPreviewContent: newValue })
    },
}))

type assignmentPreviewStore = {
    assignmentPreviewContent: any
    setAssignmentPreviewContent: (newValue: any) => void
}

export const getAssignmentPreviewStore = create<assignmentPreviewStore>(
    (set) => ({
        assignmentPreviewContent: null,
        setAssignmentPreviewContent: (newValue: any) => {
            set({ assignmentPreviewContent: newValue })
        },
    })
)

type formPreviewStore = {
    formPreviewContent: any
    setFormPreviewContent: (newValue: any) => void
}

export const getFormPreviewStore = create<formPreviewStore>((set) => ({
    formPreviewContent: null,
    setFormPreviewContent: (newValue: any) => {
        set({ formPreviewContent: newValue })
    },
}))

type projectPreviewStore = {
    projectPreviewContent: any
    setProjectPreviewContent: (newValue: any) => void
}

export const getProjectPreviewStore = create<projectPreviewStore>((set) => ({
    projectPreviewContent: null,
    setProjectPreviewContent: (newValue: any) => {
        set({ projectPreviewContent: newValue })
    },
}))

// ------------------------------
// Define the type for the assessment store
type assessmentStore = {
    fullScreenExitInstance: number
    setFullScreenExitInstance: (newValue: number) => void
}

export const getAssessmentStore = create<assessmentStore>((set) => ({
    fullScreenExitInstance: 0,
    setFullScreenExitInstance: (newValue: number) => {
        set({ fullScreenExitInstance: newValue })
    },
}))
// ------------------------------

type storeStudentData = {
    studentsData: any[]
    setStoreStudentData: (newValue: any[]) => void
}

export const getStoreStudentData = create<storeStudentData>((set) => ({
    studentsData: [],
    setStoreStudentData: (newValue: any[]) => {
        set({ studentsData: newValue })
    },
}))
type storeBatchValue = {
    batchValueData: any
    setbatchValueData: (newValue: any) => void
}

export const setStoreBatchValue = create<storeBatchValue>((set) => ({
    batchValueData: '',
    setbatchValueData: (newValue: any) => {
        set({ batchValueData: newValue })
    },
}))

type storequizData = {
    quizData: quiz[]
    setStoreQuizData: (newValue: quiz[]) => void
}
export const getAllQuizData = create<storequizData>((set) => ({
    quizData: [],
    setStoreQuizData: (newValue: quiz[]) => {
        set({ quizData: newValue })
    },
}))

// ----------------Chapter state for Student side--------------

type studentChapterContent = {
    chapterContent: any
    setChapterContent: (newValue: any) => void
}

export const getStudentChapterContentState = create<studentChapterContent>(
    (set) => ({
        chapterContent: {},
        setChapterContent: (newValue: any) => {
            set({ chapterContent: newValue })
        },
    })
)

type chapters = {
    chapters: any[]
    setChapters: (newValue: any[]) => void
}

export const getStudentChaptersState = create<chapters>((set) => ({
    chapters: [],
    setChapters: (newValue: any[]) => {
        set({ chapters: newValue })
    },
}))

type studentModuleName = {
    moduleName: string
    setModuleName: (newValue: string) => void
}

export const getModuleName = create<studentModuleName>((set) => ({
    moduleName: '',
    setModuleName: (newValue: string) => {
        set({ moduleName: newValue })
    },
}))

// ------------------------------

// ----------------Chapter state for Admin side--------------

type chapterContent = {
    chapterContent: any
    setChapterContent: (newValue: any) => void
}

export const getChapterContentState = create<chapterContent>((set) => ({
    chapterContent: null,
    setChapterContent: (newValue: any) => {
        set({ chapterContent: newValue })
    },
}))

type Chapter = {
    chapterId: number
    chapterTitle: string
    topicId: number
    topicName: string
    order: number
}

export type ChapterPermissions = {
    viewChapter?: boolean
    createChapter?: boolean
    editChapter?: boolean
    deleteChapter?: boolean
}

type ChapterData = {
    chapterData: Chapter[];
    setChapterData: (newValue: Chapter[]) => void;
};

export const getChapterDataState = create<ChapterData>((set) => ({
    chapterData: [],
    setChapterData: (newValue: Chapter[]) => {
        set({ chapterData: newValue })
    },
}))

type currentChapter = {
    currentChapter: Chapter[]
    setCurrentChapter: (newValue: Chapter[]) => void
}

export const getCurrentChapterState = create<currentChapter>((set) => ({
    currentChapter: [],
    setCurrentChapter: (newValue: Chapter[]) => {
        set({ currentChapter: newValue })
    },
}))

type topicId = {
    topicId: number | null
    setTopicId: (newValue: number) => void
}

export const getTopicId = create<topicId>((set) => ({
    topicId: null,
    setTopicId: (newValue: number) => {
        set({ topicId: newValue })
    },
}))

type activeChapter = {
    activeChapter: number
    setActiveChapter: (newValue: number) => void
}

export const getActiveChapter = (initialTopicId: number | 0) =>
    create<activeChapter>((set) => ({
        activeChapter: initialTopicId,
        setActiveChapter: (newValue: number) => {
            set({ activeChapter: newValue })
        },
    }))

type moduleName = {
    moduleName: string
    setModuleName: (newValue: string) => void
}

export const getCurrentModuleName = create<moduleName>((set) => ({
    moduleName: '',
    setModuleName: (newValue: string) => {
        set({ moduleName: newValue })
    },
}))

interface Module {
    chapterId: number
    topicName: string
    chapterTitle: string
    topicId: number
    // include other properties as needed
}

type studentModuleData = {
    moduleData: Module[]
    setModuleData: (newValue: Module[]) => void
}

export const getModuleData = create<studentModuleData>((set) => ({
    moduleData: [],
    setModuleData: (newValue: Module[]) => {
        set({ moduleData: newValue })
    },
}))

type scrollPosition = {
    scrollPosition: number
    setScrollPosition: (newValue: number) => void
}

export const getScrollPosition = create<scrollPosition>((set) => ({
    scrollPosition: 0,
    setScrollPosition: (newValue: number) => {
        set({ scrollPosition: newValue })
    },
}))

// ------------------------------

type codingQuestions = {
    codingQuestions: any[]
    setCodingQuestions: (newValue: any[]) => void
}

export const getcodingQuestionState = create<codingQuestions>((set) => ({
    codingQuestions: [],
    setCodingQuestions: (newValue: any[]) => {
        set({ codingQuestions: newValue })
    },
}))
// type  option = {
//     value: string;
//     label: string;
// };
type selectedOptions = {
    selectedOptions: any[]
    setSelectedOptions: (newValue: any[]) => void
}
export const getSelectedOptions = create<selectedOptions>((set) => ({
    selectedOptions: [{ value: '-1', label: 'All Topics' }],
    setSelectedOptions: (newValue: any[]) => {
        set({ selectedOptions: newValue })
    },
}))

export const getSelectedOpenEndedOptions = create<selectedOptions>((set) => ({
    selectedOptions: [{ value: '-1', label: 'All Topics' }],
    setSelectedOptions: (newValue: any[]) => {
        set({ selectedOptions: newValue })
    },
}))
export const getSelectedMCQOptions = create<selectedOptions>((set) => ({
    selectedOptions: [{ value: '-1', label: 'All Topics' }],
    setSelectedOptions: (newValue: any[]) => {
        set({ selectedOptions: newValue })
    },
}))
type difficulty = {
    difficulty: any[]
    setDifficulty: (newValue: any[]) => void
}
export const getDifficulty = create<difficulty>((set) => ({
    difficulty: [{ value: 'None', label: 'All Difficulty' }],
    setDifficulty: (newValue: any[]) => {
        set({ difficulty: newValue })
    },
}))

export const getOpenEndedDifficulty = create<difficulty>((set) => ({
    difficulty: [{ value: 'None', label: 'All Difficulty' }],
    setDifficulty: (newValue: any[]) => {
        set({ difficulty: newValue })
    },
}))

type offset = {
    offset: number
    setOffset: (newValue: number) => void
}

export const getOffset = create<offset>((set) => ({
    offset: OFFSET,
    setOffset: (newValue: number) => {
        const safeOffset = Math.max(0, newValue)
        set({ offset: safeOffset })
    },
}))

type position = {
    position: string
    setPosition: (newValue: string) => void
}

export const getPosition = create<position>((set) => ({
    position: POSITION,
    setPosition: (newValue: string) => {
        set({ position: newValue })
    },
}))
// --------------------------

type deleteCodingQuestion = {
    isDeleteModalOpen: boolean
    setDeleteModalOpen: (newValue: boolean) => void
    deleteCodingQuestionId: null
    setDeleteCodingQuestionId: (newValue: any) => void
}

export const getDeleteCodingQuestion = create<deleteCodingQuestion>((set) => ({
    isDeleteModalOpen: false,
    setDeleteModalOpen: (newValue: boolean) => {
        set({ isDeleteModalOpen: newValue })
    },
    deleteCodingQuestionId: null,
    setDeleteCodingQuestionId: (newValue: any) => {
        set({ deleteCodingQuestionId: newValue })
    },
}))

type deleteQuizQuestion = {
    isDeleteModalOpen: boolean
    setDeleteModalOpen: (newValue: boolean) => void
    deleteQuizQuestionId: null
    setDeleteQuizQuestionId: (newValue: any) => void
}

export const getDeleteQuizQuestion = create<deleteQuizQuestion>((set) => ({
    isDeleteModalOpen: false,
    setDeleteModalOpen: (newValue: boolean) => {
        set({ isDeleteModalOpen: newValue })
    },
    deleteQuizQuestionId: null,
    setDeleteQuizQuestionId: (newValue: any) => {
        set({ deleteQuizQuestionId: newValue })
    },
}))
// ------------------------------

type openEndedQuestions = {
    openEndedQuestions: any[]
    setOpenEndedQuestions: (newValue: any[]) => void
}

export const getopenEndedQuestionstate = create<openEndedQuestions>((set) => ({
    openEndedQuestions: [],
    setOpenEndedQuestions: (newValue: any[]) => {
        set({ openEndedQuestions: newValue })
    },
}))

// ------------------------------
type deleteOpenEndedQuestion = {
    isDeleteModalOpen: boolean
    setDeleteModalOpen: (newValue: boolean) => void
    deleteOpenEndedQuestionId: null
    setdeleteOpenEndedQuestionId: (newValue: any) => void
}

export const getdeleteOpenEndedQuestion = create<deleteOpenEndedQuestion>(
    (set) => ({
        isDeleteModalOpen: false,
        setDeleteModalOpen: (newValue: boolean) => {
            set({ isDeleteModalOpen: newValue })
        },
        deleteOpenEndedQuestionId: null,
        setdeleteOpenEndedQuestionId: (newValue: any) => {
            set({ deleteOpenEndedQuestionId: newValue })
        },
    })
)

type editQuizQuestion = {
    isEditQuizModalOpen: boolean
    setIsEditModalOpen: (newValue: boolean) => void
    quizQuestionId: number
    setIsQuizQuestionId: (newValue: number) => void
}

export const getEditQuizQuestion = create<editQuizQuestion>((set) => ({
    isEditQuizModalOpen: false,
    setIsEditModalOpen: (newValue: boolean) => {
        set({ isEditQuizModalOpen: newValue })
    },
    quizQuestionId: 0,
    setIsQuizQuestionId: (newValue: number) => {
        set({ quizQuestionId: newValue })
    },
}))

// ------------------------------
type saveParam = {
    paramBatchId: number
    setIsParamBatchId: (newValue: number) => void
}

export const getParamBatchId = create<saveParam>((set) => ({
    paramBatchId: 0,
    setIsParamBatchId: (newvalue: number) => {
        set({ paramBatchId: newvalue })
    },
}))

// ------------------------------
type editOpenEndedDialogs = {
    isOpenEndDialogOpen: boolean
    setIsOpenEndDialogOpen: (newValue: boolean) => void
    editOpenEndedQuestionId: null
    setEditOpenEndedQuestionId: (newValue: any) => void
}

export const getEditOpenEndedDialogs = create<editOpenEndedDialogs>((set) => ({
    isOpenEndDialogOpen: false,
    setIsOpenEndDialogOpen: (newValue: boolean) => {
        set({ isOpenEndDialogOpen: newValue })
    },
    editOpenEndedQuestionId: null,
    setEditOpenEndedQuestionId: (newValue: any) => {
        set({ editOpenEndedQuestionId: newValue })
    },
}))

// ------------------------------

// ------------------------------
type editCodingQuestionDialogs = {
    isCodingDialogOpen: boolean
    setIsCodingDialogOpen: (newValue: boolean) => void
    isCodingEditDialogOpen: boolean
    setIsCodingEditDialogOpen: (newValue: boolean) => void
    editCodingQuestionId: number | null
    setEditCodingQuestionId: (newValue: number | null) => void
    isQuestionUsed: boolean
    setIsQuestionUsed: (newValue: boolean) => void
}

export const getEditCodingQuestionDialogs = create<editCodingQuestionDialogs>(
    (set) => ({
        isCodingDialogOpen: false,
        setIsCodingDialogOpen: (newValue: boolean) => {
            set({ isCodingDialogOpen: newValue })
        },
        isCodingEditDialogOpen: false,
        setIsCodingEditDialogOpen: (newValue: boolean) => {
            set({ isCodingEditDialogOpen: newValue })
        },
        editCodingQuestionId: null,
        setEditCodingQuestionId: (newValue: number | null) => {
            set({ editCodingQuestionId: newValue })
        },
        isQuestionUsed: false,
        setIsQuestionUsed: (newValue: boolean) => {
            set({ isQuestionUsed: newValue })
        },
    })
)

// ------------------------------

type codingQuestionTags = {
    tags: any[]
    setTags: (newValue: any[]) => void
}

export const getCodingQuestionTags = create<codingQuestionTags>((set) => ({
    tags: [],
    setTags: (newValue: any[]) => {
        set({ tags: newValue })
    },
}))

// ------------------------------

export const useStudentData = create<CounterStore>((set) => ({
    studentData: null,
    studentsInfo: [],
    token: null,
    setStudentsInfo: (newStudentsInfo: any[]) => {
        set({ studentsInfo: newStudentsInfo })
    },
    anotherStudentState: [],
    setAnotherStudentState: (newValue: any[]) => {
        set({ anotherStudentState: newValue })
    },
}))

export const initializeStudentData = () => {
    if (typeof window !== 'undefined') {
        const storedData = localStorage.getItem('AUTH')
        const token = localStorage.getItem('token')

        return {
            studentData: JSON.parse(storedData || '{}'),
            token: token || null,
        }
    }

    return { studentData: null, token: null }
}

export const useLazyLoadedStudentData = () => {
    const {
        studentData,
        studentsInfo,
        token,
        setStudentsInfo,
        anotherStudentState,
        setAnotherStudentState,
    } = useStudentData()

    useEffect(() => {
        const initializeData = async () => {
            const { studentData: initializedData, token } =
                initializeStudentData()
            useStudentData.setState({ studentData: initializedData })

            // Now you have access to the token and can use it as needed
        }

        initializeData()
    }, []) // Empty dependency array ensures useEffect runs only once when the component mounts

    return {
        studentData,
        studentsInfo,
        setStudentsInfo,
        anotherStudentState,
        setAnotherStudentState,
    }
}

type proctoringDataType = {
    proctoringData: any
    setproctoringData: (newValue: any) => void
    fetchProctoringData: (submissionId: string, studentId: string) => void
}

export const getProctoringDataStore = create<proctoringDataType>((set) => ({
    proctoringData: {},
    setproctoringData: (newValue: any) => {
        set({ proctoringData: newValue })
    },
    fetchProctoringData: async (submissionId, studentId) => {
        await api
            .get(
                `/tracking/assessment/submissionId/${submissionId}?studentId=${studentId}`
            )
            .then((res) => {
                set({ proctoringData: res.data })
            })
    },
}))

type StoreStudentDataNew = {
    students: any
    totalPages: any
    loading: any
    offset: any
    totalStudents: any
    currentPage: any
    limit: any
    search: any
    setStudents: (newValue: any) => void
    setTotalPages: (newValue: any) => void
    setLoading: (newValue: any) => void
    setOffset: (newValue: number | ((prevValue: number) => number)) => void
    setTotalStudents: (newValue: any) => void
    setCurrentPage: (newValue: any) => void
    setLimit: (newValue: any) => void
    setSearch: (newValue: any) => void
}

export const getStoreStudentDataNew = create<StoreStudentDataNew>((set) => ({
    students: [],
    totalPages: 0,
    loading: false,
    offset: 0,
    totalStudents: 0,
    currentPage: 1,
    limit: 10,
    search: '',
    setStudents: (newValue: any) => set({ students: newValue }),
    setTotalPages: (newValue: any) => set({ totalPages: newValue }),
    setLoading: (newValue: any) => set({ loading: newValue }),
    setOffset: (newValue) =>
        set((state) => ({
            offset:
                typeof newValue === 'function'
                    ? newValue(state.offset)
                    : newValue,
        })),
    setTotalStudents: (newValue: any) => set({ totalStudents: newValue }),
    setCurrentPage: (newValue: any) => set({ currentPage: newValue }),
    setLimit: (newValue: any) => set({ limit: newValue }),
    setSearch: (newValue: any) => set({ search: newValue }),
}))

type storeBatchData = {
    studentsBatchData: any[]
    setStoreStudentBatchData: (newValue: any[]) => void
}

export const getStoreStudentBatchData = create<storeBatchData>((set) => ({
    studentsBatchData: [],
    setStoreStudentBatchData: (newValue: any[]) => {
        set({ studentsBatchData: newValue })
    },
}))

interface Option {
    label: string
    value: string
}

type mcqdifficulty = {
    mcqDifficulty: Option[]
    setMcqDifficulty: (newValue: Option[]) => void
}

export const getmcqdifficulty = create<mcqdifficulty>((set) => ({
    mcqDifficulty: [{ value: 'None', label: 'All Difficulty' }],
    setMcqDifficulty: (newValue: Option[]) => {
        set({ mcqDifficulty: newValue })
    },
}))

type mcqSearch = {
    mcqSearch: string
    setmcqSearch: (newValue: string) => void
}

export const getMcqSearch = create<mcqSearch>((set) => ({
    mcqSearch: 'None',
    setmcqSearch: (newValue: string) => {
        set({ mcqSearch: newValue })
    },
}))

// -----------------------AI Generate Questions ----------------------

type generatedQuestions = {
    generatedQuestions: any[]
    setGeneratedQuestions: (newValue: any[]) => void
}

export const getGeneratedQuestions = create<generatedQuestions>((set) => ({
    generatedQuestions: [],
    setGeneratedQuestions: (newValue: any[]) => {
        set({ generatedQuestions: newValue })
    },
}))

export type RequestBodyType = {
    quizzes: {
        tagId: number
        difficulty: string
        variantMCQs: {
            question: string
            options: { 1: string; 2: string; 3: string; 4: string }
        }[]
    }[]
}

type requestBody = {
    requestBody: RequestBodyType
    setRequestBody: (newValue: RequestBodyType) => void
}

export const getRequestBody = create<requestBody>((set) => ({
    requestBody: {
        quizzes: [],
    },
    setRequestBody: (newValue: RequestBodyType) => {
        set({ requestBody: newValue })
    },
}))

// -----------------------AI Generate Questions ----------------------

type isPreviewModalOpen = {
    isPreviewModalOpen: boolean
    setIsPreviewModalOpen: (newValue: boolean) => void
}

export const getisPreviewModalOpen = create<isPreviewModalOpen>((set) => ({
    isPreviewModalOpen: false,
    setIsPreviewModalOpen: (newValue: boolean) => {
        set({ isPreviewModalOpen: newValue })
    },
}))

type QuestionsReadyEvent = {
    count: number
    questionIds: number[]
    receivedAt: number
}

type GenerationJobMeta = {
    message: string
    totalJobs: number
    jobIds: string[]
}

type SocketConnectionStore = {
    isConnected: boolean
    lastQuestionsReadyEvent: QuestionsReadyEvent | null
    isGeneratingQuestions: boolean
    generationProgress: number
    totalJobs: number
    completedJobs: number
    generationJobMeta: GenerationJobMeta | null
    setIsConnected: (value: boolean) => void
    setLastQuestionsReadyEvent: (value: QuestionsReadyEvent | null) => void
    startGeneratingQuestions: (payload?: Partial<GenerationJobMeta>) => void
    stopGeneratingQuestions: () => void
    setGenerationProgress: (value: number) => void
    incrementCompletedJobs: () => void
}

export const getSocketConnectionStore = create<SocketConnectionStore>((set) => ({
    isConnected: false,
    lastQuestionsReadyEvent: null,
    isGeneratingQuestions: false,
    generationProgress: 0,
    totalJobs: 1,
    completedJobs: 0,
    generationJobMeta: null,
    setIsConnected: (value) => set({ isConnected: value }),
    setLastQuestionsReadyEvent: (value) => set({ lastQuestionsReadyEvent: value }),
    startGeneratingQuestions: (payload) =>
        set(() => {
            const totalJobs = Math.max(1, Number(payload?.totalJobs || 1))
            const jobIds = Array.isArray(payload?.jobIds) ? payload.jobIds : []
            const message = payload?.message || ''

            return {
                isGeneratingQuestions: true,
                generationProgress: 1,
                totalJobs,
                completedJobs: 0,
                generationJobMeta: {
                    message,
                    totalJobs,
                    jobIds,
                },
            }
        }),
    stopGeneratingQuestions: () =>
        set({
            isGeneratingQuestions: false,
            generationProgress: 0,
            totalJobs: 1,
            completedJobs: 0,
            generationJobMeta: null,
        }),
    setGenerationProgress: (value) =>
        set({ generationProgress: Math.max(0, Math.min(100, value)) }),
    incrementCompletedJobs: () =>
        set((state) => ({
            completedJobs: Math.min(state.totalJobs, state.completedJobs + 1),
        })),
}))

// ------------------------- User ------------------------
interface User {
    rolesList: any[]
    id: string
    email: string
    name: string
    profile_picture?: string
    [key: string]: any // Allow additional properties if the structure varies
}

type UserState = {
    user: User
    setUser: (newValue: User) => void
}

export const getUser = create<UserState>()(
    persist(
        (set) => ({
            user: {
                rolesList: [],
                id: '',
                email: '',
                name: '',
            },
            setUser: (newValue: User) => {
                set({ user: newValue })
            },
        }),
        {
            name: 'user-storage', // Key for localStorage or other storage
            // Optional: Customize storage, serialize/deserialize logic, etc.
            partialize: (state) => ({ user: state.user }), // Save only the user property
        }
    )
)

// --------------------------------------------

type editStudent = {
    isStudent: number
    setIsStudent: (newValue: number) => void
}

export const getEditStudent = create<editStudent>((set) => ({
    isStudent: 0,
    setIsStudent: (newValue: number) => {
        set({ isStudent: newValue })
    },
}))

type StudentInfo = {
    email: string
    name: string
}

type studentData = {
    studentData: StudentInfo
    setStudentData: (newValue: StudentInfo) => void
}

export const getStudentData = create<studentData>((set) => ({
    studentData: {
        email: '',
        name: '',
    },
    setStudentData: (newValue: StudentInfo) => {
        set({ studentData: newValue })
    },
}))

// ---------------------------------------------
type updateChapterList = {
    isChapterUpdated: boolean
    setIsChapterUpdated: (newValue: boolean) => void
}

export const getChapterUpdateStatus = create<updateChapterList>((set) => ({
    isChapterUpdated: false,
    setIsChapterUpdated: (newValue: boolean) => {
        set({ isChapterUpdated: newValue })
    },
}))

type isRowUnSelectedType = {
    isRowUnSelected: boolean
    setIsRowUnSelected: (newValue: boolean) => void
}

export const getIsRowSelected = create<isRowUnSelectedType>((set) => ({
    isRowUnSelected: false,
    setIsRowUnSelected: (newValue: boolean) => {
        set({ isRowUnSelected: newValue })
    },
}))

// ---------------------------------------------
type isReattemptApprovedType = {
    isReattemptApproved: boolean
    setIsReattemptApproved: (newValue: boolean) => void
}

export const getIsReattemptApproved = create<isReattemptApprovedType>(
    (set) => ({
        isReattemptApproved: false,
        setIsReattemptApproved: (newValue: boolean) => {
            set({ isReattemptApproved: newValue })
        },
    })
)

interface ModuleData {
    moduleName: string[]
}

interface ModuleStore {
    moduleData: ModuleData
    setModuleData: (newValue: ModuleData) => void
}

export const getModuleDataNew = create<ModuleStore>((set) => ({
    moduleData: {
        moduleName: [''],
    },
    setModuleData: (newValue: ModuleData) => {
        set({ moduleData: newValue })
    },
}))

// ------------------------- User ------------------------

// Theme Store for Student Section
type ThemeStore = {
    isDark: boolean
    toggleTheme: () => void
    setTheme: (isDark: boolean) => void
}

export const useThemeStore = create<ThemeStore>()(
    persist(
        (set, get) => ({
            isDark: false,
            toggleTheme: () => {
                const newIsDark = !get().isDark
                set({ isDark: newIsDark })
                // Apply theme to document
                if (typeof window !== 'undefined') {
                    if (newIsDark) {
                        document.documentElement.classList.add('dark')
                    } else {
                        document.documentElement.classList.remove('dark')
                    }
                }
            },
            setTheme: (isDark: boolean) => {
                set({ isDark })
                // Apply theme to document
                if (typeof window !== 'undefined') {
                    if (isDark) {
                        document.documentElement.classList.add('dark')
                    } else {
                        document.documentElement.classList.remove('dark')
                    }
                }
            },
        }),
        {
            name: 'student-theme-storage',
            partialize: (state) => ({ isDark: state.isDark }),
            onRehydrateStorage: () => (state) => {
                // Apply theme immediately after rehydration
                if (typeof window !== 'undefined' && state) {
                    if (state.isDark) {
                        document.documentElement.classList.add('dark')
                    } else {
                        document.documentElement.classList.remove('dark')
                    }
                }
            },
        }
    )
)

interface CodingSubmissionStore {
    codingSubmissionAction: any
    setCodingSubmissionAction: (action: any) => void
}

export const useCodingSubmissionStore = create<CodingSubmissionStore>(
    (set) => ({
        codingSubmissionAction: null,
        setCodingSubmissionAction: (action) =>
            set({ codingSubmissionAction: action }),
    })
)

interface isStudentEnrolledInOneCourseStore {
    isStudentEnrolledInOneCourse: boolean
    setIsStudentEnrolledInOneCourse: (newValue: boolean) => void
}

export const useIsStudentEnrolledInOneCourseStore =
    create<isStudentEnrolledInOneCourseStore>((set) => ({
        isStudentEnrolledInOneCourse: true,
        setIsStudentEnrolledInOneCourse: (newValue: boolean) => {
            set({ isStudentEnrolledInOneCourse: newValue })
        },
    }))

interface VideoProgressState {
    progress: Record<string, number>
    setProgress: (videoId: string, time: number) => void
    clearProgress: (videoId: string) => void
}

export const useVideoStore = create<VideoProgressState>()(
    persist(
        (set) => ({
            progress: {},
            setProgress: (videoId, time) =>
                set((state) => ({
                    progress: {
                        ...state.progress,
                        [videoId]: time,
                    },
                })),
            clearProgress: (videoId) =>
                set((state) => {
                    const { [videoId]: _removed, ...rest } = state.progress
                    return { progress: rest }
                }),
        }),
        {
            name: 'video-progress', // key in localStorage
        }
    )
)

export interface ClassData {
    id: number
    title: string
    startTime: string
    endTime: string
    s3Link: string | null
    moduleId: number | null
    chapterId: number | null
    attendanceStatus: string
    duration: number
}

type classCompleted = {
    completedClasses: ClassData[]
    setCompletedClasses: (newValue: ClassData[]) => void
}

export const getCompletedClasses = create<classCompleted>((set) => ({
    completedClasses: [],
    setCompletedClasses: (newValue: ClassData[]) => {
        set({ completedClasses: newValue })
    },
}))


type attendancePercentage = {
    attendancePercentage: number
    setAttendancePercentage: (newValue: number) => void
}

export const getAttendancePercentage = create<attendancePercentage>((set) => ({
    attendancePercentage: 0,
    setAttendancePercentage: (newValue: number) => {
        set({ attendancePercentage: newValue })
    },
}))
