'use client'

import { ColumnDef } from '@tanstack/react-table'
import { DataTableColumnHeader } from '@/app/_components/datatable/data-table-column-header'
import { CodingQuestion } from '@/utils/data/schema'
import { Edit, Trash2, Eye } from 'lucide-react'
import { Dialog, DialogTrigger } from '@/components/ui/dialog'
import { DELETE_CODING_QUESTION_CONFIRMATION } from '@/utils/constant'
import DeleteConfirmationModal from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/_components/deleteModal'
import {
    getDeleteCodingQuestion,
    getEditCodingQuestionDialogs,
    getcodingQuestionState,
    getCodingQuestionTags,
    getSelectedOptions,
    getDifficulty,
    getOffset,
    getPosition,
} from '@/store/store'
import { cn, difficultyColor } from '@/lib/utils'

import {
    handleConfirm,
    handleDelete,
    handleDeleteModal,
    handleEditCodingQuestion,
    filteredCodingQuestions,
} from '@/utils/admin'
import QuestionDescriptionModal from '../../courses/[courseId]/module/_components/Assessment/QuestionDescriptionModal'
import NoTestCasesBadge from '../_components/NoTestCasesBadge'
import { hasNoTestCasesYet } from '@/utils/codingQuestion'
// import QuestionDescriptionModal from '../../courses/[courseId]/module/_components/Assessment/QuestionDescriptionModal'

export const columns: ColumnDef<CodingQuestion>[] = [
    {
        accessorKey: 'problemName',
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="Question" />
        ),
        cell: ({ row }) => {
            const codingQuestion = row.original

            return (
                <span className="text-start w-[400px] flex flex-wrap items-center gap-2">
                    {codingQuestion.title}
                    {/* E.g. its first test session expired before publishing. */}
                    {hasNoTestCasesYet(codingQuestion) && (
                        <NoTestCasesBadge title="Open it with Edit to set up its test cases. Until then it cannot be added to a chapter or an assessment." />
                    )}
                </span>
            )
        },
        enableSorting: true,
    },
    {
        accessorKey: 'tagId',
        header: ({ column }) => (
            <DataTableColumnHeader column={column} title="Topic" />
        ),
        cell: ({ row }) => {
            const codingQuestion = row.original
            const { tags } = getCodingQuestionTags()

            // Find the topic name based on tagId
            const topicName =
                tags.find((tag) => tag.id === codingQuestion.tagId)?.tagName ||
                'Unknown Topic'

            return (
                <div className="flex items-center">
                    <span className="text-sm font-medium rounded-md">
                        {topicName}
                    </span>
                </div>
            )
        },
        enableSorting: true,
    },
    {
        accessorKey: 'difficulty',
        header: ({ column }) => (
            <DataTableColumnHeader
                className="flex justify-center"
                column={column}
                title="Difficulty"
            />
        ),
        cell: ({ row }) => {
            const codingQuestion = row.original

            return (
                <div
                    className={cn(
                        `flex items-center rounded-full border justify-center`,
                        difficultyColor(codingQuestion.difficulty)
                    )}
                >
                    <span className="text-center">
                        {codingQuestion.difficulty}
                    </span>
                </div>
            )
        },
        enableSorting: true,
    },
    {
        accessorKey: 'usage',
        header: ({ column }) => (
            <DataTableColumnHeader
                className="flex justify-center"
                column={column}
                title="Usage"
            />
        ),
        cell: ({ row }) => {
            const codingQuestion = row.original

            return (
                <div className="flex items-center justify-center">
                    {codingQuestion?.usage ? codingQuestion?.usage : 0}
                </div>
            )
        },
        enableSorting: true,
    },
    {
        accessorKey: 'createdAt',
        header: ({ column }) => (
            <DataTableColumnHeader
                className="flex justify-center"
                column={column}
                title="Created"
            />
        ),
        cell: ({ row }) => {
            const codingQuestion = row.original
            const createdDate = codingQuestion.createdAt
                ? new Date(codingQuestion.createdAt).toLocaleDateString(
                      'en-GB',
                      {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                      }
                  )
                : 'N/A'

            return (
                <div className="flex items-center justify-center">
                    <span className="text-sm">{createdDate}</span>
                </div>
            )
        },
        enableSorting: true,
    },
    {
        id: 'actions1',
        header: ({ column }) => (
            <DataTableColumnHeader
                className="flex justify-center"
                column={column}
                title="Preview"
            />
        ),
        cell: ({ row }) => {
            const codingQuestion = row.original
            const {tags} = getCodingQuestionTags()

            //Define topicName here as well
            const topicName = tags.find(tag => tag.id === codingQuestion.tagId)?.tagName || 'Unknown Topic'

            return (
                <div className="flex justify-center">
                    <Dialog>
                        <DialogTrigger asChild>
                            <button>
                                <Eye size={18} className="cursor-pointer" />
                            </button>
                        </DialogTrigger>
                        <QuestionDescriptionModal
                            question={codingQuestion}
                            type="coding"
                            tagName={topicName}
                        />
                    </Dialog>
                </div>
            )
        },
    },
    {
        id: 'actions',
        // cell: ({ row }) => <DataTableRowActions row={row} />,
        cell: ({ row }) => {
            const codingQuestion = row.original
            const {
                isDeleteModalOpen,
                setDeleteModalOpen,
                deleteCodingQuestionId,
                setDeleteCodingQuestionId,
            } = getDeleteCodingQuestion()

            const {
                setEditCodingQuestionId,
                isCodingEditDialogOpen,
                setIsCodingEditDialogOpen,
                setIsQuestionUsed,
            } = getEditCodingQuestionDialogs()

            const { codingQuestions, setCodingQuestions } =
                getcodingQuestionState()
            const { selectedOptions, setSelectedOptions } = getSelectedOptions()
            const { difficulty, setDifficulty } = getDifficulty()
            const { offset, setOffset } = getOffset()
            const { position, setPosition } = getPosition()
            const pathname = window.location.pathname
            const organizationId = pathname.split('/')[3]
            const orgId = Number(organizationId)

            return (
                <>
                    <div className="flex">
                        <Edit
                            className="cursor-pointer mr-5"
                            size={18}
                            onClick={() => {
                                handleEditCodingQuestion(
                                    codingQuestion,
                                    setIsCodingEditDialogOpen,
                                    setEditCodingQuestionId,
                                    setIsQuestionUsed
                                )
                            }}
                        />

                        <Trash2
                            onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteModal(
                                    setDeleteModalOpen,
                                    setDeleteCodingQuestionId,
                                    codingQuestion
                                )
                            }}
                            className="text-destructive cursor-pointer"
                            size={18}
                        />
                        <DeleteConfirmationModal
                            isOpen={isDeleteModalOpen}
                            onClose={() => setDeleteModalOpen(false)}
                            onConfirm={() => {
                                handleConfirm(
                                    handleDelete,
                                    setDeleteModalOpen,
                                    deleteCodingQuestionId,
                                    orgId,
                                    filteredCodingQuestions,
                                    setCodingQuestions,
                                    selectedOptions,
                                    difficulty,
                                    offset,
                                    position
                                )
                            }}
                            modalText={DELETE_CODING_QUESTION_CONFIRMATION}
                            buttonText="Delete Coding Question"
                            input={false}
                        />
                    </div>
                </>
            )
        },
    },
]
