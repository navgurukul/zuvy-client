export const LANGUAGES = ['Hindi', 'English', 'Kannada']
export const ENROLLMENT_CAP = [50, 100, 200]

export const COURSE_FILTER = ['all', 'active', 'completed']

export const STUDENT_ONBOARDING_TYPES = [
    {
        id: '1',
        label: 'Bulk Upload',
    },
    {
        id: '2',
        label: 'One at a time',
    },
]
export const ROWS_PER_PAGE = ['6', '10', '20', '50']

export const CLASS_CARD_POSITION = '6'
export const POSITION = '10'
export const OFFSET = 0

export const DELETE_MODULE_CONFIRMATION =
    'This action cannot be undone. This will permanently delete the module from this bootcamp'

export const DELETE_CHAPTER_CONFIRMATION =
    'This action cannot be undone. This will permanently delete the chapter from this module'

export const DELETE_QUIZ_QUESTION_CONFIRMATION =
    'This action cannot be undone. This will permanently delete the Quiz question'
export const DELETE_CODING_QUESTION_CONFIRMATION =
    'This action cannot be undone. This will permanently delete the coding question'
export const DELETE_OPEN_ENDED_QUESTION_CONFIRMATION =
    'This action cannot be undone. This will permanently delete the Open-Ended Question'

export const DELETE_AI_QUESTION_CONFIRMATION =
    'Please confirm the deletion of the question'

/**
 * Shown on a coding result (student and admin views) instead of the input and
 * expected output of a test case that students may not see.
 */
export const RESULT_TEST_HIDDEN_MESSAGE =
    'Hidden test case. Its input and expected output are not shown.'

/**
 * Shown on an older coding result whose test case was deleted later. Newer
 * results keep the values they were judged with, so they never show this.
 */
export const RESULT_TEST_DELETED_MESSAGE =
    'Not available: this test case was deleted after the submission.'
