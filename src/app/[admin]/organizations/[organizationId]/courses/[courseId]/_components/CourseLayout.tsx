'use client'

import { useEffect, useState } from 'react'

import { Tabs, TabsList } from '@/components/ui/tabs'
import { getUser } from '@/store/store'
import styles from '../../_components/cources.module.css'
import TabItem from './TabItem'
import { getCourseData } from '@/store/store'
import Link from 'next/link'
import { useParams, useRouter, usePathname, useSearchParams } from 'next/navigation'
import { returnToLabel, safeReturnTo } from '@/utils/returnTo'
import { toast } from '@/components/ui/use-toast'
import {
    ChevronLeft,
    ArrowLeft,
    GraduationCap,
    Calendar,
    Info,
    BookOpen,
    Users,
    Settings,
    FileText,
    CalendarCheck,
    Upload,
    ExternalLink
} from 'lucide-react'
import {CourseLayoutSkeleton} from '@/app/[admin]/organizations/[organizationId]/courses/[courseId]/_components/adminSkeleton'
import { useOrganizationMentorSessionMetrics } from '@/app/[admin]/hooks/useOrganizationMentorSessionMetrics'

function CourseLayout() {
    const router = useRouter()
    const { organizationId, courseId } = useParams()
    const { user } = getUser()
    const userRole = user?.rolesList?.[0]?.toLowerCase() || ''
    const orgId = Number(organizationId) || user?.orgId; 
    const { courseData, Permissions } = getCourseData()
    const mentorshipEnabled = getCourseData((state) => state.mentorshipByCourseId[Number(courseId)] === true)
    const pathname = usePathname()
    const searchParams = useSearchParams()
    // Opened from another page (e.g. the org Mentorship page's "Open a course's full
    // bookings"): Back returns there. Read once, so it survives switching course tabs
    // (this layout stays mounted; the tab links drop the query).
    const [returnTo] = useState(() => safeReturnTo(searchParams.get('returnTo')))
    const role = pathname.split('/')[1]
    // Mentorship tab: Admin and Super Admin always; Ops and instructors need View
    // Mentorship enabled (the metrics response says so, and is refused without the
    // grant).
    const isOrgAdmin = userRole === 'admin' || userRole === 'super_admin'
    const isOpsRole = role?.toLowerCase() === 'ops' || userRole === 'ops'
    const isInstructorRole = role?.toLowerCase() === 'instructor' || userRole === 'instructor'
    const instructorMentorId = isInstructorRole && Number(user?.id) > 0 ? Number(user?.id) : undefined
    const resolvedCourseId = Array.isArray(courseId) ? courseId[0] : courseId
    const { metrics: mentorshipMetrics } = useOrganizationMentorSessionMetrics(
        orgId ?? undefined,
        resolvedCourseId,
        (isOpsRole || isInstructorRole) && !isOrgAdmin && mentorshipEnabled,
        undefined,
        instructorMentorId
    )
    const canViewMentorship =
        mentorshipEnabled &&
        (isOrgAdmin || ((isOpsRole || isInstructorRole) && mentorshipMetrics?.viewMentorship === true))
    const [loading, setLoading] = useState(true)

    const courseMenu = [
        {
            title: 'General Details',
            value: 'generalDetails',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/details`,
            icon: Info,
        },
        {
            title: 'Curriculum',
            value: 'curriculum',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/curriculum`,
            icon: BookOpen,
        },
        {
            title: 'Students',
            value: 'students',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/students`,
            icon: GraduationCap,
        },
        {
            title: 'Batches',
            value: 'batches',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/batches`,
            icon: Users,
        },
        {
            title: 'Mentorship',
            value: 'mentorship',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/mentorship`,
            icon: CalendarCheck,
        },
        {
            title: 'Sessions',
            value: 'sessions',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/sessions`,
            icon: Calendar,
        },
        {
            title: 'Submissions',
            value: 'submissions',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/submissions`,
            icon: FileText,
        },
        {
            title: 'Settings',
            value: 'settings',
            href: `/${role}/organizations/${orgId}/courses/${courseData?.id}/settings`,
            icon: Settings,
        },
    ]

    const handleFetch = async () => {
        if (courseId) {
            try {
                const courseID = Array.isArray(courseId)
                    ? courseId[0]
                    : courseId
                const success = await getCourseData
                    .getState()
                    .fetchCourseDetails(parseInt(courseID))
                if (!success) {
                    router.push(`/${userRole}/organizations/${orgId}/courses`)
                    toast.info({
                        title: 'Caution',
                        description:
                            'The Course has been deleted by another Admin',
                    })
                }
                setLoading(false)
            } catch (error) {
                console.error('Caught in handleFetch', error)
            }
        }
    }

    useEffect(() => {
        handleFetch()
    }, [])

if (loading) {
  return <CourseLayoutSkeleton/>
}
    return (
        <div className="pl-6 pr-3">
            {/* <Breadcrumb crumbs={crumbs} /> */}
            <Link
                href={returnTo ?? `/${role}/organizations/${orgId}/courses`}
                className="flex space-x-1 w-fit min-w-[180px] text-foreground mt-8 hover:text-primary"
            >
                <ChevronLeft size={20} />
                <p className="inline-flex text-sm font-medium md:ml-2 whitespace-nowrap">
                    {returnTo ? returnToLabel(returnTo) : 'Back to Course Studio'}
                </p>
            </Link>
            <h1 className="font-heading text-start font-bold text-3xl text-foreground my-8">
                {courseData?.name}
            </h1>

            <div className="w-full">
                <Tabs defaultValue="generalDetails" className="w-full">
                    <div
                        className="relative border-muted pr-1 flex justify-start overflow-x-auto overflow-y-hidden"
                        style={{
                            scrollbarWidth: 'none', // Firefox
                            msOverflowStyle: 'none', // IE and Edge
                            flex: '0 0 auto'
                        }}
                    >
                        <TabsList className="w-full bg-card border border-border items-center rounded-lg p-1 h-12 flex flex-nowrap justify-around overflow-x-auto">
                            {courseMenu?.map(({ title, href, icon }) => {
                                if (title === 'Mentorship' && !mentorshipEnabled) return null
                                // Check permissions based on tab title
                                const shouldRender = (() => {
                                    switch(title) {
                                        case 'General Details':
                                            return Permissions?.editCourse;
                                        case 'Curriculum':
                                            return Permissions?.viewModule;
                                        case 'Students':
                                            return Permissions?.viewStudent;
                                        case 'Batches':
                                            return Permissions?.viewBatch;
                                        case 'Submissions':
                                            return Permissions?.viewSubmission;
                                        case 'Mentorship':
                                            return canViewMentorship;
                                        case 'Settings':
                                            return Permissions?.viewSetting;
                                        default:
                                            return false;
                                    }
                                })();

                                // Only render the tab if user has permission
                                return shouldRender ? (
                                    <TabItem
                                        key={href}
                                        title={title}
                                        href={href}
                                        icon={icon}
                                    />
                                ) : null;
                            })}
                        </TabsList>
                        {/* <div
                            className="absolute top-0 right-0 h-full"
                            style={{
                                width: '20px', // Width of the gradient hint
                                background:
                                    'linear-gradient(to right, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.8) 100%)',
                                pointerEvents: 'none', // Ensure it doesn’t block clicks
                            }}
                        /> */}
                    </div>
                </Tabs>
            </div>

        </div>
    )
}

export default CourseLayout
