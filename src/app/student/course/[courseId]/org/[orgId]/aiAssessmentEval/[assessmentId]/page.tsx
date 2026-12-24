'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Check, CheckCircle2, Clock3, Loader2, ShieldAlert, X, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from '@/components/ui/use-toast'
import { useStartAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useStartAdaptiveAssessmentEval'
import { useSaveAdaptiveAnswerEval } from '@/hooks/adaptiveAssessmentEval/useSaveAdaptiveAnswerEval'
import { useReportViolationEval } from '@/hooks/adaptiveAssessmentEval/useReportViolationEval'
import { useSubmitAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useSubmitAdaptiveAssessmentEval'
import { useGetAdaptiveAssessmentResultEval } from '@/hooks/adaptiveAssessmentEval/useGetAdaptiveAssessmentResultEval'
import { EvalApiError, QuestionOptions, StartAttemptResponse, ViolationType } from '@/hooks/adaptiveAssessmentEval/types'
import { CARD, LoadError, Notice, errorText, fmtClock, fmtIST } from '@/components/adaptiveAssessment/evalUi'
import { proctoringText } from '@/app/student/_components/chapter-content/AdaptiveAssessmentStudentView'
import { ExplainButton } from '@/app/student/_components/chapter-content/ExplainQuestion'

type Phase = 'loading' | 'attempt' | 'finishing' | 'result' | 'blocked'
type Answers = Record<number, number | null>

const optionList = (o: QuestionOptions) => Object.entries(o).sort(([a], [b]) => Number(a) - Number(b))
const LETTER = ['A', 'B', 'C', 'D', 'E', 'F']
/** The server sends details.opensAt as "2026-12-06 05:00:00+00"; make it ISO before formatting. */
const fmtLooseIST = (value: unknown) => {
  const iso = String(value ?? '').replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00')
  return Number.isNaN(Date.parse(iso)) ? null : fmtIST(iso)
}

function blockedCopy(e: EvalApiError): { title: string; text: string; retry: boolean } {
  switch (e.code) {
    case 'ASSESSMENT_NOT_OPEN': {
      const opens = fmtLooseIST(e.details?.opensAt)
      return {
        title: "This assessment isn't open",
        text: opens ? `It opens on ${opens}.` : 'It may not have opened yet, or a newer assessment has replaced it. Go back to the course to see the current one.',
        retry: false,
      }
    }
    case 'ASSESSMENT_ENDED':
      return { title: 'This assessment has closed', text: "It can't be started any more. Talk to your mentor if you think this is wrong.", retry: false }
    case 'ASSESSMENT_NOT_FOUND':
      return { title: "This assessment isn't available", text: 'It was removed, or hasn’t been published yet. Go back to the course to see the current one.', retry: false }
    case 'NOT_ENROLLED':
      return { title: "You aren't enrolled", text: "You aren't a student of this course, so you can't take this assessment.", retry: false }
    default:
      return { title: "We couldn't open the assessment", text: errorText(e), retry: true }
  }
}

export default function AdaptiveAssessmentAttemptPage() {
  const router = useRouter()
  const params = useParams<{ courseId: string; orgId: string; assessmentId: string }>()
  const search = useSearchParams()
  const assessmentId = Number(params?.assessmentId)
  const validId = Number.isInteger(assessmentId) && assessmentId > 0
  const moduleId = search?.get('moduleId')
  const chapterId = search?.get('chapterId')

  const backToCourse = () => {
    // Opened from the chapter in a new tab: close it, and the chapter tab updates itself.
    if (window.opener) return window.close()
    if (moduleId) router.push(`/student/course/${params.courseId}/org/${params.orgId}/modules/${moduleId}${chapterId ? `?chapterId=${chapterId}` : ''}`)
    else router.back()
  }

  const [phase, setPhase] = useState<Phase>(search?.get('view') === 'result' ? 'result' : 'loading')
  const [blocked, setBlocked] = useState<EvalApiError | null>(null)
  const [attempt, setAttempt] = useState<StartAttemptResponse | null>(null)
  const [answers, setAnswers] = useState<Answers>({})
  const [saved, setSaved] = useState<Answers>({})
  const [idx, setIdx] = useState(0)
  const [left, setLeft] = useState(0)
  const [violations, setViolations] = useState(0)
  const [warning, setWarning] = useState<{ type: ViolationType; count: number; limit: number } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Async handlers read the latest state from here.
  const latest = useRef({ attempt, answers, saved })
  latest.current = { attempt, answers, saved }
  const deadline = useRef(0)
  const finishing = useRef(false)
  const timeUpHandled = useRef(false)

  const { startAttempt } = useStartAdaptiveAssessmentEval()
  const { saveAnswer } = useSaveAdaptiveAnswerEval()
  const { reportViolation } = useReportViolationEval()
  const { submitAttempt, isLoading: submitting } = useSubmitAdaptiveAssessmentEval()

  /** Count down from the server's secondsLeft, not the device clock's idea of the deadline. */
  const sync = (secondsLeft: number) => {
    deadline.current = Date.now() + secondsLeft * 1000
    setLeft(secondsLeft)
  }

  const dirtyAnswers = () => {
    const { attempt, answers, saved } = latest.current
    return (attempt?.questions ?? [])
      .filter((q) => (answers[q.questionId] ?? null) !== (saved[q.questionId] ?? null))
      .map((q) => ({ questionId: q.questionId, selectedOption: answers[q.questionId] ?? null }))
  }

  /** Ends the attempt and shows the result. submit=false when the server has already submitted it. Resolves false if it failed. */
  const finish = useCallback(
    async (submit: boolean): Promise<boolean> => {
      if (finishing.current) return true
      finishing.current = true
      setConfirmOpen(false)
      setPhase('finishing')
      if (submit) {
        const dirty = dirtyAnswers()
        const { error } = await submitAttempt(assessmentId, dirty.length ? { answers: dirty } : {})
        if (error && error.code !== 'ATTEMPT_ALREADY_SUBMITTED') {
          finishing.current = false
          if (latest.current.attempt && error.code !== 'ASSESSMENT_NOT_FOUND') {
            setPhase('attempt')
            toast({ title: "Couldn't submit", description: `${errorText(error)} Your answers are saved. Try again.`, variant: 'destructive' })
          } else {
            setBlocked(error)
            setPhase('blocked')
          }
          return false
        }
      }
      setPhase('result')
      return true
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assessmentId, submitAttempt]
  )

  const load = useCallback(async () => {
    finishing.current = false
    timeUpHandled.current = false
    setBlocked(null)
    setPhase('loading')
    const { data, error } = await startAttempt(assessmentId)
    if (error) {
      if (error.code === 'ATTEMPT_ALREADY_SUBMITTED') return setPhase('result')
      if (error.code === 'ATTEMPT_TIME_UP') return void finish(true)
      setBlocked(error)
      return setPhase('blocked')
    }
    const questions = [...data.questions].sort((a, b) => a.position - b.position)
    const savedNow: Answers = Object.fromEntries(questions.map((q) => [q.questionId, q.selectedOption]))
    setAttempt({ ...data, questions })
    setSaved(savedNow)
    setAnswers(savedNow)
    // Resume at the first unanswered question.
    setIdx(Math.max(0, questions.findIndex((q) => q.selectedOption === null)))
    setViolations(data.violationCount)
    sync(data.secondsLeft)
    setPhase('attempt')
  }, [assessmentId, startAttempt, finish])

  // Refusals during the attempt.
  const onAttemptError = useCallback(
    (e: EvalApiError) => {
      switch (e.code) {
        case 'ATTEMPT_TIME_UP':
        case 'ASSESSMENT_ENDED':
          return void finish(true)
        case 'ATTEMPT_ALREADY_SUBMITTED':
          return void finish(false)
        case 'ASSESSMENT_NOT_FOUND':
        case 'NOT_ENROLLED':
          setBlocked(e)
          return setPhase('blocked')
        case 'QUESTION_NOT_IN_SET':
          toast({ description: "That question isn't in your set. Reloading your questions.", variant: 'destructive' })
          return void load()
        default:
          toast({ title: "Couldn't save your answer", description: `${errorText(e)} It will be sent again when you submit.`, variant: 'destructive' })
      }
    },
    [finish, load]
  )

  const saveOne = useCallback(
    async (questionId: number) => {
      const { answers, saved } = latest.current
      const value = answers[questionId] ?? null
      if (value === (saved[questionId] ?? null)) return
      const { data, error } = await saveAnswer(assessmentId, questionId, { selectedOption: value })
      if (error) return onAttemptError(error)
      setSaved((s) => ({ ...s, [questionId]: value }))
      sync(data.secondsLeft)
    },
    [assessmentId, saveAnswer, onAttemptError]
  )

  const flushDirty = useCallback(async () => {
    for (const { questionId } of dirtyAnswers()) await saveOne(questionId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveOne])

  // Start (or resume) once. Starting again after a reload returns the same attempt.
  useEffect(() => {
    if (validId && phase === 'loading') load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The countdown. Background tabs tick slowly, so each tick reads the deadline rather than counting.
  useEffect(() => {
    if (phase !== 'attempt') return
    const t = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))), 1000)
    return () => clearInterval(t)
  }, [phase])

  // Time up: submit what there is. A failure leaves the Submit button to try again.
  useEffect(() => {
    if (phase !== 'attempt' || left > 0 || timeUpHandled.current) return
    timeUpHandled.current = true
    toast({ description: 'Time is up. Submitting your answers…' })
    finish(true)
  }, [phase, left, finish])

  // Proctoring: report only what this assessment tracks.
  useEffect(() => {
    if (phase !== 'attempt' || !attempt) return
    const { tabChange, copyPaste } = attempt.proctoring
    if (!tabChange && !copyPaste) return
    const lastAt: Partial<Record<ViolationType, number>> = {}
    const report = async (type: ViolationType) => {
      const now = Date.now()
      if (now - (lastAt[type] ?? 0) < 1000) return // one count per burst of events
      lastAt[type] = now
      await flushDirty() // in case this one submits the attempt
      const { data, error } = await reportViolation(assessmentId, { type })
      if (error) {
        if (['ATTEMPT_TIME_UP', 'ATTEMPT_ALREADY_SUBMITTED', 'ASSESSMENT_ENDED'].includes(error.code ?? '')) onAttemptError(error)
        return
      }
      if (!data.counted) return
      setViolations(data.count)
      setWarning({ type, count: data.count, limit: data.limit })
      if (data.autoSubmitted) {
        toast({ title: 'Assessment submitted', description: `You reached ${data.limit} violations, so your assessment was submitted automatically.`, variant: 'destructive' })
        finish(false)
      }
    }
    // One count per trip away: blur and visibilitychange both fire for one switch, sometimes seconds apart.
    let away = document.hidden || !document.hasFocus()
    const onLeave = () => {
      if (away) return
      away = true
      report('tab_change')
    }
    const onBack = () => {
      if (!document.hidden && document.hasFocus()) away = false
    }
    const onVisibility = () => (document.hidden ? onLeave() : onBack())
    const onClipboard = (e: Event) => {
      e.preventDefault()
      report('copy_paste')
    }
    const clipboardEvents = ['copy', 'cut', 'paste']
    if (tabChange) {
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('blur', onLeave)
      window.addEventListener('focus', onBack)
    }
    if (copyPaste) clipboardEvents.forEach((t) => document.addEventListener(t, onClipboard, true))
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onLeave)
      window.removeEventListener('focus', onBack)
      clipboardEvents.forEach((t) => document.removeEventListener(t, onClipboard, true))
    }
  }, [phase, attempt, assessmentId, reportViolation, flushDirty, onAttemptError, finish])

  const questions = useMemo(() => attempt?.questions ?? [], [attempt])
  const current = questions[idx]
  const answeredCount = questions.filter((q) => (answers[q.questionId] ?? null) !== null).length
  const timeUp = phase === 'attempt' && left <= 0

  // Each choice is saved at once, so closing the tab or an auto-submit loses nothing; "Save & Next" then just moves on.
  const choose = (questionId: number, option: number | null) => {
    if (timeUp) return
    latest.current.answers = { ...latest.current.answers, [questionId]: option }
    setAnswers(latest.current.answers)
    void saveOne(questionId)
  }
  const go = (next: number) => {
    if (current) void saveOne(current.questionId)
    setIdx(Math.min(Math.max(next, 0), questions.length - 1))
  }

  // ---------- Screens ----------

  if (!validId) {
    return (
      <Centered>
        <Notice tone="error" title="This link isn't right">
          It doesn&apos;t point to an assessment. Go back to the course and open it from there.
        </Notice>
        <Button variant="outline" onClick={backToCourse}>
          <ArrowLeft size={14} className="mr-2" /> Back to course
        </Button>
      </Centered>
    )
  }

  if (phase === 'loading' || phase === 'finishing') {
    return (
      <Centered>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin" /> {phase === 'loading' ? 'Opening your assessment…' : 'Submitting your answers…'}
        </div>
      </Centered>
    )
  }

  if (phase === 'blocked' && blocked) {
    const copy = blockedCopy(blocked)
    return (
      <Centered>
        <Notice tone="error" title={copy.title}>
          {copy.text}
        </Notice>
        <div className="flex gap-2">
          {copy.retry && <Button onClick={load}>Try again</Button>}
          <Button variant="outline" onClick={backToCourse}>
            <ArrowLeft size={14} className="mr-2" /> Back to course
          </Button>
        </div>
      </Centered>
    )
  }

  if (phase === 'result') return <ResultView assessmentId={assessmentId} onBack={backToCourse} onResume={load} />

  if (!attempt || !current) {
    return (
      <Centered>
        <Notice tone="error" title="This assessment has no questions">
          Talk to your mentor.
        </Notice>
        <Button variant="outline" onClick={backToCourse}>
          <ArrowLeft size={14} className="mr-2" /> Back to course
        </Button>
      </Centered>
    )
  }

  const { proctoring, maxViolations } = attempt
  const tracked = proctoring.tabChange || proctoring.copyPaste
  const lowTime = left <= 300
  const isLast = idx === questions.length - 1
  const chosen = answers[current.questionId] ?? null

  return (
    <div className={`min-h-screen bg-background text-left ${proctoring.copyPaste ? 'select-none' : ''}`}>
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-6">
          <div className="min-w-0">
            <h1 className="m-0 truncate text-base font-bold">{attempt.title}</h1>
            <p className="m-0 text-xs text-muted-foreground">
              {answeredCount} of {questions.length} answered
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {tracked && maxViolations && (
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:flex ${violations > 0 ? 'border-amber-300 text-amber-700 dark:text-amber-300' : 'border-border text-muted-foreground'}`}
              >
                <ShieldAlert size={13} /> {violations} of {maxViolations} violations
              </span>
            )}
            <span
              role="timer"
              aria-label={`${fmtClock(left)} left`}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold tabular-nums ${lowTime ? 'border-red-300 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300' : 'border-border'}`}
            >
              <Clock3 size={14} /> {fmtClock(left)}
            </span>
            <Button onClick={() => setConfirmOpen(true)} disabled={submitting}>
              {submitting && <Loader2 size={14} className="mr-2 animate-spin" />}
              Submit
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1100px] gap-6 px-6 py-6 md:grid-cols-[1fr_260px]">
        <main className="min-w-0 space-y-4">
          {warning && (
            <Notice tone="warn" title={`${warning.type === 'tab_change' ? 'Tab switch' : 'Copy-paste'} detected — ${warning.count} of ${warning.limit}`}>
              {warning.count < warning.limit
                ? `At ${warning.limit}, your assessment is submitted automatically. Stay on this tab until you submit.`
                : 'Your assessment has been submitted.'}
            </Notice>
          )}
          {timeUp && (
            <Notice tone="error" title="Time is up">
              We couldn&apos;t submit your answers. Check your connection and press Submit. Answers you saved are kept.
            </Notice>
          )}

          <div className={CARD}>
            <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Question {current.position} of {questions.length}
            </div>
            <p className="m-0 mb-5 whitespace-pre-wrap text-base font-medium">{current.question}</p>
            <div role="radiogroup" aria-label={`Question ${current.position}`} className="space-y-2.5">
              {optionList(current.options).map(([key, text], i) => {
                const value = Number(key)
                const on = chosen === value
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={timeUp}
                    onClick={() => choose(current.questionId, value)}
                    className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors disabled:cursor-not-allowed ${on ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted'}`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}
                    >
                      {LETTER[i] ?? key}
                    </span>
                    <span className="whitespace-pre-wrap pt-0.5">{text}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" onClick={() => go(idx - 1)} disabled={idx === 0}>
              Previous
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => choose(current.questionId, null)} disabled={chosen === null || timeUp}>
                Clear answer
              </Button>
              <Button onClick={() => (isLast ? setConfirmOpen(true) : go(idx + 1))}>{isLast ? 'Save & Submit' : 'Save & Next'}</Button>
            </div>
          </div>
        </main>

        <aside className={`${CARD} h-fit md:sticky md:top-24`}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">Questions</span>
            <span className="text-xs text-muted-foreground">
              {answeredCount}/{questions.length}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {questions.map((q, i) => {
              const answered = (answers[q.questionId] ?? null) !== null
              return (
                <button
                  key={q.questionId}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Question ${q.position}${answered ? ', answered' : ''}`}
                  aria-current={i === idx ? 'step' : undefined}
                  className={`aspect-square rounded-md border text-xs font-semibold ${i === idx ? 'border-primary bg-primary text-primary-foreground' : answered ? 'border-green-300 bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300' : 'border-border hover:bg-muted'}`}
                >
                  {q.position}
                </button>
              )
            })}
          </div>
          {tracked && <p className="m-0 mt-4 text-xs text-muted-foreground">{proctoringText({ ...proctoring, maxViolations })}</p>}
        </aside>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit your assessment?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ve answered {answeredCount} of {questions.length} questions.
              {answeredCount < questions.length && ` ${questions.length - answeredCount} unanswered will count as wrong.`} You can&apos;t change
              your answers after you submit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep going</AlertDialogCancel>
            <AlertDialogAction onClick={() => finish(true)}>Submit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-screen max-w-[560px] flex-col items-start justify-center gap-4 px-6 text-left">{children}</div>
}

/** p26: the score and the student's choices. Which answers were right only once the assessment has ended. */
function ResultView({ assessmentId, onBack, onResume }: { assessmentId: number; onBack: () => void; onResume: () => void }) {
  const { data, isLoading, error, refetch } = useGetAdaptiveAssessmentResultEval(assessmentId)

  if (isLoading && !data) {
    return (
      <Centered>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin" /> Loading your result…
        </div>
      </Centered>
    )
  }

  if (error) {
    if (error.code === 'ATTEMPT_NOT_SUBMITTED' || error.code === 'ATTEMPT_NOT_FOUND') {
      const started = error.code === 'ATTEMPT_NOT_SUBMITTED'
      return (
        <Centered>
          <Notice tone="info" title={started ? "You haven't submitted this assessment yet" : "You haven't started this assessment yet"}>
            {started ? 'Your answers are saved. Continue where you left off; the timer has kept running.' : 'Start it from the course page.'}
          </Notice>
          <div className="flex gap-2">
            {started && <Button onClick={onResume}>Continue the assessment</Button>}
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft size={14} className="mr-2" /> Back to course
            </Button>
          </div>
        </Centered>
      )
    }
    return <LoadError error={error} onRetry={refetch} />
  }
  if (!data) return null

  const how =
    data.submissionType === 'timer' ? ' when your time ran out' : data.submissionType === 'violations' ? ' automatically, after too many proctoring violations' : ''
  const tiles: [string, React.ReactNode][] = [
    ['Score', `${data.score} / ${data.totalQuestions}`],
    ['Percentage', `${data.percentage}%`],
    [
      'Result',
      <span key="r" className={`flex items-center gap-1.5 ${data.passed ? 'text-green-700 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
        {data.passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        {data.passed ? 'Passed' : 'Below the pass mark'}
      </span>,
    ],
  ]

  return (
    <div className="min-h-screen bg-background text-left">
      <div className="mx-auto max-w-[820px] space-y-5 px-6 py-8">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} /> Back to course
        </button>
        <div>
          <h1 className="m-0 text-xl font-bold">{data.title}</h1>
          <p className="m-0 mt-1 text-sm text-muted-foreground">
            You submitted on {fmtIST(data.submittedAt)}
            {how}. Pass mark {data.passingPercentage}%.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {tiles.map(([label, value]) => (
            <div key={label} className="rounded-lg border border-border bg-card px-4 py-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="text-lg font-semibold">{value}</div>
            </div>
          ))}
        </div>

        {!data.answersVisible && (
          <Notice tone="info" title="Correct answers will be revealed once the assessment deadline has passed or the assessment has ended."/>
         
        )}

        <ol className="m-0 list-none space-y-3 p-0">
          {[...data.questions]
            .sort((a, b) => a.position - b.position)
            .map((q) => {
              const unanswered = q.selectedOption === null
              const badge = unanswered ? 'Not answered' : !data.answersVisible ? 'Answered' : q.isCorrect ? 'Correct' : 'Incorrect'
              const badgeTone =
                data.answersVisible && !unanswered
                  ? q.isCorrect
                    ? 'border-green-300 text-green-700 dark:text-green-300'
                    : 'border-red-300 text-red-700 dark:text-red-300'
                  : 'border-border text-muted-foreground'
              return (
                <li key={q.questionId} className={CARD}>
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Question {q.position}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeTone}`}>{badge}</span>
                      {/* The explanation names the correct option */}
                      {data.answersVisible && <ExplainButton assessmentId={assessmentId} question={q} />}
                    </div>
                  </div>
                  <p className="m-0 mb-3 whitespace-pre-wrap text-sm font-medium">{q.question}</p>
                  <div className="space-y-1.5">
                    {optionList(q.options).map(([key, text], i) => {
                      const value = Number(key)
                      const mine = q.selectedOption === value
                      // correctOption is null until the assessment ends; null is not "wrong".
                      const right = data.answersVisible && q.correctOption === value
                      const wrongMine = data.answersVisible && mine && !right
                      const cls = right
                        ? 'border-green-300 bg-green-50 dark:bg-green-500/10'
                        : wrongMine
                          ? 'border-red-300 bg-red-50 dark:bg-red-500/10'
                          : mine
                            ? 'border-primary bg-primary/10'
                            : 'border-border'
                      return (
                        <div key={key} className={`flex items-start gap-3 rounded-md border px-3 py-2 text-sm ${cls}`}>
                          <span className="w-4 shrink-0 font-semibold text-muted-foreground">{LETTER[i] ?? key}</span>
                          <span className="flex-1 whitespace-pre-wrap">{text}</span>
                          {mine && <span className="shrink-0 text-xs text-muted-foreground">Your answer</span>}
                          {right && <Check size={15} className="shrink-0 text-green-600" aria-label="Correct answer" />}
                          {wrongMine && <X size={15} className="shrink-0 text-red-600" aria-label="Wrong" />}
                        </div>
                      )
                    })}
                  </div>
                </li>
              )
            })}
        </ol>
      </div>
    </div>
  )
}
