import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { useGetTopicListEval } from '@/hooks/adaptiveAssessmentEval/useGetTopicListEval';
import { useCreateTopicV2Eval } from '@/hooks/adaptiveAssessmentEval/useCreateTopicV2Eval';
import { Notice, errorText } from '@/components/adaptiveAssessment/evalUi';
import { TopicFields } from '../../../../../../resource/_components/NewMcqProblemForm';

const EMPTY = { topic: '', topicMode: 'existing' as 'existing' | 'custom', customTopic: '', customTopicDesc: '' };

interface ManageTopicsDialogProps {
  orgId?: number;
  onClose: () => void;
  onCreated: () => void;
}

/** View and create topics with the AI MCQ form's own fields (GET and POST /topic). */
export function ManageTopicsDialog({ orgId, onClose, onCreated }: ManageTopicsDialogProps) {
  const topicsQ = useGetTopicListEval(orgId);
  const { createTopic, isLoading: creating } = useCreateTopicV2Eval(orgId);
  const [form, setForm] = useState(EMPTY);

  const create = async () => {
    const name = form.customTopic.trim();
    if (!name) {
      toast({ description: 'Enter a topic name.', variant: 'warning' });
      return;
    }
    const { data, error } = await createTopic({ name, description: form.customTopicDesc.trim() });
    if (error) {
      toast({ title: 'Topic creation failed', description: errorText(error), variant: 'error' });
      return;
    }
    toast({ title: 'Topic created', description: 'The topic was created successfully.', variant: 'success' });
    onCreated();
    await topicsQ.refetch();
    setForm({ ...EMPTY, topic: String(data.id) }); // back to the list, showing the new topic
  };

  return (
    <Dialog open onOpenChange={(v) => !v && !creating && onClose()}>
      <DialogContent className="max-w-2xl text-left">
        <DialogHeader>
          <DialogTitle>Manage Topics</DialogTitle>
        </DialogHeader>
        {topicsQ.error && (
          <Notice
            tone="error"
            action={
              <button type="button" onClick={() => topicsQ.refetch()} className="font-semibold text-primary hover:underline">
                Retry
              </button>
            }
          >
            Couldn&apos;t load topics. {errorText(topicsQ.error)}
          </Notice>
        )}
        <TopicFields
          form={form}
          patch={(p) => setForm((cur) => ({ ...cur, ...p }))}
          topics={topicsQ.data ?? []}
          isCreating={creating}
          onCreate={create}
        />
      </DialogContent>
    </Dialog>
  );
}
