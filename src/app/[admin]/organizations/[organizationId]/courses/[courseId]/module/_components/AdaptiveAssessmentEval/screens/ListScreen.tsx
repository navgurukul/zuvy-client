import React, { useState } from 'react';
import { AlertTriangle, Eye, Loader2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { useGetModuleAssessmentsEval } from '@/hooks/adaptiveAssessmentEval/useGetModuleAssessmentsEval';
import { useGetModuleEligibilityEval } from '@/hooks/adaptiveAssessmentEval/useGetModuleEligibilityEval';
import { useDeleteAdaptiveAssessmentEval } from '@/hooks/adaptiveAssessmentEval/useDeleteAdaptiveAssessmentEval';
import { ModuleAssessmentListItem } from '@/hooks/adaptiveAssessmentEval/types';
import { NotEligiblePanel } from '../steps/StepDetails';
import { BaselineBadge, IdChip, LoadError, Notice, StatusBadge, errorText, fmtIST } from '@/components/adaptiveAssessment/evalUi';

const VISIBILITY: Record<ModuleAssessmentListItem['visibility'], string> = {
  current: 'Current — visible to students',
  hidden_newer_saved: 'Hidden from students — a newer version was saved',
  ended: 'Ended — results kept for reporting',
  draft: 'Draft',
};

function statusLine(r: ModuleAssessmentListItem) {
  if (r.displayStatus === 'scheduled') return `Opens ${fmtIST(r.startDatetime)}`;
  if (r.displayStatus === 'published') return r.endDatetime ? `Ends ${fmtIST(r.endDatetime)}` : 'No end time';
  if (r.displayStatus === 'ended') return `Ended ${fmtIST(r.endDatetime)}`;
  return null;
}

const minutesBetween = (a: string | null, b: string) => (a ? Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000)) : null);

interface ListScreenProps {
  moduleId: number;
  orgId?: number;
  canEdit: boolean;
  onNew: () => void;
  onOpen: (row: ModuleAssessmentListItem) => void;
  onSubmissions: (row: ModuleAssessmentListItem) => void;
  onGrades: () => void;
}

/** p10: every adaptive assessment in the module, newest save first. */
export function ListScreen({ moduleId, orgId, canEdit, onNew, onOpen, onSubmissions, onGrades }: ListScreenProps) {
  const list = useGetModuleAssessmentsEval(moduleId, orgId);
  const eligibility = useGetModuleEligibilityEval(moduleId, orgId);
  const [toDelete, setToDelete] = useState<ModuleAssessmentListItem | null>(null);

  if (list.isLoading && !list.data) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" /> Loading adaptive assessments…
      </div>
    );
  }
  if (list.error) return <LoadError error={list.error} onRetry={() => list.refetch()} />;
  const rows = list.data?.assessments ?? [];

  if (!rows.length && eligibility.data && !eligibility.data.eligible) {
    return (
      <div className="px-6 py-5">
        <h2 className="m-0 mb-4 text-xl font-bold">Adaptive Assessment</h2>
        <NotEligiblePanel eligibility={eligibility.data} loading={eligibility.isLoading} onRetry={eligibility.refetch} />
      </div>
    );
  }

  const superseded = rows.find((r) => r.savedByMe && r.supersededBy && r.supersededBy.savedBy.id !== r.savedBy.id);
  const gap = superseded?.supersededBy ? minutesBetween(superseded.savedAt, superseded.supersededBy.savedAt) : null;
  const newerName = superseded?.supersededBy?.savedBy.name ?? '';

  return (
    <div className="px-6 py-5 text-left">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-xl font-bold">Adaptive assessments in this module</h2>
          <p className="m-0 text-sm text-muted-foreground">Students only see the most recent one. Older ones keep their results for reporting.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onGrades}>
            Module grades
          </Button>
          {canEdit && (
            <Button onClick={onNew}>
              <Plus size={15} className="mr-1.5" /> New adaptive assessment
            </Button>
          )}
        </div>
      </div>

      {superseded && (
        <Notice tone="info" className="mb-4" title={`${newerName} saved another version${gap !== null ? ` ${gap} minute${gap === 1 ? '' : 's'} after yours` : ''}`}>
          Both are saved. {newerName.split(' ')[0]}&apos;s is newer, so it&apos;s now the one students see. Yours is kept and hidden
          from students.
        </Notice>
      )}

      {!rows.length ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-14 text-center">
          <h3 className="m-0 mb-1 text-base font-semibold">No adaptive assessments yet</h3>
          <p className="m-0 mb-4 text-sm text-muted-foreground">
            {eligibility.data?.wouldBeBaseline !== false
              ? 'The first one you create becomes the Baseline for this module: one set that every student takes.'
              : 'Create one to place students by how they are doing in this module.'}
          </p>
          {canEdit && (
            <Button onClick={onNew}>
              <Plus size={15} className="mr-1.5" /> New adaptive assessment
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="px-4 py-3 font-medium">Assessment</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Students</th>
                <th className="px-4 py-3 font-medium">Saved</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      {r.title}
                      {r.version > 1 && <span className="font-normal text-muted-foreground">(v{r.version})</span>}
                      <IdChip>#{r.id}</IdChip>
                      {r.isBaseline && <BaselineBadge />}
                    </div>
                    <div className={`mt-1 flex items-center gap-1 text-xs ${r.visibility === 'current' ? 'font-semibold text-green-700 dark:text-green-400' : 'text-muted-foreground'}`}>
                      {r.visibility === 'current' && <Eye size={12} />}
                      {VISIBILITY[r.visibility]}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={r.displayStatus} />
                    {statusLine(r) && <div className="mt-1 text-xs text-muted-foreground">{statusLine(r)}</div>}
                  </td>
                  <td className="px-4 py-4">{r.attempted > 0 ? `${r.attempted} attempted` : '—'}</td>
                  <td className="px-4 py-4">
                    <div>{r.savedByMe ? 'You' : r.savedBy.name}</div>
                    <div className="text-xs text-muted-foreground">{r.savedAt ? fmtIST(r.savedAt) : 'Not published yet'}</div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center justify-end gap-2">
                      {(r.attempted > 0 || r.displayStatus === 'published' || r.displayStatus === 'ended') && (
                        <Button size="sm" variant="outline" onClick={() => onSubmissions(r)}>
                          Submissions
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => onOpen(r)}>
                        Open
                      </Button>
                      {canEdit && (
                        <button
                          type="button"
                          aria-label={`Delete ${r.title}`}
                          title={r.canDelete ? 'Delete' : "A live assessment can't be deleted. End it first."}
                          disabled={!r.canDelete}
                          onClick={() => setToDelete(r)}
                          className="rounded-md p-1.5 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-red-500/10"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {toDelete && (
        <DeleteDialog
          row={toDelete}
          orgId={orgId}
          onClose={() => setToDelete(null)}
          onDone={() => {
            setToDelete(null);
            list.refetch();
            eligibility.refetch();
          }}
        />
      )}
    </div>
  );
}

/** p11. DELETE with { confirm: true }. Student attempts and grades are kept. */
function DeleteDialog({ row, orgId, onClose, onDone }: { row: ModuleAssessmentListItem; orgId?: number; onClose: () => void; onDone: () => void }) {
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { deleteAssessment, isLoading } = useDeleteAdaptiveAssessmentEval(orgId);

  const confirm = async () => {
    setError(null);
    const { data, error } = await deleteAssessment(row.id);
    if (error) {
      if (error.code === 'ASSESSMENT_NOT_FOUND') {
        toast({ description: `"${row.title}" was already deleted.` });
        return onDone();
      }
      setError(
        error.code === 'ASSESSMENT_LIVE_LOCKED'
          ? "It's live, so it can't be deleted. End it first, then delete it."
          : errorText(error)
      );
      return;
    }
    toast({
      title: `"${data.title}" was deleted`,
      description: data.attempted > 0 ? `${data.attempted} module grade${data.attempted === 1 ? ' was' : 's were'} kept.` : undefined,
      variant: 'success',
    });
    onDone();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !isLoading && onClose()}>
      <DialogContent className="max-w-[440px] text-left">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle size={20} className="text-red-600" /> Delete this adaptive assessment?
          </DialogTitle>
        </DialogHeader>
        <p className="m-0 text-sm text-muted-foreground">
          &quot;{row.title}&quot; will be removed for admins and students. It can&apos;t be undone.
        </p>
        {row.attempted > 0 && (
          <Notice tone="success">
            <b>
              {row.attempted} student{row.attempted === 1 ? '' : 's'} attempted it. Their module grades are kept.
            </b>{' '}
            Their attempts will show as &quot;Assessment deleted&quot; in reports.
          </Notice>
        )}
        <label className="flex items-start gap-2 border-t border-border pt-3 text-sm">
          <Checkbox checked={sure} onCheckedChange={(v) => setSure(!!v)} className="mt-0.5" />
          <span>
            I understand this assessment will be deleted
            {row.isBaseline && (
              <span className="block text-xs text-muted-foreground">This is the Baseline for this module. The Baseline tag goes with it.</span>
            )}
          </span>
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={!sure || isLoading}>
            {isLoading && <Loader2 size={14} className="mr-2 animate-spin" />}
            Delete assessment
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
