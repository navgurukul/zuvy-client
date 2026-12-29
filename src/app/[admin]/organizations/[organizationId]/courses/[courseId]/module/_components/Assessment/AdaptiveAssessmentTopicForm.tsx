'use client'

import React from 'react'
import AssessmentBuilder from '../AdaptiveAssessmentEval/AssessmentBuilder'

export type AdaptiveAssessmentTopicPayload = any;

interface AdaptiveAssessmentTopicFormProps {
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	onSave?: (payload: AdaptiveAssessmentTopicPayload) => void;
	moduleId: number;
	bootcampId: number;
	chapterData?: any;
	content?: any;
	fetchChapterContent?: any;
	courseId?: any;
	canEdit?: boolean;
	chapterId?: number;
	topicId?: number;
}

export default function AdaptiveAssessmentTopicForm({ moduleId, chapterId, canEdit }: AdaptiveAssessmentTopicFormProps) {
	return (
		<div className="h-full">
			<AssessmentBuilder moduleId={moduleId} chapterId={chapterId} canEdit={canEdit} />
		</div>
	)
}
