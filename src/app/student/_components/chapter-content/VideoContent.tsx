import React, { useState, useEffect, useRef, useCallback, forwardRef } from 'react'
import { useParams } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Play, CheckCircle2, Youtube, Video as VideoIcon, Maximize, Minimize } from 'lucide-react'
import useChapterCompletion from '@/app/student/hooks/useChapterCompletion'
import ReactPlayer, { ReactPlayerProps } from 'react-player'
import { getEmbedLink } from '@/utils/students'
import { VideoContentProps } from '@/app/student/_components/chapter-content/componentChapterType'
import { ScrollArea } from '@/components/ui/scroll-area'
import useWindowSize from '@/hooks/useHeightWidth'
import { useVideoStore } from '@/store/store'
// import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
// import { CAREER_TOUR_BOOTCAMP_IDS } from '@/lib/utils'

import { VideoSkeleton } from "@/app/student/_components/Skeletons";
import { CAREER_TOUR_BOOTCAMP_IDS } from '@/lib/utils'

const DURATION_OVERRIDE_BOOTCAMP_IDS = ['136', '135', '134', '133', '132', '131', '130', '129'];
// Position at/after which the video counts as fully watched (100%), used to
// clear the saved resume position. Slightly under 1 to absorb rounding in
// the players' reported currentTime/duration.
const VIDEO_END_FRACTION = 0.999;

function getYoutubeId(url: string) {
    const match = url.match(/(?:v=|youtu\.be\/)([^&?/]+)/)
    return match ? match[1] : url // fallback to full URL if no match
}
const VideoContent: React.FC<VideoContentProps> = ({
    chapterDetails,
    onChapterComplete,
    refetch,
}) => {
    const { courseId, moduleId } = useParams()
    const playerRef = useRef<ReactPlayer>(null)
    const { progress, setProgress, clearProgress } = useVideoStore()
    const [playing, setPlaying] = useState(false)
    const [loading, setLoading] = useState(true);
    const { width } = useWindowSize()
    const isMobile = width < 768
    const [isCompleted, setIsCompleted] = useState(
        chapterDetails.status === 'Completed'
    )
    const [showFeedbackReminder, setShowFeedbackReminder] = useState(false)
    const hasShownFeedbackReminderRef = useRef<string | null>(null)
    const hasCompletedRef = useRef(false)
    const keepVideoPausedRef = useRef(false)
    const isBootcampVideoOverride = DURATION_OVERRIDE_BOOTCAMP_IDS.includes(String(courseId))
    // const [showFeedbackReminder, setShowFeedbackReminder] = useState(false)
    // const hasShownFeedbackReminderRef = useRef<string | null>(null)

    // const { isCompleting, completeChapter } = useChapterCompletion({
    //     courseId: courseId as string,
    //     moduleId: moduleId as string,
    //     chapterId: chapterDetails.id.toString(),
    //     onSuccess: () => {
    //         setIsCompleted(true)
    //         onChapterComplete()
    //     },
    // })

    useEffect(() => {
        setIsCompleted(chapterDetails.status === 'Completed')
    }, [chapterDetails.status])

    useEffect(() => {
        hasCompletedRef.current = false
        keepVideoPausedRef.current = false
        hasStartedRef.current = false
        setNeedsManualPlay(false)
    }, [chapterDetails.id])

    const videoLinks =
        chapterDetails.links && chapterDetails.links.length > 0
            ? chapterDetails.links
            : chapterDetails.file
            ? [chapterDetails.file]
            : []
    const flatLinks = videoLinks.flat()
    const isTrackableVideo =
        flatLinks.some(
            (link) =>
                link.includes('youtube.com') ||
                link.includes('youtu.be') ||
                link.includes('vimeo.com')
        ) ||
        flatLinks.some(
            (link) => link.includes('zoom.us') || link.includes('zoom')
        )

    // const youtubeId = isYouTube ? getYoutubeId(flatLinks[0]) : '';
    const savedTime = isTrackableVideo
        ? progress[chapterDetails.id.toString()] || 0
        : 0
    // ReactPlayer only calls play() on a false -> true change of `playing`, so
    // if that single attempt is dropped (YouTube iframe not accepting commands
    // yet, or the browser's autoplay policy blocking a play that didn't come
    // straight from a click, e.g. after "Continue" in the reward modal) the
    // video just sits there. This watchdog retries until playback really starts
    // and otherwise falls back to a click-to-play overlay.
    const playbackWatchdogRef = useRef<number | null>(null)
    const hasStartedRef = useRef(false)
    const [needsManualPlay, setNeedsManualPlay] = useState(false)

    const stopPlaybackWatchdog = useCallback(() => {
        if (playbackWatchdogRef.current !== null) {
            window.clearInterval(playbackWatchdogRef.current)
            playbackWatchdogRef.current = null
        }
    }, [])

    const playInternal = useCallback(() => {
        const internalPlayer = playerRef.current?.getInternalPlayer()
        if (internalPlayer?.playVideo) {
            internalPlayer.playVideo()
        } else if (internalPlayer?.play) {
            // HTML5 / Vimeo return a promise that rejects when autoplay is blocked.
            const result = internalPlayer.play()
            result?.catch?.(() => {})
        }
    }, [])

    const isActuallyPlaying = useCallback(() => {
        const internalPlayer = playerRef.current?.getInternalPlayer()
        if (typeof internalPlayer?.getPlayerState === 'function') {
            // YouTube: 1 = PLAYING, 3 = BUFFERING
            const state = internalPlayer.getPlayerState()
            return state === 1 || state === 3
        }
        return hasStartedRef.current
    }, [])

    const startPlaybackWatchdog = useCallback(() => {
        stopPlaybackWatchdog()
        let attempts = 0
        playbackWatchdogRef.current = window.setInterval(() => {
            if (keepVideoPausedRef.current || isActuallyPlaying()) {
                stopPlaybackWatchdog()
                return
            }
            attempts += 1
            if (attempts > 8) {
                // Most likely blocked by the browser's autoplay policy; a
                // play started from a real click always works.
                stopPlaybackWatchdog()
                setNeedsManualPlay(true)
                return
            }
            playInternal()
        }, 500)
    }, [isActuallyPlaying, playInternal, stopPlaybackWatchdog])

    useEffect(() => stopPlaybackWatchdog, [stopPlaybackWatchdog])

    const pausePlayer = useCallback(() => {
        stopPlaybackWatchdog()
        setPlaying(false)

        const internalPlayer = playerRef.current?.getInternalPlayer()
        if (internalPlayer?.pauseVideo) {
            internalPlayer.pauseVideo()
        } else if (internalPlayer?.pause) {
            internalPlayer.pause()
        }
    }, [stopPlaybackWatchdog])

    const resumePlayer = useCallback(() => {
        keepVideoPausedRef.current = false
        setNeedsManualPlay(false)
        setPlaying(true)
        playInternal()
        startPlaybackWatchdog()
    }, [playInternal, startPlaybackWatchdog])

    const handlePlay = useCallback(() => {
        hasStartedRef.current = true
        setNeedsManualPlay(false)
        // Playback really started: any pause/end from here on is the student's
        // (native controls on a completed video), so the watchdog must not undo it.
        stopPlaybackWatchdog()
    }, [stopPlaybackWatchdog])

    // Custom fullscreen: the embed's own fullscreen button only exists inside
    // its control bar, which stays hidden (no seeking) until completion. So we
    // fullscreen the wrapper element instead; the player keeps controls off.
    const [isFullscreen, setIsFullscreen] = useState(false)

    useEffect(() => {
        const handleFullscreenChange = () => {
            const doc = document as any
            setIsFullscreen(
                !!(document.fullscreenElement || doc.webkitFullscreenElement)
            )
        }
        document.addEventListener('fullscreenchange', handleFullscreenChange)
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange)
            document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
        }
    }, [])

    // Returns true if something was in fullscreen and an exit was requested.
    const exitFullscreenIfActive = useCallback(() => {
        const doc = document as any
        if (!(document.fullscreenElement || doc.webkitFullscreenElement)) {
            return false
        }
        const result = document.exitFullscreen
            ? document.exitFullscreen()
            : doc.webkitExitFullscreen?.()
        result?.catch?.(() => {})
        return true
    }, [])

    const toggleFullscreen = useCallback(
        (container: HTMLElement | null) => {
            if (!container) return
            if (exitFullscreenIfActive()) return
            const el = container as any
            const result = el.requestFullscreen
                ? el.requestFullscreen()
                : el.webkitRequestFullscreen?.()
            // The browser can refuse (e.g. not triggered by a user gesture).
            result?.catch?.(() => {})
        },
        [exitFullscreenIfActive]
    )

    useEffect(() => {
        const handleResumeVideo = () => {
            resumePlayer()
        }

        window.addEventListener('zuvy:resume-video', handleResumeVideo)
        return () => {
            window.removeEventListener('zuvy:resume-video', handleResumeVideo)
        }
    }, [resumePlayer])

    const handleReady = useCallback(() => {
        if (keepVideoPausedRef.current) {
            if (savedTime && playerRef.current) {
                playerRef.current.seekTo(savedTime, 'seconds')
            }
            pausePlayer()
            return
        }

        if (savedTime && playerRef.current) {
            // keepPlaying=true: otherwise ReactPlayer's YouTube seekTo issues
            // a pauseVideo() because `playing` is still false at this point,
            // which can race with the play request below.
            ;(playerRef.current as any).seekTo(savedTime, 'seconds', true)
        }

        setPlaying(true)
        playInternal()
        startPlaybackWatchdog()
    }, [pausePlayer, playInternal, savedTime, startPlaybackWatchdog])

    // Throttle saving progress every 2 seconds
    const lastSaveRef = useRef<number>(0)
    // This is hardcoded for Career Tours and may change in the future.
    const chapterKey = chapterDetails.id.toString()
    const isCareerTour = CAREER_TOUR_BOOTCAMP_IDS.includes(Number(courseId))
    const completionThreshold = isBootcampVideoOverride ? 0.99 : 0.75

    const { isCompleting, completeChapter } = useChapterCompletion({
        courseId: courseId as string,
        moduleId: moduleId as string,
        chapterId: chapterDetails.id.toString(),
        onWatchMore: isBootcampVideoOverride ? undefined : resumePlayer,
        onSuccess: () => {
            // Saved position is intentionally kept here so the student can
            // resume where they left off; it is cleared only when the video
            // is watched to the very end (see handleEnded / saveVideoPosition).
            // Keep keepVideoPausedRef as-is: the player remounts with controls
            // after completion and must stay paused behind the reward modal.
            // "Watch more" (resumePlayer) clears it and starts playback.
            setIsCompleted(true)
            onChapterComplete()
        },
    })

    const showFeedbackReminderOnce = useCallback(() => {
        if (!isCareerTour || hasShownFeedbackReminderRef.current === chapterKey) return
    }, [chapterKey, isCareerTour])

    // const showFeedbackReminderOnce = useCallback(() => {
    //     if (!isCareerTour || hasShownFeedbackReminderRef.current === chapterKey) return

    //     const storageKey = `career-tour-feedback-reminder:${courseId}:${chapterKey}`
    //     try {
    //         if (window.localStorage.getItem(storageKey)) {
    //             hasShownFeedbackReminderRef.current = chapterKey
    //             return
    //         }
    //         window.localStorage.setItem(storageKey, 'shown')
    //     } catch {
    //         // Keep the reminder one-time for this mounted video if storage is unavailable.
    //     }

    //     hasShownFeedbackReminderRef.current = chapterKey
    //     setShowFeedbackReminder(true)
    // }, [chapterKey, courseId, isCareerTour])

    // Persist the playback position for resuming. Once the video has been
    // watched to the end (100%), the saved position is removed instead.
    const saveVideoPosition = useCallback(
        (seconds: number, fraction?: number) => {
            if (fraction !== undefined && fraction >= VIDEO_END_FRACTION) {
                clearProgress(chapterKey)
            } else {
                setProgress(chapterKey, seconds)
            }
        },
        [chapterKey, setProgress, clearProgress]
    )

    // Single place that decides whether the video counts as watched. It is
    // called from progress ticks, seeks, pauses, the end of the video and a
    // polling fallback, so jumping straight past the threshold (e.g. skipping
    // from 10% to 90%) still completes the chapter.
    const tryCompleteVideo = useCallback(
        (playedFraction?: number, playedSeconds?: number) => {
            if (isCompleted || hasCompletedRef.current) return

            let fraction = playedFraction
            let seconds = playedSeconds

            // Fall back to reading the position straight from the player.
            if (fraction === undefined || Number.isNaN(fraction)) {
                const player = playerRef.current
                const duration = player?.getDuration()
                const current = player?.getCurrentTime()
                if (!duration || current === undefined || current === null) return
                seconds = current
                fraction = current / duration
            }

            // For bootcamp video overrides, the reward should wait until full video completion.
            // Otherwise, standard videos reward at 75% watched.
            if (fraction < completionThreshold) return

            hasCompletedRef.current = true
            keepVideoPausedRef.current = true
            if (seconds !== undefined) saveVideoPosition(seconds, fraction)
            // The reward modal renders outside the fullscreen wrapper, so it
            // would be invisible; leave fullscreen before it opens.
            exitFullscreenIfActive()
            pausePlayer()
            // Don't refetch chapter details here: it toggles the renderer's
            // loading state, which remounts this component and auto-resumes
            // the video behind the reward modal. onChapterComplete already
            // refreshes module tracking (which opens the modal).
            completeChapter()
        },
        [
            isCompleted,
            completionThreshold,
            saveVideoPosition,
            pausePlayer,
            completeChapter,
            exitFullscreenIfActive,
        ]
    )

    const handleProgress: ReactPlayerProps['onProgress'] = useCallback(
        (state: any) => {
            const now = Date.now()
            // Save progress every 2 seconds (also after 75% completion, so the
            // student can resume where they left off).
            if (now - lastSaveRef.current > 2000) {
                saveVideoPosition(state.playedSeconds, state.played)
                lastSaveRef.current = now
            }

            tryCompleteVideo(state.played, state.playedSeconds)
        },
        [saveVideoPosition, tryCompleteVideo]
    )

    const handleSeek = useCallback(
        (seconds: number) => {
            const duration = playerRef.current?.getDuration()
            if (duration) {
                saveVideoPosition(seconds, seconds / duration)
                tryCompleteVideo(seconds / duration, seconds)
            } else {
                tryCompleteVideo()
            }
        },
        [saveVideoPosition, tryCompleteVideo]
    )

    const handleEnded = useCallback(() => {
        // Watched to 100%: clear the saved position so the next visit starts
        // from the beginning instead of resuming at (and stalling on) the end.
        clearProgress(chapterKey)
        lastSaveRef.current = Date.now()
        // Reaching the end always satisfies the threshold, even if the
        // student skipped straight to it and no progress tick caught it.
        tryCompleteVideo(1)
    }, [chapterKey, clearProgress, tryCompleteVideo])

    const handlePlayerStateCheck = useCallback(() => {
        tryCompleteVideo()
    }, [tryCompleteVideo])

    // Polling fallback: some embeds (e.g. YouTube with controls hidden and
    // keyboard seeking) don't emit seek events, so check the real position
    // periodically until the chapter is completed.
    useEffect(() => {
        if (isCompleted || !isTrackableVideo) return
        const interval = window.setInterval(() => {
            tryCompleteVideo()
        }, 1000)
        return () => window.clearInterval(interval)
    }, [isCompleted, isTrackableVideo, tryCompleteVideo])


    useEffect(() => {
      if (chapterDetails) {
        setLoading(false)
      }
    }, [chapterDetails])
    

    if (loading) {
        return <VideoSkeleton/>;
    }


    return (
        <>
        <div className="min-h-[70vh] bg-gradient-to-br from-background via-card-light to-background py-8 px-2 sm:px-0">
            <div className="max-w-4xl mx-auto">
                <ScrollArea className={`${isMobile ? 'h-[75vh]' : 'h-[80vh]'}`}>
                    <div className="flex flex-col space-y-2 mb-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-xl text-left font-extrabold font-body">
                                    {chapterDetails.title}
                                </h1>
                                {chapterDetails.description && (
                                    <p className="text-muted-foreground text-base mt-6 text-start">
                                        {chapterDetails.description}
                                    </p>
                                )}
                            </div>
                            <Badge
                                variant="secondary"
                                className={`${
                                    isCompleted
                                        ? 'bg-green-100 text-green-600 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-400 dark:hover:bg-green-900/30'
                                        : 'bg-white text-slate-700 hover:bg-white border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:border-slate-700'

                                } text-xs font-medium px-2 py-1 mb-5`}
                            >
                                {isCompleted ? 'Watched' : 'Not Watched'}
                            </Badge>
                        </div>
                    </div>

                    {videoLinks.length > 0 ? (
                        videoLinks.map((link, idx) => {
                            const rawLink = Array.isArray(link) ? link[0] : link
                            const isYouTube =
                                rawLink.includes('youtube.com') ||
                                rawLink.includes('youtu.be')
                            const isVimeo = rawLink.includes('vimeo.com')
                            const isDrive = rawLink.includes('drive.google.com')
                            const isZoom = rawLink.includes('zoom.us')
                            const embedLink = getEmbedLink(rawLink)
                            const isReactPlayerVideo =
                                isYouTube || isVimeo || isZoom
                            return (
                                <div
                                    key={`${idx}-${rawLink}`}
                                    className="mb-8 bg-card-elevated rounded-lg shadow-16dp overflow-hidden border border-border"
                                >
                                    <div className="aspect-video bg-black flex items-center justify-center relative group">
                                        {isReactPlayerVideo ? (
                                            <ReactPlayer
                                                // YouTube/Vimeo read `controls` only when the
                                                // embed is created, so remount the player once
                                                // the chapter is completed to show the controls.
                                                key={isCompleted ? 'completed' : 'in-progress'}
                                                ref={playerRef}
                                                url={embedLink}
                                                playing={playing}
                                                controls={isCompleted}
                                                width="100%"
                                                height="100%"
                                                onReady={handleReady}
                                                onPlay={handlePlay}
                                                onProgress={handleProgress}
                                                onSeek={handleSeek}
                                                onPause={handlePlayerStateCheck}
                                                onBufferEnd={handlePlayerStateCheck}
                                                onEnded={handleEnded}


                                                // onEnded={() => completeChapter()}
                                            />
                                        ) : isDrive ? (
                                            <iframe
                                                src={embedLink}
                                                title="Google Drive Video"
                                                allow="autoplay"
                                                allowFullScreen
                                                className="w-full h-full border-none"
                                            />
                                        ) : isZoom ? 
                                        <ReactPlayer
                                                key={isCompleted ? 'completed' : 'in-progress'}
                                                ref={playerRef}
                                                url={embedLink}
                                                playing={playing}
                                                controls={isCompleted}
                                                width="100%"
                                                height="100%"
                                                // onReady={handleReady}
                                                onProgress={handleProgress}
                                                onSeek={handleSeek}
                                                onPause={handlePlayerStateCheck}
                                                onBufferEnd={handlePlayerStateCheck}
                                                onEnded={handleEnded}
                                              

                                                // onEnded={() => completeChapter()}
                                            />
                                         : (
                                            <div className="flex flex-col items-center justify-center w-full h-full text-white">
                                                <VideoIcon className="w-16 h-16 mb-2 opacity-60" />
                                                <p>Unsupported video format</p>
                                            </div>
                                        )}
                                        <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 px-3 py-1 rounded-full">
                                            {isYouTube ? (
                                                <Youtube className="w-4 h-4 text-red-500" />
                                            ) : (
                                                <VideoIcon className="w-4 h-4 text-primary" />
                                            )}
                                            <span className="text-xs text-white font-medium">
                                                {isYouTube
                                                    ? 'YouTube'
                                                    : isVimeo
                                                    ? 'Vimeo'
                                                    : isDrive
                                                    ? 'Google Drive'
                                                    : 'Video'}
                                            </span>
                                        </div>
                                        {/* Autoplay was blocked: a play started from this click always works. */}
                                        {isReactPlayerVideo && needsManualPlay && (
                                            <button
                                                type="button"
                                                onClick={resumePlayer}
                                                aria-label="Play video"
                                                className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 text-white focus:outline-none"
                                            >
                                                <span className="flex items-center justify-center rounded-full bg-black/70 p-5 transition hover:bg-black/90">
                                                    <Play className="w-10 h-10" />
                                                </span>
                                            </button>
                                        )}
                                        {/* Before completion the native controls (incl. fullscreen)
                                            are hidden to block seeking, so offer our own button. */}
                                        {isReactPlayerVideo && !isCompleted && (
                                            <button
                                                type="button"
                                                onClick={(e) =>
                                                    toggleFullscreen(
                                                        e.currentTarget.parentElement
                                                    )
                                                }
                                                aria-label={
                                                    isFullscreen
                                                        ? 'Exit fullscreen'
                                                        : 'Enter fullscreen'
                                                }
                                                title={
                                                    isFullscreen
                                                        ? 'Exit fullscreen'
                                                        : 'Fullscreen'
                                                }
                                                className="absolute bottom-4 right-4 z-10 flex items-center justify-center rounded-full bg-black/60 p-2 text-white transition hover:bg-black/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                            >
                                                {isFullscreen ? (
                                                    <Minimize className="w-5 h-5" />
                                                ) : (
                                                    <Maximize className="w-5 h-5" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )
                        })
                    ) : (
                        <div className="bg-black rounded-2xl aspect-video flex items-center justify-center shadow-8dp border border-border">
                            <div className="text-center text-white">
                                <Play className="w-16 h-16 mx-auto mb-4 opacity-60" />
                                <p className="text-lg font-semibold">
                                    No Video Content
                                </p>
                                <p className="text-sm opacity-75">
                                    Video will appear here when available
                                </p>
                            </div>
                        </div>
                    )}
                    {/* Video Player Section */}

                    {/* Mark as Watched Button */}
                    {!isCompleted &&
                        videoLinks.length > 0 &&
                        !isTrackableVideo && (
                            <div className="flex justify-end mt-6">
                                <Button
                                    onClick={completeChapter}
                                    size="lg"
                                    disabled={isCompleting}
                                    className="bg-primary hover:bg-primary-dark text-primary-foreground shadow-hover px-8 py-2 rounded-lg"
                                >
                                    <CheckCircle2 className="w-5 h-5 mr-2" />
                                    {isCompleting
                                        ? 'Marking as Watched...'
                                        : 'Mark as Watched'}
                                </Button>
                            </div>
                        )}
                </ScrollArea>
            </div>
        </div>
        {/* <Dialog open={showFeedbackReminder} onOpenChange={setShowFeedbackReminder}>
            <DialogContent className="max-w-lg overflow-hidden border-border bg-card p-0 shadow-2xl">
                <div className="p-6 sm:p-7">
                    <DialogHeader className="space-y-3 text-left">
                        <DialogTitle className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                            Please fill out the feedback form
                        </DialogTitle>
                        <DialogDescription className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                            Before moving to the next module, click the{' '}
                            <span className="font-semibold text-primary">Feedback Form</span>{' '}
                            chapter in the left sidebar and submit your feedback.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-6">
                        <Button
                            onClick={() => setShowFeedbackReminder(false)}
                            className="w-full bg-primary font-semibold text-primary-foreground shadow-hover hover:bg-primary-dark sm:w-auto"
                        >
                            Got it
                        </Button>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog> */}
        </>
    )
}

export default VideoContent
