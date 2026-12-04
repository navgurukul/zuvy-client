'use client'

import Link from 'next/link'
import {
    Layers,
    Settings,
    Database,
    Bell,
    Users,
    Video,
} from 'lucide-react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState, useEffect } from 'react'
import { getUser, useLazyLoadedStudentData } from '@/store/store'
import { Button } from '@/components/ui/button'
import { Logout } from '@/utils/logout'
import { useThemeStore } from '@/store/store'
import { Moon, Sun } from 'lucide-react'
import ProfileDropDown from '@/components/ProfileDropDown'
import QuestionBankDropdown from '@/app/_components/QuestionBankDropdown'
import { getPermissions } from '@/lib/GetPermissions'
import OrganizationDropdown from './organizationDropdown'
import { Badge } from '@/components/ui/badge'
import { formattedRole } from '@/lib/utils'
import { useBootcamps } from '@/app/[admin]/hooks/useBootcamps'


//Test
const Navbar = () => {
    const { studentData } = useLazyLoadedStudentData()
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const { user } = getUser()
    const normalizedRoles = Array.isArray(user?.rolesList)
        ? user.rolesList.map((roleItem: string) => String(roleItem).toLowerCase())
        : []
    const userRole = normalizedRoles[0] || ''
    const isInstructorUser = normalizedRoles.includes('instructor')
    const isSuperAdmin = userRole === 'super_admin';
    const role = pathname.split('/')[1]
    const isStudentRoute = role === 'student'
    const isMentorsDashboardRoute = pathname.includes('/mentorsDashboard')
    const pathSegments = pathname.split('/')
    const orgIdFromPath =
        pathSegments[2] === 'organizations' && pathSegments[3] && pathSegments[3] !== 'undefined' && pathSegments[3] !== 'null'
            ? pathSegments[3]
            : undefined
    const orgIdFromQuery = searchParams.get('orgId') || undefined
    const orgIdFromUser =
        user?.orgId && String(user.orgId) !== 'undefined' && String(user.orgId) !== 'null'
            ? String(user.orgId)
            : undefined
    const orgId = orgIdFromPath || orgIdFromQuery || orgIdFromUser || ''
    const { courses: orgCourses } = useBootcamps({ limit: 1000, searchTerm: '', offset: 0, auto: Boolean(orgId) })
    const hasMentorshipCourse = orgCourses.some((course) => course.mentorshipEnabled)
    const profileHref = orgId
        ? `/${role}/organizations/${orgId}/profile`
        : `/${role}`
    const inOrg = pathname.split('/').length > 3
    const [permissions, setPermissions] = useState<Record<string, boolean>>({})
    const { isDark, toggleTheme } = useThemeStore()
    const [showLogoutDialog, setShowLogoutDialog] = useState(false)
    const [loading, setLoading] = useState(true);

    const handleLogoutClick = () => {
        setShowLogoutDialog(true)
    }

    const handleLogout = async () => {
        setShowLogoutDialog(false)
        await Logout()
    }

    // const superAdminRoutes: any[] = [
    //     {
    //         name: 'Organizations',
    //         href: `/${role}/organizations`,
    //         icon: Layers,
    //         active: (pathname: string) =>
    //             pathname === `/${role}/organizations` || pathname.startsWith(`/${role}/organizations/`),
    //     },
    // ]

    const adminRoutes = [
        {
            name: 'Course Studio',
            href: `/${role}/organizations/${orgId}/courses`,
            icon: Layers,
            active: (pathname: string) =>
                pathname === `/${role}/organizations/${orgId}/courses` || pathname.startsWith(`/${role}/organizations/${orgId}/courses/`),
        },
        {
            name: 'Question Bank',
            href: `/${role}/content-bank`,
            icon: Database,
            active: `/${role}/content-bank`,
        },
        {
            name: 'Roles and Permissions',
            href: `/${role}/organizations/${orgId}/settings`,
            icon: Settings,
            active: `/${role}/organizations/${orgId}/settings`,
        },
        ...(hasMentorshipCourse && (userRole === 'admin' || isSuperAdmin) ? [{
            name: 'Mentorship',
            href: `/${role}/organizations/${orgId}/mentorship`,
            icon: Video,
            active: (pathname: string) => pathname === `/${role}/organizations/${orgId}/mentorship` || pathname.startsWith(`/${role}/organizations/${orgId}/mentorship/`),
        }] : []),
        ...(isInstructorUser
            ? [
                {
                    name: 'Mentors',
                    href: `/${role}/mentorsDashboard/dashboard`,
                    icon: Users,
                    active: (pathname: string) =>
                        pathname === `/${role}/mentorsDashboard/dashboard` ||
                        pathname.startsWith(`/${role}/mentorsDashboard/`),
                },
            ]
            : []),
        ...(isSuperAdmin
            ? [
                {
                    name: 'All Organizations',
                    href: `/${role}/organizations`,
                    icon: Layers,
                    active: (pathname: string) =>
                        pathname === `/${role}/organizations`,
                },
            ]
            : []),
    ]

    const routes = inOrg && !isStudentRoute ? adminRoutes : [];
    const mentorsTabs = [
        {
            label: 'Dashboard',
            path: 'dashboard',
        },
        {
            label: 'Availability',
            path: 'availability',
        },
        {
            label: 'Sessions',
            path: 'sessions',
        },
        {
            label: 'Performance',
            path: 'performance',
        },
    ]

    useEffect(() => {
        let isMounted = true;
        let retryTimeout: ReturnType<typeof setTimeout> | null = null
        let retryCount = 0
        const maxRetries = 10

        const loadPermissions = async () => {
            try {
                const perms = await getPermissions();
                if (!isMounted) return

                const nextPermissions = perms || {}
                const hasPermissions = Object.keys(nextPermissions).length > 0

                if (hasPermissions || retryCount >= maxRetries) {
                    setPermissions(nextPermissions)
                    setLoading(false)
                    return
                }

                retryCount += 1
                retryTimeout = setTimeout(loadPermissions, 120)
            } catch (error) {
                console.error('Error loading permissions:', error);
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        loadPermissions();

        return () => {
            isMounted = false;
            if (retryTimeout) {
                clearTimeout(retryTimeout)
            }
        };
    }, []);

    return (
        <nav className="bg-background fixed top-0 left-0 right-0 z-40 border-b shadow-sm">
            <div className="flex h-16 items-center justify-between gap-2 px-4 sm:px-6">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                    {/* Logo and Brand */}
                    <Link href={isSuperAdmin || !orgId ? `/${role}/organizations` : `/${role}/organizations/${orgId}/courses`} className="flex shrink-0 items-center space-x-3">
                        <Image
                            src={isDark ? '/zuvy-logo-horizontal-dark.png' : '/zuvy-logo-horizontal.png'}
                            height={100}
                            width={100}
                            alt="Zuvy logo"
                        />
                    </Link>

                    <OrganizationDropdown orgId={orgId} />

                    {/* Navigation Items */}
                    {/* Below lg the links show their icon only, and the row scrolls if it still doesn't fit */}
                    <nav className="flex min-w-0 items-center space-x-1 overflow-x-auto">
                        {routes.map((item) => {
                            const Icon = item.icon

                            const isActive =
                                typeof item.active === 'function'
                                    ? item.active(pathname)
                                    : item.active === pathname

                            // Check permissions for Question Bank and Roles and Permissions
                            if (item.name === 'Question Bank' && !loading && !permissions.viewQuestion) {
                                return null;
                            }
                            if (item.name === 'Roles and Permissions') {
                                if (
                                    !loading &&
                                    !permissions.viewRolesAndPermission &&
                                    !permissions.viewRolesAndPermissions
                                ) {
                                    return null;
                                }
                            }

                            return (
                                <>
                                    {item.name !== 'Question Bank' && (
                                        <Link
                                            key={item.name}
                                            href={
                                                item.name === 'Mentors' && orgId
                                                    ? `${item.href}?orgId=${orgId}`
                                                    : item.href
                                            }
                                            title={item.name}
                                            className={cn(
                                                'flex shrink-0 items-center space-x-2 whitespace-nowrap px-3 lg:px-4 py-2 rounded-lg text-[0.95rem] font-medium transition-all duration-200',
                                                isActive
                                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted-foreground/10'
                                            )}
                                        >
                                            <Icon className="h-4 w-4" />
                                            <span className="hidden lg:inline">{item.name}</span>
                                        </Link>
                                    )}
                                    {item.name === 'Question Bank' && !loading && permissions.viewQuestion && (
                                        <QuestionBankDropdown />
                                    )}
                                </>
                            )
                        })}
                    </nav>
                </div>

                {/* Right - Theme Switch and Avatar with Dropdown */}
                <div className="flex shrink-0 items-center gap-2 sm:gap-3 text-left">

                    {/* Role Badge */}
                    {/* {studentData?.rolesList?.[0] && (
                        <div className="hidden sm:flex items-center px-4 py-1 bg-violet-50 text-violet-700 border-violet-200 rounded-full text-sm font-medium border border-primary/20">
                            <span className="capitalize">{studentData.rolesList[0]}</span>
                        </div>
                    )} */}
                    <Badge
                        // variant="yellow"
                        className="hidden sm:inline-flex py-1 px-4 text-sm font-medium bg-violet-50 dark:bg-violet-500/20 text-violet-700 dark:text-violet-600 border border-violet-200 dark:border-violet-400 hover:bg-violet-100"
                    >
                        {formattedRole(role)}
                    </Badge>

                    {/* Setting Tab - Only for Admin who is POC too */}
                    {inOrg && (userRole === 'admin' && user?.isPoc) && (
                        <Link
                            href={`/${role}/organizations/${orgId}/setting`}
                            className={cn(
                                'flex items-center space-x-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200',
                                pathname === `/${role}/organizations/${orgId}/setting`
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted-foreground/10'
                            )}
                        >
                            <Settings className="h-4 w-4" />
                            <span className="hidden md:inline">Setting</span>
                        </Link>
                    )}

                    {/* Audit Log Header */}
                    {inOrg && (
                        <Link
                            href={`/${role}/organizations/${orgId}/auditLog`}
                            className={cn(
                                'flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200',
                                pathname === `/${role}/organizations/${orgId}/auditLog`
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground hover:bg-muted-foreground/10'
                            )}
                        >
                            <Bell className="h-4 w-4" />
                            <span className="hidden md:inline">Audit Log</span>
                        </Link>
                    )}

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={toggleTheme}
                        className="w-8 h-8 sm:w-9 sm:h-9 p-0 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                        {isDark ? (
                            <Sun className="h-4 w-4" />
                        ) : (
                            <Moon className="h-4 w-4" />
                        )}
                    </Button>

                    {/* Profile Avatar with Dropdown */}
                    <ProfileDropDown
                        studentData={studentData}
                        profileHref={profileHref}
                        showViewProfile={isInstructorUser}
                        handleLogoutClick={handleLogoutClick}
                        showLogoutDialog={showLogoutDialog}
                        setShowLogoutDialog={setShowLogoutDialog}
                        handleLogout={handleLogout}
                    />
                </div>
            </div>

            {isInstructorUser && isMentorsDashboardRoute && (
                <div className="h-12 px-4 sm:px-6 border-t bg-background flex items-center gap-2 overflow-x-auto">
                    {mentorsTabs.map((tab) => {
                        const basePath = `/${role}/mentorsDashboard/${tab.path}`
                        const href = orgId ? `${basePath}?orgId=${orgId}` : basePath
                        const isTabActive = pathname === basePath

                        return (
                            <Link
                                key={tab.path}
                                href={href}
                                className={cn(
                                    'shrink-0 whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 transition-all duration-200 flex items-center gap-2',
                                    isTabActive
                                        ? 'border-green-600 text-foreground'
                                        : 'border-transparent text-muted-foreground hover:text-foreground'
                                )}
                            >
                                {tab.label}
                            </Link>
                        )
                    })}
                </div>
            )}
        </nav>
    )
}

export default Navbar











