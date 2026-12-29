import React from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { useGetAssessmentSubmissionsEval } from '@/hooks/adaptiveAssessmentEval/useGetAssessmentSubmissionsEval';
import { useGetSubmissionDetailEval } from '@/hooks/adaptiveAssessmentEval/useGetSubmissionDetailEval';
import { useGetModuleGradesEval } from '@/hooks/adaptiveAssessmentEval/useGetModuleGradesEval';
import { EvalApiError, SetRef, SubmissionStatus, SubmissionType } from '@/hooks/adaptiveAssessmentEval/types';
import { CARD, IdChip, LoadError, Notice, fmtIST, fmtTimeIST } from '@/components/adaptiveAssessment/evalUi';

const STATUS_LABEL: Record<SubmissionStatus, string> = { not_started: 'Not started', in_progress: 'In progress', submitted: 'Submitted' };
const HOW: Record<SubmissionType, string> = { manual: '', timer: ' (time up)', violations: ' (auto)' };
const setText = (s: SetRef | null) => (s ? `Set #${s.id}${s.levelCode ? ` · ${s.levelCode}` : ''}` : '—');
const scoreText = (score: number | null, total: number | null, pct: number | null) =>
  score === null || total === null ? '—' : `${score} / ${total} · ${pct}%`;

function Shell({ back, onBack, title, sub, children }: { back: string; onBack: () => void; title: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1100px] px-6 py-5 text-left">
      <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft size={14} /> {back}
      </button>
      <h2 className="m-0 text-xl font-bold">{title}</h2>
      {sub && <div className="mb-4 mt-1 text-sm text-muted-foreground">{sub}</div>}
      {children}
    </div>
  );
}

function Loading() {
  return (
    <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
      <Loader2 size={16} className="animate-spin" /> Loading…
    </div>
  );
}

const Fail = ({ error, retry }: { error: EvalApiError; retry: () => void }) => <LoadError error={error} onRetry={retry} />;

/** p10 "Submissions": every student of the bootcamp, including those who haven't started. */
export function SubmissionsView({ assessmentId, orgId, onBack, onOpen }: { assessmentId: number; orgId?: number; onBack: () => void; onOpen: (studentId: number) => void }) {
  const { data, isLoading, error, refetch } = useGetAssessmentSubmissionsEval(assessmentId, orgId);
  if (error) return <Fail error={error} retry={refetch} />;
  const rows = data?.submissions ?? [];
  const submitted = rows.filter((r) => r.status === 'submitted').length;
  return (
    <Shell
      back="All adaptive assessments in this module"
      onBack={onBack}
      title={data ? `Submissions — ${data.title}` : 'Submissions'}
      sub={data && `${submitted} of ${rows.length} students submitted${data.passingPercentage !== null ? ` · pass mark ${data.passingPercentage}%` : ''}`}
    >
      {isLoading && !data ? (
        <Loading />
      ) : !rows.length ? (
        <p className="text-sm text-muted-foreground">No students in this course yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                {['Student', 'Status', 'Set', 'Score', 'Result', 'Submitted', 'Violations'].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const open = r.status !== 'not_started';
                return (
                  <tr
                    key={r.studentId}
                    onClick={open ? () => onOpen(r.studentId) : undefined}
                    className={`border-b border-border last:border-0 ${open ? 'cursor-pointer hover:bg-muted/50' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-muted-foreground">{r.email}</div>
                    </td>
                    <td className="px-4 py-3">{STATUS_LABEL[r.status]}</td>
                    <td className="px-4 py-3">{setText(r.set)}</td>
                    <td className="px-4 py-3 tabular-nums">{scoreText(r.score, r.totalQuestions, r.percentage)}</td>
                    <td className={`px-4 py-3 ${r.passed === false ? 'text-red-600 dark:text-red-400' : r.passed ? 'text-green-700 dark:text-green-400' : ''}`}>
                      {r.passed === null ? '—' : r.passed ? 'Passed' : 'Below pass mark'}
                    </td>
                    <td className="px-4 py-3">{r.submittedAt ? `${fmtIST(r.submittedAt)}${r.submissionType ? HOW[r.submissionType] : ''}` : '—'}</td>
                    <td className="px-4 py-3 tabular-nums">{r.violationCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

/** p13: one student's submission and proctoring log. */
export function SubmissionDetailView({ assessmentId, studentId, orgId, onBack }: { assessmentId: number; studentId: number; orgId?: number; onBack: () => void }) {
  const { data: d, isLoading, error, refetch } = useGetSubmissionDetailEval(assessmentId, studentId, orgId);
  if (error) {
    return (
      <Shell back="Back to submissions" onBack={onBack} title="Submission">
        {error.code === 'ATTEMPT_NOT_FOUND' ? <Notice tone="info">This student hasn&apos;t started the assessment.</Notice> : <Fail error={error} retry={refetch} />}
      </Shell>
    );
  }
  if (isLoading || !d) {
    return (
      <Shell back="Back to submissions" onBack={onBack} title="Submission">
        <Loading />
      </Shell>
    );
  }
  const autoBadge =
    d.submissionType === 'violations'
      ? `Auto-submitted after ${d.violationLimit ?? d.violations.length} violations`
      : d.submissionType === 'timer'
        ? 'Submitted when time ran out'
        : null;
  return (
    <Shell
      back="Back to submissions"
      onBack={onBack}
      title={
        <span className="flex flex-wrap items-center gap-3">
          {d.student.name}
          {autoBadge && (
            <span className="rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:bg-red-500/10 dark:text-red-300">
              {autoBadge}
            </span>
          )}
        </span>
      }
      sub={
        <span className="flex flex-wrap items-center gap-2">
          {d.assessment.title} <IdChip>Assessment #{d.assessment.id}</IdChip>
          {d.set && <IdChip>{setText(d.set)}</IdChip>}
        </span>
      }
    >
      <div className={`${CARD} mb-4 grid gap-4 sm:grid-cols-4`}>
        <div>
          <div className="text-xs text-muted-foreground">Score</div>
          <div className="text-sm">{scoreText(d.score, d.totalQuestions, d.percentage)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Result</div>
          <div className={`text-sm ${d.passed === false ? 'text-red-600 dark:text-red-400' : ''}`}>
            {d.status !== 'submitted'
              ? STATUS_LABEL[d.status]
              : d.passed
                ? `Passed · pass mark ${d.passingPercentage}%`
                : `Below ${d.passingPercentage}% pass mark`}
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Started</div>
          <div className="text-sm">{fmtIST(d.startedAt)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Submitted</div>
          <div className="text-sm">{d.submittedAt ? `${fmtIST(d.submittedAt)}${d.submissionType ? HOW[d.submissionType] : ''}` : '—'}</div>
        </div>
      </div>

      <div className={`${CARD} !p-0`}>
        <div className="p-5 pb-3">
          <h4 className="m-0 text-base font-bold">Proctoring log</h4>
          <p className="m-0 text-[13px] text-muted-foreground">
            Every violation is recorded.{d.violationLimit ? ` The attempt is submitted automatically at violation ${d.violationLimit}.` : ''}
          </p>
        </div>
        {!d.violations.length ? (
          <p className="m-0 px-5 pb-5 text-sm text-muted-foreground">No violations recorded.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-border text-left text-muted-foreground">
                {['#', 'Violation', 'Time', 'Result'].map((h) => (
                  <th key={h} className="px-5 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.violations.map((v) => (
                <tr key={v.sequence} className="border-b border-border last:border-0">
                  <td className="px-5 py-3">{v.sequence}</td>
                  <td className="px-5 py-3">{v.type === 'tab_change' ? 'Tab change' : 'Copy paste attempt'}</td>
                  <td className="px-5 py-3">{fmtTimeIST(v.occurredAt)}</td>
                  <td className="px-5 py-3">
                    {v.action === 'auto_submitted' ? (
                      <span className="rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-300">
                        Auto-submitted
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        Warning shown ({v.sequence} of {v.limit})
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}

/** p12: module grades. A grade stays when an assessment it came from is deleted. */
export function GradesView({ moduleId, orgId, onBack }: { moduleId: number; orgId?: number; onBack: () => void }) {
  const { data, isLoading, error, refetch } = useGetModuleGradesEval(moduleId, orgId);
  if (error) return <Fail error={error} retry={refetch} />;
  return (
    <Shell
      back="Back to module"
      onBack={onBack}
      title={`Module grades${data ? ` — ${data.moduleName}` : ''}`}
      sub="A student's grade is calculated per module. It stays even when an assessment it came from is deleted."
    >
      {isLoading && !data ? (
        <Loading />
      ) : !data?.students.length ? (
        <p className="text-sm text-muted-foreground">No students in this course yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                {['Student', 'Module grade', 'Current level', 'Graded from'].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.students.map((s) => (
                <tr key={s.studentId} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-muted-foreground">{s.email}</div>
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{s.grade === null ? '—' : `${Math.round(s.grade)}%`}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${s.noResults ? 'border-blue-200 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' : 'border-border'}`}
                    >
                      {s.levelCode ? `Set ${s.levelCode}` : '—'}
                      {s.noResults && ' · no results yet'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {!s.gradedFrom.length ? (
                      <span className="text-muted-foreground">No graded chapters in this module</span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {s.gradedFrom.map((g, i) => (
                          <React.Fragment key={`${g.type}-${'chapterId' in g ? g.chapterId : g.assessmentId}`}>
                            {i > 0 && <span className="text-muted-foreground">·</span>}
                            {g.title}
                            {g.type === 'adaptive_assessment' && g.deleted && (
                              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Assessment deleted</span>
                            )}
                          </React.Fragment>
                        ))}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
