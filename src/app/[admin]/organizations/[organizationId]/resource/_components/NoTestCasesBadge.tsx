import { AlertTriangle } from 'lucide-react'
import { NO_TEST_CASES_LABEL } from '@/utils/adminConstants'

/**
 * A small badge for a coding question that has no test cases yet (see
 * hasNoTestCasesYet). Used in the question bank and in the chapter and
 * assessment question pickers. `title` explains more on hover.
 */
export default function NoTestCasesBadge({ title }: { title?: string }) {
    return (
        <span
            title={title}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning"
        >
            <AlertTriangle size={12} aria-hidden="true" />
            {NO_TEST_CASES_LABEL}
        </span>
    )
}
