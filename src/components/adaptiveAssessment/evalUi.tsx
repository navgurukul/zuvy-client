'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ChapterType,
  Difficulty,
  DisplayStatus,
  EvalApiError,
  SetRef,
} from '@/hooks/adaptiveAssessmentEval/types';

// ---------- Errors ----------

const ORG_CODES = ['ORG_CONTEXT_REQUIRED', 'ORG_NOT_FOUND', 'ORG_MISMATCH'];
export const isOrgError = (e?: EvalApiError | null) => !!e?.code && ORG_CODES.includes(e.code);
export const NETWORK_MESSAGE = "Couldn't reach the server. Check your connection and try again.";
/** The server's message, or a network message when the request never got an answer. */
export const errorText = (e: EvalApiError) => (e.code || e.statusCode ? e.message : NETWORK_MESSAGE);

// ---------- Dates: the design shows every time in IST ----------

const IST = 'Asia/Kolkata';
const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: IST, day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-US', { timeZone: IST, hour: 'numeric', minute: '2-digit' });
const secFmt = new Intl.DateTimeFormat('en-US', { timeZone: IST, hour: 'numeric', minute: '2-digit', second: '2-digit' });
const isoDate = new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' });
const isoTime = new Intl.DateTimeFormat('en-GB', { timeZone: IST, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** "10 Oct, 10:00 AM IST" */
export const fmtIST = (iso?: string | null) =>
  iso ? `${dayFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))} IST` : '—';
/** "10:14:02 AM IST" */
export const fmtTimeIST = (iso: string) => `${secFmt.format(new Date(iso))} IST`;

/** "3 days 8 hours", "5 hours 20 minutes", "12 minutes", "less than a minute" */
export function fmtDuration(seconds: number): string {
  const m = Math.floor(Math.max(0, seconds) / 60);
  const parts: [number, string][] = [
    [Math.floor(m / 1440), 'day'],
    [Math.floor((m % 1440) / 60), 'hour'],
    [m % 60, 'minute'],
  ];
  const first = parts.findIndex(([n]) => n > 0);
  if (first < 0) return 'less than a minute';
  return parts
    .slice(first, first + 2)
    .filter(([n]) => n > 0)
    .map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`)
    .join(' ');
}
/** A countdown: "44:59" or "1:04:59" */
export function fmtClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export interface DateTimeValue {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
}
export const EMPTY_DT: DateTimeValue = { date: '', time: '' };
/** A moment as IST date and time, for date and time inputs. */
export const istParts = (d: Date | string = new Date()): DateTimeValue => {
  const x = new Date(d);
  return { date: isoDate.format(x), time: isoTime.format(x) };
};
/** IST date and time → ISO 8601 with its zone, as the API requires. */
export const istToIso = (v: DateTimeValue) => `${v.date}T${v.time}:00+05:30`;
const filled = (v: DateTimeValue) => !!v.date && !!v.time;

/**
 * The first problem with a schedule, checked in the server's order, or null.
 * The server checks again on submit, against its own clock.
 */
export function scheduleProblem(mode: 'now' | 'schedule', start: DateTimeValue, end: DateTimeValue): string | null {
  const now = Date.now();
  if (mode === 'schedule' && !filled(start)) return 'Add a start date and time to schedule.';
  if (mode === 'schedule' && !filled(end)) return 'Add an end date and time to schedule.';
  if (mode === 'now' && !filled(end) && (end.date || end.time)) return 'Add both an end date and time, or leave both empty.';
  const s = mode === 'schedule' ? Date.parse(istToIso(start)) : now;
  const e = filled(end) ? Date.parse(istToIso(end)) : null;
  if (mode === 'schedule' && s <= now) return 'The start time has passed. Pick a later time.';
  if (e !== null && e <= now) return 'The end time has passed. Pick a later time.';
  if (e !== null && e <= s) return 'The end must be after the start.';
  return null;
}

export function DateTimeField({
  label,
  required,
  value,
  onChange,
  minDate,
  disabled,
}: {
  label: string;
  required?: boolean;
  value: DateTimeValue;
  onChange: (v: DateTimeValue) => void;
  minDate?: string;
  disabled?: boolean;
}) {
  const icon = '[&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:dark:invert';
  return (
    <div className="text-left">
      <label className="mb-1.5 block text-sm font-medium">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      <div className="flex items-center gap-2">
        <Input
          type="date"
          aria-label={`${label} date`}
          className={`w-[170px] ${icon}`}
          value={value.date}
          min={minDate}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, date: e.target.value })}
        />
        <Input
          type="time"
          aria-label={`${label} time`}
          className={`w-[130px] ${icon}`}
          value={value.time}
          disabled={disabled}
          onChange={(e) => onChange({ ...value, time: e.target.value })}
        />
        <span className="text-xs text-muted-foreground">IST</span>
      </div>
    </div>
  );
}

// ---------- Labels ----------

export const DIFF_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
export const DIFFS: Difficulty[] = ['easy', 'medium', 'hard'];
export const CHAPTER_TYPE_LABEL: Record<ChapterType, string> = {
  quiz: 'Quiz',
  coding_problem: 'Coding Problem',
  assessment: 'Assessment',
};
export const setLabel = (s: SetRef) => (s.levelCode ? `Set ${s.levelCode}` : 'Baseline set');
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---------- Pieces ----------

export const CARD = 'rounded-lg border border-border bg-card p-5 shadow-sm text-left';
const PILL = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium';

const STATUS_STYLE: Record<DisplayStatus, string> = {
  draft: 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300',
  scheduled: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-300',
  published: 'border-green-200 bg-green-50 text-green-700 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-300',
  ended: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400',
};
export const StatusBadge = ({ status }: { status: DisplayStatus }) => (
  <span className={`${PILL} ${STATUS_STYLE[status]}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" />
    {status[0].toUpperCase() + status.slice(1)}
  </span>
);
export const BaselineBadge = () => (
  <span className={`${PILL} border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/40 dark:bg-orange-500/10 dark:text-orange-300`}>
    Baseline
  </span>
);
export const IdChip = ({ children }: { children: React.ReactNode }) => (
  <span className={`${PILL} border-border bg-card font-semibold text-foreground`}>{children}</span>
);
const DIFF_STYLE: Record<Difficulty, string> = {
  easy: 'border-green-300 text-green-700 dark:text-green-300',
  medium: 'border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  hard: 'border-red-300 text-red-700 dark:text-red-300',
};
export const DiffPill = ({ d }: { d: Difficulty }) => <span className={`${PILL} ${DIFF_STYLE[d]}`}>{DIFF_LABEL[d]}</span>;
export const TopicPill = ({ name }: { name: string }) => (
  <span className={`${PILL} border-border bg-muted/40 text-muted-foreground`}>{name}</span>
);

type Tone = 'error' | 'warn' | 'info' | 'success';
const TONE: Record<Tone, string> = {
  error: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300',
  warn: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300',
  info: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-300',
  success: 'border-green-200 bg-green-50 text-green-800 dark:border-green-500/40 dark:bg-green-500/10 dark:text-green-300',
};
const TONE_ICON = { error: AlertCircle, warn: AlertTriangle, info: Info, success: CheckCircle2 };

export function Notice({
  tone,
  title,
  children,
  action,
  className = '',
}: {
  tone: Tone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const Icon = TONE_ICON[tone];
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`flex gap-3 rounded-lg border px-4 py-3 text-left text-[13px] ${TONE[tone]} ${className}`}>
      <Icon size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold">{title}</div>}
        {children}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

/** A screen that failed to load (p14 for organisation errors). */
export function LoadError({ error, onRetry }: { error: EvalApiError; onRetry: () => void }) {
  const role = usePathname().split('/')[1];
  const org = isOrgError(error);
  return (
    <div className="flex flex-col items-center px-6 py-20 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 dark:bg-red-500/10">
        <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
      </span>
      <h3 className="m-0 mb-1 text-lg font-bold">
        {org ? "We couldn't load this organization's assessment data" : "We couldn't load this page"}
      </h3>
      <p className="m-0 mb-5 max-w-md text-sm text-muted-foreground">
        {org
          ? 'This is usually temporary. Try again, or open the course from its organization. If it keeps happening, contact support with the time it happened.'
          : errorText(error)}
      </p>
      <div className="flex gap-2">
        <Button onClick={onRetry}>
          <RefreshCw size={14} className="mr-2" /> Try again
        </Button>
        {org && (
          <Button variant="outline" asChild>
            <Link href={`/${role}/organizations`}>Go to All Organizations</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
