'use client'

import React, { useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { Loader2, Pause, Play, Sparkles, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { Notice, errorText, fmtClock } from '@/components/adaptiveAssessment/evalUi'
import { useGetQuestionExplanationEval } from '@/hooks/adaptiveAssessmentEval/useGetQuestionExplanationEval'
import { ReviewQuestion } from '@/hooks/adaptiveAssessmentEval/types'
import { useReadingDisplayStore } from '@/store/readingDisplayStore'
import { useSentencePlayer } from '../reading-display/useSentencePlayer'

interface Props {
  assessmentId: number
  question: ReviewQuestion
}

/** "Explain" on a submitted question: opens the AI explanation, which can also be listened to. */
export function ExplainButton({ assessmentId, question }: Props) {
  const reduceMotion = useReadingDisplayStore((s) => s.reduceMotion)
  return (
    // Text left selected on the page would keep its "Listen" pill floating over the dialog
    <Dialog onOpenChange={(open) => open && window.getSelection()?.removeAllRanges()}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Explain question ${question.position}`}
          className="group inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 text-xs font-medium text-primary transition-colors hover:border-primary/60 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:text-primary-dark"
        >
          <Sparkles size={12} className="transition-transform duration-300 group-hover:rotate-12 group-hover:scale-125" />
          Explain
        </button>
      </DialogTrigger>
      {/* The attribute keeps the select-to-listen pill out: this dialog has its own voice */}
      <DialogContent data-rd-read-aloud-ui="" className="w-[calc(100%-2rem)] max-w-[560px] text-left">
        <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
          <Explanation assessmentId={assessmentId} question={question} />
        </MotionConfig>
      </DialogContent>
    </Dialog>
  )
}

function Explanation({ assessmentId, question }: Props) {
  const { data, isLoading, error, refetch } = useGetQuestionExplanationEval(assessmentId, question.questionId)

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-primary-dark">
            {isLoading && <span className="absolute inset-0 animate-ping rounded-full bg-primary/20 motion-reduce:animate-none" />}
            <Sparkles size={15} />
          </span>
          <DialogTitle>Explanation for question {question.position}</DialogTitle>
        </div>
        <DialogDescription className="line-clamp-2">{question.question}</DialogDescription>
      </DialogHeader>

      {isLoading ? (
        <div role="status" className="min-h-[120px] space-y-3">
          <p className="m-0 text-sm text-muted-foreground">Working out the explanation…</p>
          {['w-full', 'w-11/12', 'w-2/3'].map((width, i) => (
            <Skeleton key={width} className={`h-3.5 ${width}`} style={{ animationDelay: `${i * 150}ms` }} />
          ))}
        </div>
      ) : error ? (
        <Notice
          tone="error"
          title="We couldn't load the explanation"
          action={
            <Button size="sm" variant="outline" onClick={refetch}>
              Try again
            </Button>
          }
        >
          {errorText(error)}
        </Notice>
      ) : (
        data && <ExplanationText text={data.explanation} />
      )}
    </>
  )
}

/** The explanation, and a small player that marks the sentence being read. */
function ExplanationText({ text }: { text: string }) {
  const { sentences, current, time, total, state, downloadPct, toggle, seek } = useSentencePlayer(text)
  const [opened, setOpened] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)
  const position = Math.min(drag ?? time, total)

  return (
    <>
      <p className="m-0 max-h-[45vh] min-h-[120px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed">
        {sentences.map((sentence, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.4, delay: i * 0.12 }}
            className={`rounded-sm box-decoration-clone transition-colors duration-300 ${i === current ? 'bg-primary/15 dark:bg-primary/40' : ''}`}
          >
            {sentence}
          </motion.span>
        ))}
      </p>

      <AnimatePresence mode="wait" initial={false}>
        {!opened ? (
          <motion.div key="start" exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.15 }}>
            <Button
              variant="outline"
              className="w-full gap-2 rounded-full border-primary/30 text-primary hover:bg-primary/10 hover:text-primary dark:text-primary-dark"
              onClick={() => {
                setOpened(true)
                toggle()
              }}
            >
              <Volume2 size={15} /> Explain with voice
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="player"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="flex h-10 items-center gap-3 rounded-full border border-primary/30 bg-primary/5 pl-1 pr-4"
          >
            <Button
              autoFocus
              size="icon"
              className="h-8 w-8 shrink-0 rounded-full"
              aria-label={state === 'paused' ? 'Play explanation' : 'Pause explanation'}
              onClick={toggle}
            >
              {state === 'loading' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : state === 'playing' ? (
                <Pause size={14} className="fill-current" />
              ) : (
                <Play size={14} className="ml-0.5 fill-current" />
              )}
            </Button>
            <Slider
              aria-label="Seek"
              value={[position]}
              max={total}
              step={0.5}
              onValueChange={([to]) => setDrag(to)}
              onValueCommit={([to]) => {
                setDrag(null)
                seek(to)
              }}
              className={`[&>span:first-child]:h-1 [&>span:first-child]:bg-primary/15 [&_[role=slider]]:h-3.5 [&_[role=slider]]:w-3.5 ${
                // Glide between the player's position updates (about 4 a second), but follow the pointer exactly
                drag === null ? '[&_span]:transition-[left,right] [&_span]:duration-300 [&_span]:ease-linear' : ''
              }`}
            />
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {downloadPct !== null ? `Downloading voice ${downloadPct}%` : state === 'loading' ? 'Preparing…' : `${fmtClock(position)} / ${fmtClock(total)}`}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
