'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { CalendarClock, CheckCircle2, Clock3, FileQuestion, Loader2, Target, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useGetStudentAssessmentCardEval } from '@/hooks/adaptiveAssessmentEval/useGetStudentAssessmentCardEval'
import { useGetStudentModuleGradeEval } from '@/hooks/adaptiveAssessmentEval/useGetStudentModuleGradeEval'
import { ProctoringSettings, StudentAssessmentCard, StudentCardState } from '@/hooks/adaptiveAssessmentEval/types'
import { CARD, Notice, errorText, fmtDuration, fmtIST } from '@/components/adaptiveAssessment/evalUi'
import useChapterCompletion from '@/app/student/hooks/useChapterCompletion'
import { AdaptiveAssessementStudentViewProps } from '../componentStudentType'

const STATE_LABEL: Record<StudentCardState, string> = {
  scheduled: 'Scheduled',
  open: 'Open',
  in_progress: 'In progress',
  completed: 'Completed',
  ended: 'Closed',
}

const STATE_STYLE: Record<StudentCardState, string> = {
  scheduled: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-300',
  open: 'border-green-200 bg-green-50 text-green-700 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-300',
  in_progress: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300',
  completed: 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
  ended: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400',
}

/** "Switching tabs and copy-paste are tracked. After a maximum of 3 violations …" — only what is tracked. */
export function proctoringText(p: ProctoringSettings): string | null {
  const what =
    p.tabChange && p.copyPaste ? 'Switching tabs and copy-paste are' : p.tabChange ? 'Switching tabs is' : p.copyPaste ? 'Copy-paste is' : null
  if (!what) return null
  return `${what} tracked.${p.maxViolations ? ` After a maximum of ${p.maxViolations} violation${p.maxViolations === 1 ? '' : 's'}, your assessment is submitted automatically.` : ''}`
}

/** "A, B and C" */
const listText = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)

const secondsUntil = (iso: string | null, now: number) => (iso ? (Date.parse(iso) - now) / 1000 : null)

const AdaptiveAssessementStudentView = ({ chapterDetails, details, onChapterComplete }: AdaptiveAssessementStudentViewProps) => {
  const { orgId } = useParams()
  const courseId = details?.courseId ?? null
  const moduleId = details?.moduleId ?? chapterDetails.moduleId ?? null
  const chapterId = details?.chapterId ?? chapterDetails.id ?? null

  const cardQ = useGetStudentAssessmentCardEval(moduleId)
  const gradeQ = useGetStudentModuleGradeEval(moduleId)
  const card: StudentAssessmentCard | null = cardQ.data && 'state' in cardQ.data ? cardQ.data : null

  // Refs keep the effects below from re-subscribing on every render.
  const refetchRef = useRef(() => {})
  refetchRef.current = () => {
    cardQ.refetch()
    gradeQ.refetch()
  }

  // Coming back from the attempt tab: the card has probably changed.
  useEffect(() => {
    const onVisible = () => !document.hidden && refetchRef.current()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  // "Closes in …" and "… left" move with the clock.
  const [now, setNow] = useState(() => Date.now())
  const [fetchedAt, setFetchedAt] = useState(() => Date.now())
  useEffect(() => setFetchedAt(Date.now()), [cardQ.data])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  // Fetch again when the card's state is due to change: it opens, closes, or the attempt's time runs out.
  useEffect(() => {
    if (!card) return
    const due =
      card.state === 'scheduled'
        ? secondsUntil(card.opensAt, Date.now())
        : card.state === 'open'
          ? secondsUntil(card.endsAt, Date.now())
          : card.state === 'in_progress' && card.attempt
            ? card.attempt.secondsLeft + 30 // the server allows 30 seconds for a late submit
            : null
    if (due === null || due < 0) return
    const ms = due * 1000 + 1500
    if (ms > 2 ** 31 - 1) return // setTimeout's limit (24.8 days); the next visit fetches it anyway
    const t = setTimeout(() => refetchRef.current(), ms)
    return () => clearTimeout(t)
  }, [card])

  // Mark the chapter done once the attempt is submitted. Here, not in the attempt tab, so the reward shows in this tab.
  const { completeChapter } = useChapterCompletion({
    courseId: String(courseId),
    moduleId: String(moduleId),
    chapterId: String(chapterId),
    onSuccess: onChapterComplete,
  })
  const marked = useRef(chapterDetails.status === 'Completed')
  useEffect(() => {
    if (card?.state !== 'completed' || marked.current || !courseId || !moduleId || !chapterId) return
    marked.current = true
    completeChapter()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.state, courseId, moduleId, chapterId])

  const openAttempt = (view?: 'result') => {
    if (!card) return
    const query = new URLSearchParams({ moduleId: String(moduleId), chapterId: String(chapterId), ...(view ? { view } : {}) })
    const url = `/student/course/${courseId}/org/${orgId}/aiAssessmentEval/${card.assessmentId}?${query}`
    // A blocked pop-up still gets the student there, in this tab.
    const tab = window.open(url, '_blank')
    if (tab) tab.focus()
    else window.location.href = url
  }

  const shell = (children: React.ReactNode) => (
    <section className="h-full w-full overflow-y-auto p-4 text-left md:p-6">
      <div className="mx-auto max-w-[760px] space-y-4">{children}</div>
    </section>
  )

  if (!moduleId || !courseId) {
    return shell(<Notice tone="error">This chapter is missing its course or module, so the assessment can&apos;t be loaded. Reload the page.</Notice>)
  }

  if (cardQ.isLoading && !cardQ.data) {
    return shell(
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> Loading your assessment…
      </div>
    )
  }

  if (cardQ.error) {
    return shell(
      cardQ.error.code === 'NOT_ENROLLED' ? (
        <Notice tone="error">You aren&apos;t enrolled in this course, so this assessment isn&apos;t available to you.</Notice>
      ) : (
        <Notice
          tone="error"
          title="We couldn't load your assessment"
          action={
            <Button size="sm" variant="outline" onClick={() => cardQ.refetch()}>
              Try again
            </Button>
          }
        >
          {errorText(cardQ.error)}
        </Notice>
      )
    )
  }

  const grade = gradeQ.data
  const gradeBlock = grade && (
    <div className={CARD}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold">Your grade in this module</span>
        <span className="text-2xl font-bold tabular-nums">{grade.grade === null ? '—' : `${Math.round(grade.grade)}%`}</span>
      </div>
      <p className="m-0 mt-1 text-[13px] text-muted-foreground">
        {grade.grade === null ? 'Nothing in this module has been graded yet.' : grade.sources.length ? `From ${listText(grade.sources)}.` : null}
      </p>
      {grade.assessmentRemoved && (
        <p className="m-0 mt-2 text-[13px] text-muted-foreground">
          An assessment you took in this module was removed by your instructor. Your grade hasn&apos;t changed.
        </p>
      )}
    </div>
  )

  if (!card) {
    return shell(
      <>
        <div className={`${CARD} text-center`}>
          <FileQuestion className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <h3 className="m-0 text-base font-semibold">{chapterDetails.title}</h3>
          <p className="m-0 mt-1 text-sm text-muted-foreground">There&apos;s no assessment here yet. Your instructor will let you know when it opens.</p>
        </div>
        {gradeBlock}
      </>
    )
  }

  const { state, result, attempt } = card
  const closesIn = secondsUntil(card.endsAt, now)
  const leftNow = attempt ? attempt.secondsLeft - (now - fetchedAt) / 1000 : null
  const proctoring = proctoringText(card.proctoring)
  const tiles: [React.ElementType, string, string][] = [
    [FileQuestion, 'Questions', `${card.questions} MCQs`],
    [Clock3, 'Time limit', fmtDuration(card.timeLimitMinutes * 60)],
    [Target, 'To pass', `${card.passingPercentage}%`],
  ]

  let headline: string
  let body: React.ReactNode
  if (state === 'scheduled') {
    headline = 'Assessment Scheduled'
    body = (
      <>
        Opens {fmtIST(card.opensAt)}. {card.endsAt ? `Ends ${fmtIST(card.endsAt)}.` : 'No end date.'}
      </>
    )
  } else if (state === 'open') {
    headline = 'Assessment Open'
    body = card.endsAt ? (
      <>
        Ends {fmtIST(card.endsAt)}
        {closesIn !== null && closesIn > 0 && <> · Closes in {fmtDuration(closesIn)}</>}
      </>
    ) : (
      'No end date. It stays open until your instructor closes it.'
    )
  } else if (state === 'in_progress') {
    headline = 'Assessment in progress'
    body =
      leftNow !== null && leftNow > 0
        ? `You started on ${fmtIST(attempt!.startedAt)}. You have about ${fmtDuration(leftNow)} left, and the timer keeps running while you're away.`
        : 'Your time is up. Open the assessment to see your result.'
  } else if (state === 'completed' && result) {
    headline = 'Assessment submitted'
    body = (
      <>
        You submitted on {fmtIST(result.submittedAt)}
        {result.submissionType === 'timer' && ', when your time ran out'}
        {result.submissionType === 'violations' && ', automatically after too many proctoring violations'}.
      </>
    )
  } else {
    headline = 'Assessment closed'
    body = `It closed on ${fmtIST(card.endsAt)} and you didn't attempt it. Talk to your mentor if you think this is wrong.`
  }

  return shell(
    <>
      <div className={CARD}>
        <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
          <h2 className="m-0 text-lg font-bold">{card.title}</h2>
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>
        </div>
        <div className="mb-4 flex items-start gap-2 text-sm text-muted-foreground">
          <CalendarClock size={15} className="mt-0.5 shrink-0" />
          <span>
            <b className="text-foreground">{headline}.</b> {body}
          </span>
        </div>

        {state !== 'ended' && (
          <div className="mb-4 grid grid-cols-3 gap-3">
            {tiles.map(([Icon, label, value]) => (
              <div key={label} className="rounded-lg border border-border px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon size={13} /> {label}
                </div>
                <div className="text-sm font-semibold">{value}</div>
              </div>
            ))}
          </div>
        )}

        {state === 'completed' && result && (
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border px-4 py-3">
            <span className="text-xl font-bold tabular-nums">
              {result.score} / {result.totalQuestions} · {result.percentage}%
            </span>
            <span className={`flex items-center gap-1.5 text-sm font-medium ${result.passed ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {result.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
              {result.passed ? 'Passed' : 'Below the pass mark'} · pass mark {result.passingPercentage}%
            </span>
          </div>
        )}

        {(state === 'scheduled' || state === 'open' || state === 'in_progress') && proctoring && (
          <Notice tone="warn" className="mb-4">
            {proctoring}
            {attempt && attempt.violationCount > 0 && card.proctoring.maxViolations
              ? ` You have ${attempt.violationCount} of ${card.proctoring.maxViolations} so far.`
              : ''}
          </Notice>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {state === 'scheduled' && (
            <>
              <span className="text-xs text-muted-foreground">You can start once it opens.</span>
              <Button disabled>Start Assessment</Button>
            </>
          )}
          {state === 'open' && <Button onClick={() => openAttempt()}>Start Assessment</Button>}
          {state === 'in_progress' && <Button onClick={() => openAttempt()}>{leftNow !== null && leftNow > 0 ? 'Resume Assessment' : 'See your result'}</Button>}
          {state === 'completed' && (
            <Button variant="outline" onClick={() => openAttempt('result')}>
              View answers
            </Button>
          )}
        </div>
      </div>
      {gradeBlock}
    </>
  )
}

export default AdaptiveAssessementStudentView
