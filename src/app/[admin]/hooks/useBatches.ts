"use client"
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, usePathname, useParams,useSearchParams } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'

import { api } from '@/utils/axios.config'
import { getBatchData, getCourseData, getStoreStudentData, getDeleteStudentStore, getUser } from '@/store/store'
import { toast } from '@/components/ui/use-toast'
import useDebounce from '@/app/[admin]/hooks/useDebounce'
import { fetchStudentData } from '@/utils/students'
import { createColumns } from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/(courseTabs)/batches/columns'
import { useAssignBatch } from '@/app/[admin]/hooks/useAssignBatch'
import { requiredEmailSchema } from '@/utils/validation/nameEmail'
import {
    StudentData,
    BatchSuggestion,
    StudentDataState,
    ParamsType,
    EnhancedBatch,
    PermissionsType,
} from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/(courseTabs)/batches/courseBatchesType'

export default function useBatches(params: ParamsType) {
    const router = useRouter()
    const { organizationId } = useParams()
    const { user } = getUser()
    const pathname = usePathname()
    const userRole = user?.rolesList?.[0]?.toLowerCase() || ''
    const orgId = Number(organizationId) || user?.orgId;

    const { students } = { students: [] as StudentData[] } // placeholder if needed

    const { courseData, fetchCourseDetails } = getCourseData()
    const { batchData, setBatchData } = getBatchData()
    const { setStoreStudentData } = getStoreStudentData()
    const { setDeleteModalOpen, isDeleteModalOpen } = getDeleteStudentStore()
    const { assignBatch } = useAssignBatch()
const searchParams = useSearchParams()

    const [loading, setLoading] = useState(true)
    const [assignStudents, setAssignStudents] = useState('')
    const [manualAssignmentMethod, setManualAssignmentMethod] = useState('unassigned')
    const [selectedRows, setSelectedRows] = useState<StudentData[]>([])
    const [totalStudents, setTotalStudents] = useState<StudentData[]>([])
    const [searchStudent, setSearchStudent] = useState('')
    const debouncedSearchStudent = useDebounce(searchStudent, 1000)
    const [studentData, setStudentData] = useState<StudentDataState | any>({})
    const [isManualValid, setIsManualValid] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [csvFile, setCsvFile] = useState<File | null>(null)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [singleStudentData, setSingleStudentData] = useState({ name: '', email: '' })
    const [permissions, setPermissions] = useState<PermissionsType>({
        createBatch: false,
        deleteBatch: false,
        editBatch: false,
        viewBatch: false,
    })

    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [editingBatch, setEditingBatch] = useState<EnhancedBatch | null>(null)
    const [currentStep, setCurrentStep] = useState(1)
    const [totalBatches, setTotalBatches] = useState(0);
    const [batchesPerPage, setBatchesPerPage] = useState(10);
    // Ref mirrors batchesPerPage so defaultFetchApi stays stable across re-renders
    const batchesPerPageRef = useRef(10);
    batchesPerPageRef.current = batchesPerPage;

    const [batchToDelete, setBatchToDelete] = useState<EnhancedBatch | null>(null)

    const getStatusColor = (status: string) => {
        const normalizedStatus = status?.toLowerCase()
        switch (normalizedStatus) {
            case 'ongoing':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/40'
            case 'not_started':
                return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/40'
            case 'completed':
                return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/40'
            default:
                return 'bg-muted text-foreground border-border'
        }
    }

    const determineBatchStatus = (batch: any): 'not_started' | 'ongoing' | 'completed' => {
        if (batch.status) return batch.status
        if (batch.students_enrolled === 0) return 'not_started'
        if (batch.students_enrolled >= batch.capEnrollment) return 'completed'
        return 'ongoing'
    }

    const enhancedBatchData: EnhancedBatch[] = useMemo(() => {
        if (!batchData) return []

        return batchData
            .map((batch: any) => ({
                id: batch.id,
                name: batch.name,
                instructorEmail: batch.instructorEmail || 'instructor@example.com',
                capEnrollment: batch.capEnrollment || 30,
                students_enrolled: batch.students_enrolled || 0,
                status: determineBatchStatus(batch),
                startDate: batch.startDate || '2024-01-15',
                endDate: batch.endDate || '2024-04-15',
            }))
            .sort((a, b) => {
                return new Date(a.startDate).getTime() - new Date(b.endDate).getTime()
            })
    }, [batchData])

    const formatDate = (dateString: string): string => {
        if (!dateString) return ''
        try {
            const date = new Date(dateString)
            return date.toISOString().split('T')[0]
        } catch (error) {
            console.error('Date formatting error:', error)
            return dateString.split('T')[0] || dateString.substring(0, 10)
        }
    }

    const fetchSuggestionsApi = useCallback(
        async (query: string): Promise<BatchSuggestion[]> => {
            const response = await api.get(`/bootcamp/searchBatch/${params.courseId}?searchTerm=${query.trim()}`)
            return response.data || []
        },
        [params.courseId]
    )

    const fetchSearchResultsApi = useCallback(
        async (query: string) => {
            setSearchQuery(query)
            setLoading(true)
            try {
                const response = await api.get(`/bootcamp/searchBatch/${params.courseId}?searchTerm=${query.trim()}`)
                setBatchData(response.data?.data || response.data || [])
                if (response.data?.totalBatches !== undefined) setTotalBatches(response.data.totalBatches)
                if (response.data?.permissions) setPermissions(response.data.permissions)
                return response.data || []
            } finally {
                setLoading(false)
            }
        },
        [params.courseId, setBatchData]
    )
    const isFetchingRef = useRef(false);

    const defaultFetchApi = useCallback(
        async (offset: number = 0, limit: number = batchesPerPageRef.current) => {
            // Guard: agar pehle se fetch chal raha hai, toh naya call ignore karo
            if (isFetchingRef.current) return [];

            isFetchingRef.current = true;
            setLoading(true);
            try {
                const response = await api.get(
                    `/bootcamp/batches/${params.courseId}?limit=${limit}&offset=${offset}`
                );

                setBatchData(response.data?.data || []);
                setTotalBatches(response.data?.totalBatches || 0);
                setPermissions(response.data?.permissions);

                return response.data?.data || [];
            } catch (error) {
                console.error(error);
                return [];
            } finally {
                setLoading(false);
                isFetchingRef.current = false;
            }
        },
        // batchesPerPage intentionally excluded — read via ref to keep this stable
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [params.courseId, setBatchData]
    );


    // Create dynamic form schema function that includes current students check
    const createFormSchema = (editingBatch: EnhancedBatch | null) => {
        return z.object({
            name: z.string().min(3, { message: 'Batch name must be at least 3 characters.' }),
            instructorEmail: requiredEmailSchema,
            bootcampId: z.string().refine((bootcampId) => !isNaN(parseInt(bootcampId))),
            capEnrollment: z.string()
                .refine((capEnrollment) => {
                    const parsedValue = parseInt(capEnrollment)
                    return !isNaN(parsedValue) && parsedValue > 0 && parsedValue <= 100000
                }, { message: 'Cap Enrollment must be a positive number from 1 to 100000' })
                .superRefine((capEnrollment, ctx) => {
                    // Additional validation for edit mode
                    if (editingBatch) {
                        const parsedValue = parseInt(capEnrollment)
                        const currentStudents = editingBatch.students_enrolled || 0

                        if (parsedValue < currentStudents) {
                            ctx.addIssue({
                                code: z.ZodIssueCode.custom,
                                message: `Cap enrollment cannot be less than the number of current students (${currentStudents}).`
                            })
                        }
                    }
                }),
            assignLearners: z.string(),
        })
    }

    const formSchema = useMemo(() => createFormSchema(editingBatch), [editingBatch])

    const form = useForm<z.infer<ReturnType<typeof createFormSchema>>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: '',
            instructorEmail: '',
            bootcampId: courseData?.id?.toString() ?? '',
            capEnrollment: '',
            assignLearners: 'all',
        },
        mode: 'onChange',
    })

    // Update form validation when editingBatch changes
    useEffect(() => {
        if (editingBatch) {
            // Re-validate the form with new schema
            form.trigger('capEnrollment')
        }
    }, [editingBatch, form])

    const handleEditBatch = (batch: EnhancedBatch) => {
        setEditingBatch(batch)
        form.reset({
            name: batch.name,
            instructorEmail: batch.instructorEmail,
            bootcampId: courseData?.id.toString() ?? '',
            capEnrollment: batch.capEnrollment.toString(),
            assignLearners: 'all',
        })
        setIsEditModalOpen(true)
        setCurrentStep(1)

        // Trigger validation after setting the batch
        setTimeout(() => {
            form.trigger('capEnrollment')
        }, 0)
    }

    const handleDeleteBatch = (batch: EnhancedBatch) => {
        setBatchToDelete(batch)
        setDeleteModalOpen(true)
    }

    const batchDeleteHandler = async () => {
        if (!batchToDelete) return
        try {
            await api.delete(`/batch/${batchToDelete.id}`)
            toast.success({
                title: 'Success',
                description: 'Batch deleted successfully'
            })
            setDeleteModalOpen(false)
            setBatchToDelete(null)
            defaultFetchApi()
        } catch (error) {
            toast.error({
                title: 'Failed',
                description: 'Error deleting batch'
            })
            console.error('Error deleting batch', error)
        }
    }

    const handleUpdateBatch = async (values: z.infer<typeof formSchema>) => {
        if (!editingBatch) return
        try {
            const previousInstructorEmail = editingBatch.instructorEmail || ''
            const updatedInstructorEmail = values.instructorEmail || ''
            const hasInstructorEmailChanged =
                previousInstructorEmail.trim().toLowerCase() !==
                updatedInstructorEmail.trim().toLowerCase()

            const convertedData = {
                name: values.name,
                instructorEmail: values.instructorEmail,
                capEnrollment: +values.capEnrollment,
                ...(hasInstructorEmailChanged && { previousInstructorEmail }),
            }
            await api.put(`/batch/${editingBatch.id}`, convertedData)
            toast.success({
                title: 'Success',
                description: 'Batch updated successfully'
            })
            defaultFetchApi()
            setIsEditModalOpen(false)
            setEditingBatch(null)
        } catch (error: any) {
            toast.error({
                title: 'Failed',
                description: error.response?.data?.message || 'Failed to update batch'
            })
            console.error('Failed to update batch', error)
        }
    }

    const handleViewStudents = (batchId: string | number, batchName: string) => {
        router.push(`/${userRole}/organizations/${orgId}/courses/${params.courseId}/batch/${batchId}`)
    }

    const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file && file.type === 'text/csv') {
            setCsvFile(file)
        }
    }

    const handleSingleStudentChange = (field: string, value: string) => {
        setSingleStudentData((prev) => ({ ...prev, [field]: value }))
    }

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        if (isEditModalOpen && editingBatch) {
            return handleUpdateBatch(values)
        }

        try {
            let studentIds: number[] = []
            let assignAll = true
            let studentsToAdd: any[] = []

            if (assignStudents === 'manually') {
                assignAll = false
                if (manualAssignmentMethod === 'unassigned') {
                    studentIds = selectedRows.map((student) => student.id)
                    if (studentIds.length === 0) {
                        toast.error({
                            title: 'Error',
                            description: 'Please select at least one student'
                        })
                        return false
                    }
                } else if (manualAssignmentMethod === 'single') {
                    if (!singleStudentData.name.trim() || !singleStudentData.email.trim()) {
                        toast.error({
                            title: 'Error',
                            description: 'Please enter both name and email'
                        })
                        return false
                    }
                    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
                    if (!emailRegex.test(singleStudentData.email)) {
                        toast.error({
                            title: 'Error',
                            description: 'Please enter a valid email address'
                        })
                        return false
                    }
                    studentsToAdd = [{ name: singleStudentData.name.trim(), email: singleStudentData.email.trim() }]
                } else if (manualAssignmentMethod === 'csv') {
                    if (!studentData || !Array.isArray(studentData) || studentData.length === 0) {
                        toast.error({
                            title: 'Error',
                            description: 'Please upload a valid CSV file'
                        })
                        return false
                    }
                    studentsToAdd = studentData
                }
            }

            const bootcampId = parseInt(String(params.courseId))
            if (isNaN(bootcampId) || bootcampId <= 0) {
                toast.error({
                    title: 'Error',
                    description: 'Invalid course ID'
                })
                return false
            }

            const batchPayload = {
                name: values.name,
                instructorEmail: values.instructorEmail,
                bootcampId: bootcampId,
                capEnrollment: +values.capEnrollment,
                assignAll: assignAll,
                studentIds: studentIds,
            }

            const convertedName = batchPayload.name.replace(/\s+/g, '').toLowerCase()
            const matchedBatchData = enhancedBatchData?.find((batch) => convertedName === batch.name.replace(/\s+/g, '').toLowerCase())
            if (matchedBatchData) {
                toast.error({
                    title: 'Error',
                    description: 'A batch with this name already exists'
                })
                return false
            }

            const batchResponse = await api.post(`/batch`, batchPayload)
            const newBatchId = batchResponse.data.data?.id || batchResponse.data.id

            if (studentsToAdd.length > 0) {
                try {
                    await assignBatch({
                        bootcampId: params.courseId,
                        batchId: newBatchId,
                        students: studentsToAdd,
                    })
                } catch (error) {
                    toast.warning({
                        title: 'Partial Success',
                        description: 'Batch created but some students could not be added'
                    })
                    console.warn('Partial success: batch created but students not added', error)
                }
            }

            setAssignStudents('')
            setManualAssignmentMethod('unassigned')
            setSelectedRows([])
            setStudentData({})
            setSingleStudentData({ name: '', email: '' })

            if (params.courseId) {
                fetchStudentData(params.courseId, setStoreStudentData)
                fetchCourseDetails(params.courseId)
                defaultFetchApi()
            }

            toast.success({
                title: 'Success',
                description: 'Batch created successfully'
            })
            getUnAssignedStudents()
            return true
        } catch (error: any) {
            toast.error({
                title: 'Failed',
                description: error.response?.data?.message || 'Failed to create batch'
            })
            setAssignStudents('')
            setManualAssignmentMethod('unassigned')
            setSelectedRows([])
            console.error('Error creating batch:', error)
            return false
        }
    }
    useEffect(() => {
        if (!params.courseId) return

        const urlSearch = searchParams.get('search')?.trim()

        ;(async () => {
            await defaultFetchApi()         
            if (urlSearch) {
                await fetchSearchResultsApi(urlSearch)   
            }
        })()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [params.courseId])

    const getUnAssignedStudents = useCallback(async () => {
        try {
            const res = await api.get(`/batch/allUnassignStudent/${params.courseId}?searchTerm=${debouncedSearchStudent}`)
            setTotalStudents(res.data.data)
        } catch (err) {
            console.error('Failed to fetch unassigned students:', err)
        }
    }, [debouncedSearchStudent, params.courseId])

    useEffect(() => {
        if (debouncedSearchStudent) {
            getUnAssignedStudents()
        }
    }, [getUnAssignedStudents, debouncedSearchStudent])

    const handleSearchStudents = (e: React.ChangeEvent<HTMLInputElement>) => setSearchStudent(e.target.value)

    const assignLearners = form.watch('assignLearners')
    const capEnrollmentValue = form.watch('capEnrollment')

    const columns = useMemo(() => createColumns(Number(capEnrollmentValue)), [capEnrollmentValue])

    return {
        courseData,
        enhancedBatchData,
        loading,
        permissions,
        isCreateModalOpen,
        setIsCreateModalOpen,
        isEditModalOpen,
        setIsEditModalOpen,
        editingBatch,
        setEditingBatch,
        currentStep,
        setCurrentStep,
        batchToDelete,
        setBatchToDelete,
        assignStudents,
        setAssignStudents,
        manualAssignmentMethod,
        setManualAssignmentMethod,
        selectedRows,
        setSelectedRows,
        totalStudents,
        searchStudent,
        handleSearchStudents,
        studentData,
        setStudentData,
        isManualValid,
        setIsManualValid,
        searchQuery,
        setSearchQuery,
        csvFile,
        setCsvFile,
        singleStudentData,
        setSingleStudentData,
        handleSingleStudentChange,
        fetchSuggestionsApi,
        fetchSearchResultsApi,
        defaultFetchApi,
        handleEditBatch,
        handleDeleteBatch,
        batchDeleteHandler,
        handleUpdateBatch,
        handleViewStudents,
        handleCsvFileChange,
        onSubmit,
        columns,
        getStatusColor,
        formatDate,
        assignLearners,
        form,
        getUnAssignedStudents,
        isDeleteModalOpen,
        setDeleteModalOpen,
        totalBatches,
        batchesPerPage,
        setBatchesPerPage,
    }
}

