// Types for the redesigned Adaptive Assessment API on the eval server.
// Source: "Adaptive Assessment Redesign: Frontend API Guide" (4 December 2026).
// Dates come back as ISO 8601 strings in UTC. Send dates with their zone.

// ---------- Shared values ----------

export type Difficulty = "easy" | "medium" | "hard";
export type LevelCode = "A+" | "A" | "B" | "C" | "D" | "E";
export type DisplayStatus = "draft" | "scheduled" | "published" | "ended";
export type AssessmentVisibility = "current" | "hidden_newer_saved" | "ended" | "draft";
export type PoolStatus = "not_built" | "built" | "stale";
export type ChapterType = "quiz" | "coding_problem" | "assessment";
export type StudentCardState = "scheduled" | "open" | "in_progress" | "completed" | "ended";
export type SubmissionType = "manual" | "timer" | "violations";
export type SubmissionStatus = "not_started" | "in_progress" | "submitted";
export type GenerationStatus = "generating" | "completed" | "completed_with_gaps" | "failed";
export type ViolationType = "tab_change" | "copy_paste";
export type ViolationAction = "warning" | "auto_submitted";
export type BloomsLevel = "remember" | "understand" | "apply" | "analyze";

export interface DifficultyCounts {
    easy: number;
    medium: number;
    hard: number;
}

/** Options keyed "1" to "4". Send the chosen key back as a number. */
export type QuestionOptions = Record<string, string>;

export interface PersonRef {
    id: number;
    name: string;
}

export interface AssessmentRef {
    id: number;
    title: string;
}

export interface SetRef {
    id: number;
    /** null for a Baseline's one set */
    levelCode: LevelCode | null;
}

// ---------- Errors ----------

export type EvalErrorCode =
    | "VALIDATION_FAILED"
    | "NOT_SIGNED_IN"
    | "STAFF_ONLY"
    | "ORG_CONTEXT_REQUIRED"
    | "ORG_NOT_FOUND"
    | "ORG_MISMATCH"
    | "MODULE_NOT_FOUND"
    | "MODULE_NOT_ELIGIBLE"
    | "CHAPTER_NOT_IN_MODULE"
    | "ASSESSMENT_NOT_FOUND"
    | "ASSESSMENT_LIVE_LOCKED"
    | "TOPIC_NOT_FOUND"
    | "TOPIC_REPEATED"
    | "LEVEL_SIGNAL_INVALID"
    | "DISTRIBUTION_MISSING"
    | "DISTRIBUTION_TOTAL_MISMATCH"
    | "POOL_SHORT"
    | "POOL_MIX_MISMATCH"
    | "POOL_NOT_BUILT"
    | "SETTINGS_INVALID"
    | "SETTINGS_INCOMPLETE"
    | "SCHEDULE_START_REQUIRED"
    | "SCHEDULE_END_REQUIRED"
    | "SCHEDULE_END_INVALID"
    | "SCHEDULE_START_IN_PAST"
    | "SCHEDULE_END_IN_PAST"
    | "SCHEDULE_END_BEFORE_START"
    | "NOT_SCHEDULED"
    | "NOT_LIVE"
    | "CONFIRMATION_REQUIRED"
    | "BELOW_ASSESSMENT_MINIMUM"
    | "GENERATION_REQUEST_NOT_FOUND"
    | "GENERATION_NOT_FINISHED"
    | "GENERATION_NOT_FAILED"
    | "GENERATION_NO_GAPS"
    | "QUESTION_IN_USE"
    | "TOPIC_EXISTS"
    | "TOPIC_IN_USE"
    | "NOT_ENROLLED"
    | "ASSESSMENT_NOT_OPEN"
    | "ASSESSMENT_ENDED"
    | "ATTEMPT_NOT_FOUND"
    | "ATTEMPT_ALREADY_SUBMITTED"
    | "ATTEMPT_TIME_UP"
    | "ATTEMPT_NOT_SUBMITTED"
    | "QUESTION_NOT_IN_SET"
    | "REPLACE_NOT_SUPPORTED";

/** Every refusal from the server has this shape. Branch on `code`, never on `message`. */
export interface EvalApiError {
    statusCode: number | null;
    /** null when the request never reached the server (network error) */
    code: EvalErrorCode | (string & {}) | null;
    /** Written for a person; safe to show when the screen has nothing more specific */
    message: string;
    /** Different for each code, e.g. { shortages, totalShort } for POOL_SHORT */
    details: Record<string, any> | null;
}

/** What every action function returns, so callers can branch on the error right after `await`. */
export type EvalResult<T> =
    | { data: T; error: null }
    | { data: null; error: EvalApiError };

// ---------- Instructor: module list and eligibility ----------

export interface ModuleAssessmentListItem {
    id: number;
    title: string;
    /** Show "(v2)" when above 1 */
    version: number;
    isBaseline: boolean;
    status: string;
    /** Use this, not status */
    displayStatus: DisplayStatus;
    visibility: AssessmentVisibility;
    startDatetime: string | null;
    endDatetime: string | null;
    attempted: number;
    savedBy: PersonRef;
    savedByMe: boolean;
    savedAt: string | null;
    /** false while the assessment is live */
    canDelete: boolean;
    supersededBy: { id: number; savedBy: PersonRef; savedAt: string } | null;
}

export interface ModuleAssessmentList {
    moduleId: number;
    moduleName: string;
    /** Newest save first */
    assessments: ModuleAssessmentListItem[];
}

export interface EligibilityChapter {
    chapterId: number;
    title: string;
    type?: ChapterType;
    hasMcq?: boolean;
    hasCoding?: boolean;
    onlyOpenEnded?: boolean;
}

export interface EligibilityRequirement {
    key: "quiz_or_coding_chapter" | "assessment_with_mcq_or_coding";
    met: boolean;
    chapters: EligibilityChapter[];
}

export interface ModuleEligibility {
    moduleId: number;
    moduleName: string;
    eligible: boolean;
    requirements: EligibilityRequirement[];
    wouldBeBaseline: boolean;
}

// ---------- The assessment object (guide section 8.1) ----------

export interface DistributionRow extends DifficultyCounts {
    topicId: number;
    topicName: string;
}

export interface DistributionInput extends DifficultyCounts {
    topicId: number;
}

export interface LevelSignalEntry {
    chapterId: number;
    title: string;
    type: ChapterType;
    weightage: number;
}

export interface LevelSignalInput {
    chapterId: number;
    weightage: number;
}

export interface AssessmentPool {
    status: PoolStatus;
    builtAt: string | null;
    /** 6, or 1 for a Baseline */
    setCount: number;
    common: number;
    unique: number;
    mixPerSet: DifficultyCounts;
    /** A+ first. Empty until built */
    sets: SetRef[];
}

export interface ProctoringSettings {
    copyPaste: boolean;
    tabChange: boolean;
    /** 1 to 50. Required when either toggle is on */
    maxViolations: number | null;
}

export interface AssessmentSettings {
    passingPercentage: number | null;
    timeLimitMinutes: number | null;
    proctoring: ProctoringSettings;
}

export interface AssessmentSchedule {
    startDatetime: string | null;
    endDatetime: string | null;
}

export interface AdaptiveAssessment {
    id: number;
    bootcampId: number;
    moduleId: number;
    chapterId: number;
    title: string;
    objective: string;
    expectedOutcomes: string;
    questionsPerSet: number;
    isBaseline: boolean;
    status: string;
    displayStatus: DisplayStatus;
    /** true once live or ended: nothing can be edited */
    locked: boolean;
    /** 1 to 6: the furthest wizard step reached */
    wizardStep: number;
    topics: { topicId: number; topicName: string }[];
    distribution: DistributionRow[];
    /** Empty for a Baseline */
    levelSignal: LevelSignalEntry[];
    pool: AssessmentPool;
    settings: AssessmentSettings;
    schedule: AssessmentSchedule;
    visibility: AssessmentVisibility;
    savedBy: PersonRef;
    savedByMe: boolean;
    savedAt: string | null;
    /** For "28 new questions are now available." */
    questionsAddedSinceSave: number;
}

export interface CreateAdaptiveAssessmentBody {
    moduleId: number;
    /** The module's Adaptive Assessment chapter */
    chapterId: number;
    /** At most 255 characters */
    title: string;
    objective: string;
    expectedOutcomes: string;
    /** Whole number, 5 to 200 */
    questionsPerSet: number;
}

export type UpdateAssessmentDetailsBody = Partial<
    Pick<CreateAdaptiveAssessmentBody, "title" | "objective" | "expectedOutcomes" | "questionsPerSet">
>;

// ---------- Step 2: topics, level signal, distribution ----------

export interface TopicWithDifficultyEval {
    id: number;
    name: string;
    createdAt: string;
    total: number;
    difficultyLevel: DifficultyCounts;
}

export interface TopicsWithDifficultyQuery {
    search?: string;
    id?: number;
    limit?: number;
    offset?: number;
}

export interface GradedChapter {
    chapterId: number;
    title: string;
    type: ChapterType;
    order: number;
    selected: boolean;
    weightage: number;
}

export interface GradedChaptersResponse {
    /** Latest first */
    chapters: GradedChapter[];
}

export interface DistributionCell {
    perSet: number;
    needs: number;
    has: number;
    short: number;
}

export interface DistributionTopicCheck {
    topicId: number;
    topicName: string;
    perSet: number;
    status: "enough" | "short";
    short: number;
    cells: Record<Difficulty, DistributionCell>;
}

export interface DistributionShortage {
    topicId?: number;
    topicName: string;
    difficulty: Difficulty;
    needs: number;
    has: number;
    short: number;
}

export interface GenerationPrefillRow extends DifficultyCounts {
    topicId: number;
    topicName: string;
}

export interface DistributionCheck {
    sets: number;
    questionsPerSet: number;
    totalPerSet: number;
    totalMatches: boolean;
    common: number;
    unique: number;
    poolSize: number;
    mixPerSet: DifficultyCounts;
    topics: DistributionTopicCheck[];
    shortages: DistributionShortage[];
    totalShort: number;
    /** Enables "Generate Assessment" */
    canBuild: boolean;
    /** Locked minimums for the "Generate missing questions" dialog */
    generationPrefill: GenerationPrefillRow[];
}

export interface ProposeDistributionBody {
    topicIds: number[];
}

export interface ProposeDistributionResponse {
    distribution: DistributionRow[];
    check: DistributionCheck;
}

export interface CheckDistributionBody {
    distribution: DistributionInput[];
}

export interface SaveBlueprintBody {
    distribution: DistributionInput[];
    /** Leave out for a Baseline; required otherwise */
    levelSignal?: LevelSignalInput[];
}

export interface SaveBlueprintResponse {
    assessment: AdaptiveAssessment;
    check: DistributionCheck;
}

// ---------- Step 3: build pool ----------

export type BuildPoolStep =
    | { key: "common_picked"; done: boolean; count: number }
    | { key: "unique_assigned"; done: boolean; perSet: number }
    | { key: "mix_checked"; done: boolean; mixPerSet: DifficultyCounts };

export interface BuildPoolResponse {
    assessmentId: number;
    steps: BuildPoolStep[];
    sets: SetRef[];
}

// ---------- Step 4: review sets ----------

export interface SetQuestion {
    position: number;
    questionId: number;
    question: string;
    topicName: string;
    difficulty: Difficulty;
    options: QuestionOptions;
    correctOption: number;
    /** Text of the correct option */
    answer: string;
}

export interface AssessmentSetDetail extends SetRef {
    /** The same list in every set; empty for a Baseline */
    common: SetQuestion[];
    unique: SetQuestion[];
}

export interface AssessmentSetsResponse {
    summary: {
        sets: number;
        questionsPerSet: number;
        common: number;
        unique: number;
        mixPerSet: DifficultyCounts;
    };
    sets: AssessmentSetDetail[];
}

// ---------- Steps 5 and 6: settings, publish, schedule, delete ----------

export interface UpdateAssessmentSettingsBody {
    /** Whole number, 0 to 100 */
    passingPercentage: number;
    /** 1 to 1439 */
    timeLimitMinutes: number;
    /** Always send the object, with both toggles */
    proctoring: ProctoringSettings;
}

export type PublishAssessmentBody =
    | { mode: "now"; endDatetime?: string }
    | { mode: "schedule"; startDatetime: string; endDatetime: string }
    | { mode: "draft" };

export interface ChangeScheduleBody {
    startDatetime: string;
    endDatetime: string;
}

export interface DeleteAssessmentResponse {
    deleted: boolean;
    id: number;
    title: string;
    attempted: number;
    wasBaseline: boolean;
}

// ---------- Instructor reports ----------

export type GradeSource =
    | {
          type: "quiz" | "coding_problem" | "assessment";
          title: string;
          chapterId: number;
          percentage: number;
      }
    | {
          type: "adaptive_assessment";
          title: string;
          assessmentId: number;
          percentage: number;
          /** Show "[Assessment deleted]" */
          deleted: boolean;
      };

export interface ModuleGradeRow {
    studentId: number;
    name: string;
    email: string;
    /** null shows as "—" */
    grade: number | null;
    levelCode: LevelCode | null;
    noResults: boolean;
    gradedFrom: GradeSource[];
}

export interface ModuleGradesResponse {
    moduleId: number;
    moduleName: string;
    students: ModuleGradeRow[];
}

export interface SubmissionRow {
    studentId: number;
    name: string;
    email: string;
    status: SubmissionStatus;
    set: SetRef | null;
    score: number | null;
    totalQuestions: number | null;
    percentage: number | null;
    passed: boolean | null;
    startedAt: string | null;
    submittedAt: string | null;
    submissionType: SubmissionType | null;
    violationCount: number;
}

export interface AssessmentSubmissionsResponse {
    assessmentId: number;
    title: string;
    passingPercentage: number | null;
    submissions: SubmissionRow[];
}

export interface ViolationLogEntry {
    sequence: number;
    type: ViolationType;
    action: ViolationAction;
    occurredAt: string;
    limit: number;
}

export interface SubmissionDetail {
    student: { id: number; name: string; email: string };
    assessment: AssessmentRef;
    set: SetRef | null;
    status: SubmissionStatus;
    score: number | null;
    totalQuestions: number | null;
    percentage: number | null;
    passed: boolean | null;
    passingPercentage: number | null;
    startedAt: string | null;
    submittedAt: string | null;
    submissionType: SubmissionType | null;
    violationLimit: number | null;
    violations: ViolationLogEntry[];
}

// ---------- AI generation ----------

export interface GenerationTopicConfiguration {
    topicName: string;
    topicDescription: string;
    totalQuestions: number;
    /** Must add up to totalQuestions */
    questionCounts: DifficultyCounts;
    subtopics?: string[];
}

export interface GenerateQuestionsEvalBody {
    topicConfigurations: GenerationTopicConfiguration[];
    /** The total. At most 500 */
    numberOfQuestions: number;
    bloomsLevel: BloomsLevel;
    learningObjectives?: string;
    /** At most 8,000 characters */
    context?: string;
    /** Only when filling an assessment's shortage */
    sourceAssessmentId?: number;
}

export interface GenerationStartedResponse {
    message: string;
    totalJobs: number;
    jobIds: string[];
    generationRequestId: number;
    status: GenerationStatus;
    totalRequested: number;
}

export interface GenerationRequestSummary {
    id: number;
    status: GenerationStatus;
    startedFromAssessment: AssessmentRef | null;
    /** null while generating or with no assessment */
    shortageCovered: boolean | null;
    canDismiss: boolean;
    canRetry: boolean;
    retryOfId: number | null;
    createdAt: string;
    completedAt: string | null;
}

export interface CurrentGenerationRequestResponse {
    /** null when there is nothing to show */
    request: GenerationRequestSummary | null;
}

export interface GenerationGap {
    topicName: string;
    difficulty: Difficulty;
    requested: number;
    generated: number;
    missing: number;
}

export interface GenerationRequestDetail extends GenerationRequestSummary {
    totalRequested: number;
    totalGenerated: number;
    gaps: GenerationGap[];
    canGenerateRemaining: boolean;
    remainingShortage: { topicName: string; difficulty: Difficulty; short: number }[];
}

export interface DismissGenerationResponse {
    id: number;
    dismissed: boolean;
}

// ---------- Question Bank ----------

export interface BankQuestion {
    id: number;
    orgId: number;
    domainName: string | null;
    topicName: string;
    topicDescription: string | null;
    subtopics: string[] | null;
    learningObjectives: string | null;
    targetAudience: string | null;
    focusAreas: string | null;
    bloomsLevel: BloomsLevel | null;
    questionStyle: string | null;
    question: string;
    difficulty: Difficulty;
    language: string | null;
    options: QuestionOptions;
    correctOption: number;
    difficultyDistribution: DifficultyCounts | null;
    questionCounts: DifficultyCounts | null;
    levelId: number | null;
    generationRequestId: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface BankQuestionListItem extends BankQuestion {
    /** How many assessments hold the question */
    usage: number;
    /** From the signed-in person's latest generation */
    isNew: boolean;
    /** false greys out the bin */
    canDelete: boolean;
}

export interface QuestionBankQuery {
    page?: number;
    /** At most 100 */
    limit?: number;
    topicName?: string;
    difficulty?: Difficulty;
}

export interface QuestionBankResponse {
    data: BankQuestionListItem[];
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface DeleteQuestionResponse {
    id: number;
}

export interface QuestionNotDeleted {
    id: number;
    question: string;
    reason: "in_assessment" | "has_student_answers";
    usedIn: AssessmentRef[];
}

export interface BulkDeleteQuestionsBody {
    /** At most 100 */
    ids: number[];
}

export interface BulkDeleteQuestionsResponse {
    deleted: number[];
    notDeleted: QuestionNotDeleted[];
    notFound: number[];
}

// ---------- Topics ----------

export interface EvalTopic {
    id: number;
    orgId: number;
    name: string;
    description: string | null;
    subtopic: string[] | Record<string, string> | null;
    /** For the New tag */
    createdAt: string;
    updatedAt: string;
}

export interface CreateTopicEvalBody {
    name: string;
    description?: string;
    subtopic?: string[];
}

export type UpdateTopicEvalBody = Partial<CreateTopicEvalBody>;

export interface AddTopicSubtopicBody {
    subtopic: string;
}

export interface DeleteTopicResponse {
    id: number;
    deleted: boolean;
}

// ---------- Student ----------

export interface AttemptResult {
    score: number;
    totalQuestions: number;
    percentage: number;
    passed: boolean;
    passingPercentage: number;
    submittedAt: string;
    submissionType: SubmissionType;
}

export interface StudentAssessmentCard {
    assessmentId: number;
    title: string;
    state: StudentCardState;
    opensAt: string | null;
    /** null: no end */
    endsAt: string | null;
    questions: number;
    timeLimitMinutes: number;
    passingPercentage: number;
    proctoring: ProctoringSettings;
    attempt: {
        startedAt: string;
        deadlineAt: string;
        /** Use this for countdowns, not the device clock */
        secondsLeft: number;
        violationCount: number;
    } | null;
    result: AttemptResult | null;
}

/** `{ assessmentId: null }` when the module has nothing for students yet */
export type StudentAssessmentCardResponse = StudentAssessmentCard | { assessmentId: null };

export interface AttemptQuestion {
    questionId: number;
    /** For "Question 7 of 20" */
    position: number;
    question: string;
    options: QuestionOptions;
    selectedOption: number | null;
}

export interface StartAttemptResponse {
    assessmentId: number;
    title: string;
    endsAt: string | null;
    startedAt: string;
    deadlineAt: string;
    secondsLeft: number;
    violationCount: number;
    maxViolations: number | null;
    proctoring: { copyPaste: boolean; tabChange: boolean };
    /** In this student's own order. No correct answers */
    questions: AttemptQuestion[];
}

export interface SaveAnswerBody {
    /** null clears the answer */
    selectedOption: number | null;
}

export interface SaveAnswerResponse {
    saved: boolean;
    answered: number;
    secondsLeft: number;
}

export interface ReportViolationBody {
    type: ViolationType;
}

export interface ReportViolationResponse {
    count: number;
    limit: number;
    /** When true, stop the attempt and show the completed card */
    autoSubmitted: boolean;
    /** false: that kind is not tracked, or the attempt is already over */
    counted: boolean;
}

export interface SubmitAttemptBody {
    answers?: { questionId: number; selectedOption: number | null }[];
}

export type SubmitAttemptResponse = AttemptResult;

export interface ReviewQuestion extends AttemptQuestion {
    /** null while answersVisible is false */
    correctOption: number | null;
    /** null while answersVisible is false. Never read null as wrong */
    isCorrect: boolean | null;
}

export interface AttemptReview extends AttemptResult {
    assessmentId: number;
    title: string;
    /** false while the assessment is still open: correct answers are held back */
    answersVisible: boolean;
    questions: ReviewQuestion[];
}

export interface QuestionExplanation {
    questionId: number;
    /** Plain text; names the correct option */
    explanation: string;
    /** false when the server generated it for this request, which is slower */
    cached: boolean;
}

export interface StudentModuleGrade {
    moduleId: number;
    /** null when nothing is graded yet */
    grade: number | null;
    sources: string[];
    assessmentRemoved: boolean;
}
