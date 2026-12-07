import type { Metadata } from 'next'
import { Karla } from 'next/font/google'
// import Navbar from "@/app/_components/Navbar";

import { cn } from '@/lib/utils'
import { Toaster } from '@/components/ui/toaster'
import '@remirror/styles/all.css'
import '@/app/globals.css'
import AnalyticsScripts from '@/app/_components/AnalyticsScripts'
import SessionModalWrapper from '@/components/SessionModalWrapper'
import RootSocketConnection from '@/app/_components/RootSocketConnection'
import NotAuthorizedUserWrapper from '@/components/NotAuthorizedUserWrapper'

const karla = Karla({ subsets: ['latin'] })

export const metadata: Metadata = {
    title: 'Zuvy LMS',
    description: 'A gateway to affordable tech learning ',
    icons: {
        icon: ['/zuvyfaviconLight.ico'],
        apple: ['/apple-touch-icon.png?v=4'],
        shortcut: ['/apple-touch-icon.png'],
    },
    manifest: '/site.webmanifest',
}

export default function RootLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <html lang="en" className="light">
            <head>
                {/* Zuvy Design System fonts: Switzer (body) + Plein (headings) */}
                <link rel="preconnect" href="https://api.fontshare.com" />
                <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
                <link
                    rel="stylesheet"
                    href="https://api.fontshare.com/v2/css?f[]=switzer@100,300,400,401,500,600,700,800&f[]=plein@400,500,700,900&display=swap"
                />
            </head>
            <body
                className={cn(
                    'min-h-screen text-center font-body antialiased',
                    karla.className
                )}
            >
                {/* <Navbar /> */}
                {children}
                <Toaster />
                <AnalyticsScripts />
                <RootSocketConnection />
                <SessionModalWrapper />
                <NotAuthorizedUserWrapper />
            </body>
        </html>
    )
}
