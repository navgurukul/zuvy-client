import React, { useEffect, useRef, useState } from 'react';
import { Info, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useUpdateAssessmentSettingsEval } from '@/hooks/adaptiveAssessmentEval/useUpdateAssessmentSettingsEval';
import { UpdateAssessmentSettingsBody } from '@/hooks/adaptiveAssessmentEval/types';
import { WizardCtx } from '../types';
import { CARD, Notice, errorText } from '@/components/adaptiveAssessment/evalUi';

type Field = 'passingPercentage' | 'timeLimitMinutes' | 'maxViolations';
const FIELD_OF: Record<string, Field> = {
  passingPercentage: 'passingPercentage',
  timeLimitMinutes: 'timeLimitMinutes',
  'proctoring.maxViolations': 'maxViolations',
  proctoring: 'maxViolations',
};

const intIn = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;

export function StepSettings({ ctx }: { ctx: WizardCtx }) {
  const s = ctx.assessment.settings;
  const fresh = s.passingPercentage === null; // settings are null until step 5 is saved once
  const [pass, setPass] = useState<number>(s.passingPercentage ?? 60);
  const [hours, setHours] = useState(Math.floor((s.timeLimitMinutes ?? 45) / 60));
  const [mins, setMins] = useState((s.timeLimitMinutes ?? 45) % 60);
  const [copyPaste, setCopyPaste] = useState(fresh ? true : s.proctoring.copyPaste);
  const [tabChange, setTabChange] = useState(fresh ? true : s.proctoring.tabChange);
  const [maxV, setMaxV] = useState<number>(s.proctoring.maxViolations ?? 3);
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const { updateSettings, isLoading } = useUpdateAssessmentSettingsEval(ctx.orgId);

  const proctored = copyPaste || tabChange;
  const total = hours * 60 + mins;
  const clientErrors: Partial<Record<Field, string>> = {};
  if (!intIn(pass, 0, 100)) clientErrors.passingPercentage = 'Use a whole number from 0 to 100.';
  if (!intIn(total, 1, 1439)) clientErrors.timeLimitMinutes = 'Set a time limit of at least 1 minute and under 24 hours.';
  if (proctored && !intIn(maxV, 1, 50)) clientErrors.maxViolations = 'Say after how many violations (1 to 50) the attempt is submitted.';
  const errors = { ...(touched ? clientErrors : {}), ...serverErrors };

  const body: UpdateAssessmentSettingsBody = {
    passingPercentage: pass,
    timeLimitMinutes: total,
    proctoring: { copyPaste, tabChange, maxViolations: proctored ? maxV : null },
  };
  const dirty =
    fresh ||
    pass !== s.passingPercentage ||
    total !== s.timeLimitMinutes ||
    copyPaste !== s.proctoring.copyPaste ||
    tabChange !== s.proctoring.tabChange ||
    (proctored && maxV !== s.proctoring.maxViolations);

  const save = async (): Promise<boolean> => {
    setTouched(true);
    setFormError(null);
    if (Object.keys(clientErrors).length) return false;
    if (!dirty) return true;
    const { data, error } = await updateSettings(ctx.assessment.id, body);
    if (error) {
      if (ctx.handleError(error)) return false;
      if (error.code === 'VALIDATION_FAILED' || error.code === 'SETTINGS_INVALID') {
        const mapped: Partial<Record<Field, string>> = {};
        (error.details?.fields ?? []).forEach((line: string) => {
          const [key, ...rest] = line.split(':');
          const f = FIELD_OF[key.trim()];
          if (f && !mapped[f]) mapped[f] = rest.join(':').trim() || error.message;
        });
        setServerErrors(mapped);
        if (!Object.keys(mapped).length) setFormError(error.message);
      } else setFormError(errorText(error));
      return false;
    }
    ctx.setAssessment(data);
    return true;
  };

  // Back keeps valid edits; an invalid form is left unsaved rather than blocking Back.
  const leaveRef = useRef(async () => true);
  leaveRef.current = async () => (Object.keys(clientErrors).length ? true : save());
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  useEffect(() => {
    const setLeave = ctxRef.current.setLeave;
    setLeave(() => leaveRef.current());
    return () => setLeave(null);
  }, []);

  const edit = (fn: () => void) => {
    fn();
    setServerErrors({});
    setFormError(null);
  };
  const err = (f: Field) => errors[f] && <p className="m-0 mt-1.5 text-xs text-red-600 dark:text-red-400">{errors[f]}</p>;
  const hint = (text: string) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Info size={14} className="text-muted-foreground" />
        </TooltipTrigger>
        <TooltipContent>{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  return (
    <div className="max-w-[760px] space-y-5">
      {formError && <Notice tone="error">{formError}</Notice>}

      <div className={CARD}>
        <h4 className="m-0 mb-1 text-base font-semibold">Passing % / Cutoff</h4>
        <p className="m-0 mb-3 text-[13px] text-muted-foreground">Students who score at or above this pass the assessment.</p>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            aria-label="Passing percentage"
            value={Number.isFinite(pass) ? pass : ''}
            onChange={(e) => edit(() => setPass(e.target.value === '' ? NaN : Number(e.target.value)))}
            className="w-[90px] rounded-md border border-border bg-card px-3 py-2 text-sm"
          />
          <span className="text-sm text-muted-foreground">%</span>
        </div>
        {err('passingPercentage')}
      </div>

      <div className={CARD}>
        <h4 className="m-0 mb-1 text-base font-semibold">Time limit</h4>
        <p className="m-0 mb-3 text-[13px] text-muted-foreground">
          Students see a countdown during the attempt. When it reaches zero, the attempt is submitted.
        </p>
        <div className="flex gap-3">
          {(
            [
              ['Hour', hours, setHours, 24, 'hours'],
              ['Minute', mins, setMins, 60, 'minutes'],
            ] as const
          ).map(([label, value, setter, count, unit]) => (
            <div key={label}>
              <div className="mb-1 text-sm font-medium">{label}</div>
              <Select value={String(value)} onValueChange={(v) => edit(() => setter(Number(v)))}>
                <SelectTrigger className="w-[140px]" aria-label={label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-[260px]">
                  {Array.from({ length: count }, (_, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {i} {unit}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
        {err('timeLimitMinutes')}
      </div>

      <div className={CARD}>
        <h4 className="m-0 mb-2 text-base font-semibold">Manage Proctoring Settings</h4>
        {(
          [
            ['Copy Paste', copyPaste, setCopyPaste, 'Copying or pasting during the attempt counts as a violation.'],
            ['Tab Change', tabChange, setTabChange, 'Leaving the assessment tab counts as a violation.'],
          ] as const
        ).map(([label, on, setter, tip]) => (
          <div key={label} className="flex items-center justify-between border-b border-border py-3">
            <span className="flex items-center gap-2 text-sm">
              {label} {hint(tip)}
            </span>
            <Switch checked={on} onCheckedChange={(v) => edit(() => setter(v))} aria-label={label} />
          </div>
        ))}
        <div className={`flex items-center justify-between gap-4 pt-3 ${proctored ? '' : 'opacity-50'}`}>
          <div>
            <div className="text-sm">Auto-submit after</div>
            <div className="text-xs text-muted-foreground">
              Every violation is logged in the submission report, and the attempt is submitted once this limit is reached.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={50}
              step={1}
              disabled={!proctored}
              aria-label="Violations before auto-submit"
              value={Number.isFinite(maxV) ? maxV : ''}
              onChange={(e) => edit(() => setMaxV(e.target.value === '' ? NaN : Number(e.target.value)))}
              className="w-[70px] rounded-md border border-border bg-card px-3 py-2 text-sm"
            />
            <span className="text-sm text-muted-foreground">violations</span>
          </div>
        </div>
        {err('maxViolations')}
      </div>

      <div className="flex justify-between">
        <Button variant="outline" onClick={() => ctx.goTo(4)} disabled={isLoading}>
          Back
        </Button>
        <Button
          disabled={isLoading}
          onClick={async () => {
            if (await save()) ctx.goTo(6, true);
          }}
        >
          {isLoading && <Loader2 size={14} className="mr-2 animate-spin" />}
          Next: Publish
        </Button>
      </div>
    </div>
  );
}
