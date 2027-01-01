import { AssessmentSubmissions } from "../organizations/[organizationId]/courses/[courseId]/(courseTabs)/submissions/components/courseSubmissionComponentType";
import { MentorAvailabilitySlot } from "@/hooks/useMentorAvailability";
import { VideoData } from "../organizations/[organizationId]/courses/[courseId]/(courseTabs)/submissions/components/courseSubmissionComponentType";
import type { TEST_CASES_MESSAGE_TYPES, TEST_UPLOAD_START_FROM } from "@/utils/adminConstants";

// useAllCourses
export interface coursePermissions {
  createCourse: boolean;
  viewCourse: boolean;
  editCourse: boolean;
  deleteCourse: boolean;
  viewContent: boolean;
  viewRolesAndPermissions: boolean;
};


// useAllUsers
export interface User {
  createdAt: any
  id: number
  roleId: number
  userId: number
  name: string
  email: string
  roleName: string
  isPoc?: boolean
  isZuvyPoc?: boolean
}

export interface UsersResponse {
  status: string
  message: string
  code: number
  data: User[]
  totalRows: number
  totalPages: number
  permissions?: {
    createUser: boolean
    viewUsers: boolean
    editUser: boolean
    deleteUser: boolean
  }
}


// useAssessmentDetailsOfQuiz
export interface QuizSubmissionData {
  id?: number;
  userId?: number;
  chosenOption?: number | null;
  attemptCount?: number;
  questionId?: number;
}

export interface QuizMcqDetail {
  id: number;
  quiz_id: number;
  assessmentOutsourseId: number;
  bootcampId: number;
  chapterId: number;
  correctOption: number;
  chosenOption: number;
  question: string;
  options: { [key: string]: string };
  variantId: string;
  createdAt: string;
  submissionsData: QuizSubmissionData;
}

export interface AssessmentDetailsOfQuizData {
  mcqs: QuizMcqDetail[];
}

export interface UseAssessmentDetailsOfQuizReturn {
  quizDetails: AssessmentDetailsOfQuizData | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}


// useAssignBatch
export interface AssignBatchParams {
  bootcampId?: string | number
  batchId?: string | number
  students?: { name: string; email: string }[]
}


// useAssignmentSubmissions
export interface UseAssignmentSubmissionsOptions {
  searchAssignment?: string
  enabled?: boolean
}

export interface UseAssignmentSubmissionsResult {
  assignmentData: any[]
  totalStudents: number
  loading: boolean
  error: Error | null
  refetch: () => void
}


// useAssignPermissions
export interface AssignPermissionsPayload {
  resourceId: number
  roleId: number
  orgId: number
  permissions: Record<string | number, boolean>
}

export interface AssignPermissionsResponse<T = any> {
  status?: string
  message?: string
  code?: number
  data?: T
}


// useAssignUserRole
export interface AssignUserRolePayload {
  userId: number
  roleId: number
  orgId: number
}

export interface AssignUserRoleResponse {
  status?: string
  message?: string
  code?: number
  data?: any
}


// useBatchList
export type BatchListItem = {
  id: number | string
  name: string
}

export type BatchPermissions = {
  createBatch: boolean
  deleteBatch: boolean
  editBatch: boolean
  viewBatch: boolean
}


// useBatchReassign
export interface BatchReassignParams {
  userId?: string | number
  selectedValue?: string | number
  bootcampId?: string | number
}


// useBootcampAssessments
export interface BootcampAssessmentsResponse {
  totalStudents: number
  [moduleKey: string]: AssessmentSubmissions[] | number
}

export interface UseBootcampAssessmentsParams {
  courseId: string | number
  searchTerm?: string
}

export interface UseBootcampAssessmentsReturn {
  assessments: BootcampAssessmentsResponse | null
  loading: boolean
  error: string | null
  fetchAssessments: () => Promise<void>
  refetch: () => Promise<void>
}


// useBootcampDelete.tsx
export interface UseBootcampDeleteReturn {
  deleteBootcamp: (bootcampId: string) => Promise<void>
  isDeleting: boolean
  error: string | null
}


// useBootcampSettings.tsx
export interface BootcampSettingsData {
  type: string;
  isModuleLocked: boolean;
  isChapterLocked: boolean;
  mentorshipEnabled: boolean;
  leaderboardEnabled: boolean;
  viewMentorship: boolean;
}

export interface UseBootcampSettingsReturn {
  bootcampSettings: BootcampSettingsData | null;
  loading: boolean;
  error: string | null;
  updateError: string | null; // Add this
  updateSettings: (settings: BootcampSettingsData) => Promise<void>;
  refetch: () => Promise<void>;
}


// useChapterStudents
export interface UseChapterStudentsOptions {
  searchStudent?: string
  limit?: number | string
  offset?: number | string
  batchId?: string
  orderBy?: string
  orderDirection?: 'asc' | 'desc'
}


// useClassAnalytics
export interface ClassAnalyticsParams {
  classId: string | number
}


// useCodingQuesions
export interface UseCodingQuestionsProps {
  orgId: number | string
  selectedTopics?: Array<{ id?: number; value?: string }>
  selectedDifficulties?: string[]
  searchTerm?: string
  offset?: number
  position?: string | number
  initialFetch?: boolean
}


// useCompleteMentorSlotSession
export interface CompleteSessionResponse {
  message?: string
  completedAt?: string
  sessionLifecycleState?: string
  [key: string]: unknown
}


// useCreateClass
export type CreateClassData = {
  title: string
  batchId: number
  secondBatchId: number | null
  moduleId: number
  description?: string
  startDateTime: string
  endDateTime: string
  timeZone: string
  isZoomMeet: boolean
}

export type CreateClassResponse = {
  status?: string
  message?: string
  data?: any
}


// useCreateCodingQuestion
// The question is created with its details only. Test cases are added later
// through an upload session, so they are not part of this request.
/**
 * The question details saved from the Details tab, as the create and update
 * requests expect them. Test cases are never part of these details.
 */
export interface CodingQuestionDetails {
  title: string;
  description: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tagId: number;
  constraints: string;
}

export interface CreateCodingQuestionData {
  title: string;
  description: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tagId: number;
  constraints: string;
  createdAt: string;
  updatedAt: string;
  content: Record<string, unknown>;
}

/** The saved question returned under `data` by the create request. */
export interface CreatedCodingQuestion {
  id: number;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tagId: number;
}

/**
 * The test setup chosen with the question details. It is sent later, when the
 * test upload session is opened for the created question.
 */
export interface CodingTestPlan {
  inputs: Array<{ name: string; type: string }>;
  output: string;
  testCount: number;
}

export interface UseCreateCodingQuestionReturn {
  /** Resolves to the created question, or null if the request failed. */
  createQuestion: (data: CreateCodingQuestionData) => Promise<CreatedCodingQuestion | null>;
  loading: boolean;
  error: string | null;
}


// Test upload sessions (useOpenTestUpload, useOpenTestUploadSession)

/** Body of an error from the test upload APIs. */
export interface TestUploadApiError {
  message: string;
  /** Stable code to switch on, e.g. UPLOAD_IN_PROGRESS (see TEST_UPLOAD_ERROR_CODES). */
  errorCode?: string;
  details?: Record<string, unknown>;
}

/** One file saved in a session, e.g. "01.in". */
export interface TestUploadFileMeta {
  sha256: string;
  bytes: number;
  preview: string;
  uploadedAt?: string;
  warnings?: string[];
}

/** An upload session, as returned when it is created or loaded. */
export interface TestUploadSession {
  uploadId: string;
  /** Only present when the session is loaded, not when it is first created. */
  status?: 'open' | 'expired' | 'committed';
  /** The live test version the session started from (null for a new question). */
  baseVersion: number | null;
  expiresAt: string;
  signature: { inputs: Array<{ name: string; type: string }>; output: string };
  /** The final number of test cases planned for this session. */
  testCount: number;
  /** How many test cases have at least one file saved. Only present when loaded. */
  testsUploaded?: number;
  /** Saved files by name, e.g. { "01.in": {...}, "01.out": {...} }. */
  files: Record<string, TestUploadFileMeta>;
}

export interface OpenTestUploadRequest extends CodingTestPlan {
  baseVersion: number | null;
  /** true discards the question's open session and starts a new one. Send only after the admin confirms. */
  replaceOpen?: boolean;
  /** 'active' copies the live test cases into the session; 'empty' starts with none (see TEST_UPLOAD_START_FROM). */
  startFrom?: (typeof TEST_UPLOAD_START_FROM)[keyof typeof TEST_UPLOAD_START_FROM];
}

/** What happened when we tried to open a session. */
export type OpenTestUploadResult =
  | { status: 'opened'; session: TestUploadSession }
  /** Another session is already open for this question; it is returned so the admin can resume or replace it. */
  | { status: 'in-progress'; openSession: TestUploadSession }
  | { status: 'failed'; error: TestUploadApiError };

export interface UseOpenTestUploadReturn {
  openTestUpload: (questionId: number, request: OpenTestUploadRequest) => Promise<OpenTestUploadResult>;
  loading: boolean;
}

export interface UseOpenTestUploadSessionReturn {
  /** The question's open session, or null when there is none. */
  session: TestUploadSession | null;
  /** True only while the page shows the full loading state (not during a silent refetch). */
  loading: boolean;
  error: TestUploadApiError | null;
  /**
   * Reloads the session and resolves to it. Pass `{ silent: true }` to refresh
   * in the background without showing the loading state.
   */
  refetch: (options?: { silent?: boolean }) => Promise<TestUploadSession | null>;
}

/** Result of reading one saved file: its full text, or the API error. */
export type ReadTestFileResult =
  | { text: string; error?: undefined }
  | { text?: undefined; error: TestUploadApiError };

export interface UseTestUploadFilesReturn {
  /** Saves one file (e.g. "01.in") in the session. Resolves to null on success, or the API error. */
  uploadTestFile: (uploadId: string, fileName: string, text: string) => Promise<TestUploadApiError | null>;
  /** Reads the full text of a file saved in the session. */
  readTestFile: (uploadId: string, fileName: string) => Promise<ReadTestFileResult>;
}

/** What the commit returns: the new live version and its test names (01, 02, ...). */
export interface TestUploadCommitResult {
  version: number;
  testSetId: number;
  previousVersion: number | null;
  testCount: number;
  totalBytes: number;
  tests: Array<{ name: string; inBytes: number; outBytes: number }>;
}

export type CommitTestUploadResult =
  | { result: TestUploadCommitResult; error?: undefined }
  | { result?: undefined; error: TestUploadApiError };

export interface UseCommitTestUploadReturn {
  /** Publishes every test case in the session together. Safe to retry: a repeated commit returns the same version. */
  commitTestUpload: (uploadId: string, baseVersion: number | null) => Promise<CommitTestUploadResult>;
  committing: boolean;
}

export interface UseTestUploadExpiryReturn {
  /** True once the session's expiry time has passed. */
  isExpired: boolean;
  /** True in the last hour before expiry. */
  isExpiringSoon: boolean;
}

/**
 * State of one test case on the entry page:
 * - 'saved': both files are saved in the session.
 * - 'changed': saved, but edited on this page since then (must be saved again).
 * - 'unsaved': not saved yet.
 */
export type TestCaseStatus = 'saved' | 'changed' | 'unsaved';

/** Sizes in UTF-8 bytes, checked against TEST_CASE_SIZE_LIMITS. */
export interface TestCaseSizes {
  /** The `.in` file of the test case being edited, line breaks included. */
  inBytes: number;
  /** The `.out` file of the test case being edited. */
  outBytes: number;
  /** Every test case together, with this one as it is now. */
  totalBytes: number;
}

export interface UseTestCaseEntryReturn {
  /** The test case being edited, or null when every test case is saved. */
  currentTest: number | null;
  /** Sizes of the current test case and of all test cases, for the size meters. */
  sizes: TestCaseSizes;
  /** Values of the current test case: one per input, then the expected output. */
  currentValues: string[];
  /** Data type of each value in `currentValues`. */
  fieldTypes: string[];
  /** Messages for invalid fields, keyed by field index. */
  fieldErrors: Record<number, string>;
  /** Message shown above the form when saving or loading fails. */
  saveError: string | null;
  savedCount: number;
  saving: boolean;
  loadingTest: boolean;
  /** True when typed values would be lost by closing the tab. */
  hasUnsavedChanges: boolean;
  /** True when a saved test case was edited and must be saved again before publishing. */
  hasChangedTests: boolean;
  /**
   * Keeps the values on this page for the next session. Call it just before
   * starting a new session (for example after this one expired), so the admin
   * only has to save them again instead of typing them again.
   */
  keepValuesForNextSession: () => Promise<void>;
  getStatus: (testNumber: number) => TestCaseStatus;
  /** Going back is always allowed; going ahead only after every earlier test case is saved. */
  canOpen: (testNumber: number) => boolean;
  openTest: (testNumber: number) => void;
  updateValue: (fieldIndex: number, value: string) => void;
  /** Checks one value against its type and shows or clears its message (an empty value is only reported on save). */
  checkValue: (fieldIndex: number, value: string) => void;
  saveCurrentTest: () => void;
}

/** A message sent between tabs on the test-cases BroadcastChannel. */
export interface TestCasesChannelMessage {
  type: (typeof TEST_CASES_MESSAGE_TYPES)[keyof typeof TEST_CASES_MESSAGE_TYPES];
  /** Tabs ignore messages about other questions. */
  questionId: number;
  uploadId?: string;
  /** Identifies the sender, so a tab can ignore its own messages. */
  senderId?: string;
}

// Live (published) test cases: useActiveTestSet, useDeleteActiveTest,
// useAbandonTestUpload, useLiveTestCaseEdit

/** One live test case with short previews of its two files. */
export interface ActiveTestCase {
  /** "01", "02", ... Names always run in order with no gaps. */
  name: string;
  in: { bytes: number; preview: string };
  out: { bytes: number; preview: string };
}

/** The input names and types (in order) and the output type every test case of a question follows. */
export interface TestSignature {
  inputs: Array<{ name: string; type: string }>;
  output: string;
}

/** The live test set of a question, from `GET …/test-sets/active`. */
export interface ActiveTestSet {
  /** Goes up by one each time the live test cases change. Send it back with every change. */
  version: number;
  testSetId: number;
  createdAt: string;
  createdBy: number;
  signature: TestSignature;
  testCount: number;
  totalBytes: number;
  tests: ActiveTestCase[];
}

export interface UseActiveTestSetReturn {
  /** The live test set, or null when the question has no uploaded test cases. */
  activeSet: ActiveTestSet | null;
  /** True only during the first load (not during a silent refetch). */
  loading: boolean;
  error: TestUploadApiError | null;
  /** Reloads the live test set. Pass `{ silent: true }` to keep the current list on screen meanwhile. */
  refetch: (options?: { silent?: boolean }) => Promise<ActiveTestSet | null>;
  /** Reads the full text of one live file, e.g. "03.in". */
  readActiveFile: (fileName: string) => Promise<ReadTestFileResult>;
}

export type DeleteActiveTestResult =
  | { result: TestUploadCommitResult; error?: undefined }
  | { result?: undefined; error: TestUploadApiError };

export interface UseDeleteActiveTestReturn {
  /** Deletes one live test case. Later test cases move up one number. */
  deleteActiveTest: (testName: string, baseVersion: number) => Promise<DeleteActiveTestResult>;
  deleting: boolean;
}

export interface UseAbandonTestUploadReturn {
  /** Discards an open session. Live test cases are not changed. Resolves to null on success, or the API error. */
  abandonTestUpload: (uploadId: string) => Promise<TestUploadApiError | null>;
  abandoning: boolean;
}

// Changing the inputs and types of live test cases: useRemoveTestInputs,
// useReplacementPrefill, getTestSetupChange

/** One input row in the edit dialog's setup editor. */
export interface TestSetupInput {
  name: string;
  type: string;
  /** Its position in the live test cases, or null (or missing) for a new input. */
  from?: number | null;
}

/** What a new test setup means for the live test cases (see getTestSetupChange). */
export type TestSetupChange =
  | { kind: 'none' }
  | { kind: 'remove-inputs'; keep: Array<{ name: string; from: number }> }
  | { kind: 'add-tests' }
  | { kind: 'fewer-tests' }
  | { kind: 'start-empty' };

export type RemoveTestInputsResult =
  | { result: TestUploadCommitResult; error?: undefined }
  | { result?: undefined; error: TestUploadApiError };

export interface UseRemoveTestInputsReturn {
  /** Removes inputs from every live test case. `keep` lists the inputs to keep, in order, with their current positions. */
  removeTestInputs: (
    keep: Array<{ name: string; from: number }>,
    baseVersion: number
  ) => Promise<RemoveTestInputsResult>;
  removing: boolean;
}

/**
 * Where each field of a replacement test case starts:
 * - 'prefilled': its type did not change, so the old value is filled in.
 * - 'new': a new input or a changed type, so a new value is needed.
 * - null: no old test case to compare with (normal field).
 */
export type TestFieldNote = 'prefilled' | 'new' | null;

export interface UseReplacementPrefillReturn {
  /** False while the live test cases needed for prefilling are still loading. */
  ready: boolean;
  /** True when the open session replaces the live test cases with new inputs or types. */
  isReplacement: boolean;
  /** Notes for each field of one test case (its inputs, then the output). */
  getFieldNotes: (testNumber: number) => TestFieldNote[];
  /** Old values for one test case, with new or changed fields left empty. Null when there are none. */
  getPrefill: (testNumber: number) => Promise<string[] | null>;
}

export interface UseLiveTestCaseEditReturn {
  /** Name of the live test case being edited ("03"), or null when none is. */
  editingTest: string | null;
  /** One value per input, then the expected output. */
  values: string[];
  /** Sizes of the edited test case and of all live test cases with it, for the size meters. */
  sizes: TestCaseSizes;
  fieldErrors: Record<number, string>;
  /** Message shown above the fields when loading or saving fails. */
  error: string | null;
  loading: boolean;
  saving: boolean;
  startEdit: (testName: string) => void;
  cancelEdit: () => void;
  updateValue: (fieldIndex: number, value: string) => void;
  /** Checks one value against its type and shows or clears its message (an empty value is only reported on save). */
  checkValue: (fieldIndex: number, value: string) => void;
  /** Saves the change and makes it live straight away (a new version). */
  saveEdit: () => void;
}

// Examples students see: useCodingExamples

/**
 * One example, in the shape the update-question request uses for a question's
 * inline test cases. One-line values are text; JSON values are parsed.
 */
export interface InlineTestCase {
  /**
   * The saved row's id. Sent back on every save so the server keeps (or
   * updates) that row; a row left out is deleted. A new example has no id
   * until the server returns one.
   */
  id?: number;
  inputs: Array<{
    parameterName: string;
    parameterType: string;
    parameterValue: unknown;
  }>;
  expectedOutput: { parameterType: string; parameterValue: unknown };
}

export interface UseCodingExamplesReturn {
  /** The examples as last saved. */
  examples: InlineTestCase[];
  saving: boolean;
  /**
   * Saves the question's examples as `next`: examples with an id are kept (and
   * updated), examples without one are added, and saved examples left out are
   * deleted. Resolves to null when saved, or the error message. Shows no toasts.
   */
  saveExamples: (next: InlineTestCase[]) => Promise<string | null>;
}


// useCreateMentorSlot
export interface CreateMentorSlotPayload {
  slotStartDateTime: string
  slotEndDateTime: string
  durationMinutes: number
}

export type CreateMentorSlotApiResponse =
  | MentorAvailabilitySlot
  | { data: MentorAvailabilitySlot }
  | {
    data?: MentorAvailabilitySlot | MentorAvailabilitySlot[]
    slot?: MentorAvailabilitySlot
  }

export interface CreateMentorSlotResult {
  success: boolean
  slot: MentorAvailabilitySlot | null
  errorMessage?: string
  statusCode?: number
}


// useCreateModule
export type CreateModulePayload = {
  name: string
  description: string
  timeAlloted: number
}


// useCreateOpenEndedQuestion
export interface CreateOpenEndedQuestionData {
  question: string;
  tagId: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

export interface UseCreateOpenEndedQuestionReturn {
  createOpenEndedQuestion: (data: CreateOpenEndedQuestionData) => Promise<boolean>;
  loading: boolean;
  error: string | null;
}


// useCreateOrganization
export interface CreateOrganizationPayload {
  title: string
  displayName: string
  logoUrl: string
  pocName: string
  pocEmail: string
  isManagedByZuvy: boolean
  zuvyPocName: string | null
  zuvyPocEmail: string | null
}

export interface CreateOrganizationResponse {
  status: string
  message: string
  [key: string]: any
}


// useCreateTopic
export type CreateTopicPayload = {
  moduleId: number
  name: string
  description: string
}

export type CreateTopicResponse = {
  id?: number
  name?: string
  description?: string
  message?: string
  [key: string]: unknown
}


// useDeleteModule
export interface DeleteModuleParams {
  courseId: string | number
  moduleId: string | number
}


// useDeleteStudent
export interface DeleteStudentOptions {
  onSuccess?: (resData: any) => void
  onError?: (err: any) => void
}


// useDeleteUser
export type DeleteUserResponse = {
  message?: string
  [key: string]: unknown
}


// useEditCodingQuestion
export interface EditCodingQuestionData {
  title: string;
  description: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tagId: number;
  constraints: string;
  /**
   * Inline test cases of older questions. Leave it out to keep the question's
   * test cases as they are (always for questions with uploaded test cases).
   */
  testCases?: Array<{
    /**
     * The saved test case's id: the server updates that row. Leave it out for
     * a new test case (the server adds it). A saved test case left out of the
     * list is deleted.
     */
    id?: number;
    inputs: Array<{
      parameterType: string;
      parameterValue: any;
      parameterName: string;
    }>;
    expectedOutput: {
      parameterType: string;
      parameterValue: any;
    };
  } | null>;
  updatedAt: string;
  content: any;
}

export interface UseEditCodingQuestionReturn {
  editQuestion: (orgId: number, questionId: number | null, data: EditCodingQuestionData) => Promise<boolean>;
  loading: boolean;
  error: string | null;
}


// useEditQuizQuestions
export type EditQuizPayload = {
  id: number
  title: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  tagId: number
  content: string
  isRandomOptions: boolean
  variantMCQs: Array<{
    variantNumber: number
    question: string
    options: Record<number, string>
    correctOption: number
  }>
}


// useGenerateAiAssessment
export type GenerateAiAssessmentPayload = {
  bootcampId: number
  scope: 'domain'
  chapterId: number
  domainId: number
  title: string
  description: string
  audience: string
  totalNumberOfQuestions: number
}

export type AiAssessmentData = {
  id: number
  bootcampId: number
  scope: string
  domainId: number
  title: string
  description: string
  audience: string
  totalNumberOfQuestions: number
  totalQuestionsWithBuffer?: number
  startDatetime?: string | null
  endDatetime?: string | null
  publishedAt?: string | null
  createdAt?: string
  updatedAt?: string
  [key: string]: unknown
}

export type GenerateAiAssessmentResponse = {
  message: string
  data: AiAssessmentData
  totalAssignedStudents?: number
  [key: string]: unknown
}

export type MapQuestionsPayload = {
  aiAssessmentId: number
}

export type MapQuestionsResponse = {
  aiAssessmentId: number
  isBaseline: boolean
  setsCreated: number
  totalQuestionsPerSet: number
  commonPerSet: number
  uniquePerSet: number
  message?: string
  [key: string]: unknown
}

export type GenerateAndMapAssessmentResponse = {
  createResponse: GenerateAiAssessmentResponse
  mapResponse: MapQuestionsResponse
}

export type AiGenerationPhase =
  | 'idle'
  | 'creating-assessment'
  | 'mapping-questions'



// useGetAiAssessment
export type AiAssessmentSummary = {
  id: number
  bootcampId: number
  chapterId: number
  scope: string
  domainId: number
  title: string
  description: string
  audience: string
  totalNumberOfQuestions: number
  totalQuestionsWithBuffer?: number
  startDatetime: string | null
  endDatetime: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}


// useGetChapterDetails
export type ChapterDetailsParams = {
  chapterId: string | number
  bootcampId?: string | number
  moduleId?: string | number
  topicId?: string | number
}


// useGetMCQs
export interface QuizVariant {
  id: number;
  text: string;
}

export interface QuizData {
  id: number;
  question: string;
  difficulty: string;
  tagId: number;
  quizVariants: QuizVariant[];
}

export interface QuizApiResponse {
  data: QuizData[];
}

export interface Tag {
  id: number;
  tagName: string;
}

export interface Props {
  id: number;
  tags?: Tag[];
  assesmentSide?: boolean;
}


// useGetMentorProfile
export interface MentorProfileResponse {
  mentorProfileId: number
  mentorUserId: string
  organizationId: number
  mentorType: string
  timezone: string
  title: string
  bio: string
  expertise: string[]
  /** Skills from the fixed skill list (GET /mentors/skills), to pre-select the form */
  skills?: { id: number; name: string; slug: string }[]
  pastExperiences: string | null
  status: string
  isVerified: boolean
  acceptsNewMentees: boolean
  createdAt: string
  updatedAt: string
}

export interface ProfileCompletenessGate {
  isComplete: boolean
  missingFields: string[]
  completionPercentage: number
}


// useGetQuestionSets
export interface QuestionOption {
  [key: string]: string
}

export interface Question {
  position: number
  isCommon: boolean
  questionId: number
  question: string
  difficulty: 'easy' | 'medium' | 'hard'
  language: string
  options: QuestionOption
  correctOption: number
  levelId: string
  domainName: string
  topicName: string
  topicDescription: string
}

export interface QuestionSet {
  id: number
  setIndex: number
  label: string
  levelCode: string
  status: string
  questions: Question[]
}

export interface GetQuestionSetsResponse {
  aiAssessmentId: number
  bootcampId: number
  title: string
  description: string
  totalNumberOfQuestions: number
  scope: string
  publishedAt: string | null
  isPublished: boolean
  setCount: number
  sets: QuestionSet[]
}


// useLiveClassSubmissions
export interface UseLiveClassSubmissionsOptions {
  searchTerm?: string
  enabled?: boolean
}

export interface UseLiveClassSubmissionsResult {
  liveClassData: any[]
  totalStudents: number
  loading: boolean
  error: Error | null
  refetch: () => void
}


// useMarkMentorSlotAttendance
export interface MarkMentorAttendancePayload {
  joinedAt: string
  leftAt: string
}

export interface MarkAttendanceResponse {
  message?: string
  joinedAt?: string
  leftAt?: string
  durationAttended?: number
  [key: string]: unknown
}


// useMentorMetrics
export interface SessionMetrics {
  total: string | number
  upcoming: string | number
  /** Started and not ended yet (happening now) */
  ongoing?: string | number
  completed: string | number
  cancelled: string | number
  missed: string | number
  completionRate: string | number
  cancellationRate: string | number
}

export interface RatingMetrics {
  averageRating: string | number
  totalRatings: string | number
}

export interface UtilizationMetrics {
  totalSlots: string | number
  usedSlots: string | number
  utilizationRate: string | number
}

export interface MentorMetrics {
  sessions: SessionMetrics
  ratings: RatingMetrics
  utilization: UtilizationMetrics
}


// useMentorSlotDetails
export interface MentorSlotDetailsSlot {
  id: number
  slotStartDateTime: string
  slotEndDateTime?: string
  [key: string]: unknown
}

export interface MentorSlotDetailsBooking {
  id: number
  studentUserId: number
  status: string
  mentorFeedback?: {
    notes?: string | null
    areasOfImprovement?: string | null
  } | null
  mentorRating?: number | null
  mentorFeedbackSubmittedAt?: string | null
  mentorFeedbackLocked?: boolean | null
  studentRating?: number | null
  studentFeedback?: string | null
  studentFeedbackSubmittedAt?: string | null
  studentFeedbackLocked?: boolean | null
  cancelledAt?: string | null
  cancellationReason?: string | null
  cancelledBy?: string | null
  [key: string]: unknown
}

export interface MentorSlotDetailsData {
  slot: MentorSlotDetailsSlot | null
  bookings: MentorSlotDetailsBooking[]
}


// useMyMentorSlots
export interface MentorCreatedSlot {
  id: number
  mentorSlotManagementId: number
  slotStartDateTime: string
  slotEndDateTime: string
  durationMinutes: number
  maxCapacity: number
  currentBookedCount: number
  status: string
}

export interface MentorSlotMetrics {
  totalSlots: number
  available: number
  full: number
  completed: number
  closed: number
  hours: number
}


// useNotifications
export interface Notification {
  id: number
  type: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
}


// useOpenEndedQuestions
export interface UseOpenEndedQuestionsProps {
  orgId: number | string
  selectedTopics?: Array<{ id?: number; value?: string }>
  selectedDifficulties?: string[]
  searchTerm?: string
  offset?: number
  position?: string | number
  initialFetch?: boolean
}

export interface FetchedData {
  data: any[]
  totalRows?: number
  totalPages?: number
  error?: any
}


// useOpenEndedSolutionForStudents
export interface OpenEndedQuestionDetail {
  id: number;
  question: string;
  difficulty: string;
}

export interface OpenEndedSubmissionData {
  id: number;
  openEndedQuestionId: number;
  assessmentSubmissionId: number;
  answer: string;
  OpenEndedQuestion: OpenEndedQuestionDetail;
}

export interface UseOpenEndedSolutionForStudentsReturn {
  data: OpenEndedSubmissionData[] | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}


// useOverallAnalysis
export type OverallAnalysisStudent = {
  id?: number | string
  userId?: number | string
  name?: string
  email?: string
  overAllAttendance?: number | null
  numberOfAssessmentsAttempted?: number
  averageAssessmentPercentage?: number | null
  assessments?: unknown[]
  oneOnOneSessionsCompleted?: number
  profile?: unknown
}

export type OverallAnalysisPayload = {
  courseName?: string
  batchName?: string
  students?: OverallAnalysisStudent[]
}

export type UseOverallAnalysisArgs = {
  batchId?: number | string
  userId?: number | string
  auto?: boolean
}


// usePracticeProblemStatus
export interface UsePracticeProblemStatusOptions {
  bootcampId?: string | number
  chapterId?: string | number
  questionId?: string | number
  searchStudent?: string
  batchId?: string
  orderBy?: string
  orderDirection?: 'asc' | 'desc'
  enabled?: boolean
}

export interface UsePracticeProblemStatusResult {
  studentDetails: any[]
  totalStudentsCount: number
  totalSubmittedStudents: number
  loading: boolean
  error: Error | null
  refetch: () => void
  fetchStatus: (customParams?: Partial<UsePracticeProblemStatusOptions>) => Promise<any>
}


// usePracticeProblemSubmissions
export interface UsePracticeProblemSubmissionsOptions {
  searchPractiseProblem?: string
  enabled?: boolean
}

export interface UsePracticeProblemSubmissionsResult {
  trackingData: any[]
  totalStudents: number
  loading: boolean
  error: Error | null
  refetch: () => void
  fetchSubmissions: (searchQuery?: string) => Promise<any>
}


// useProjectSubmissions
export interface UseProjectSubmissionsOptions {
  searchProject?: string
  enabled?: boolean
}

export interface UseProjectSubmissionsResult {
  rawResponse: any
  bootcampModules: any[]
  totalStudents: number
  loading: boolean
  error: Error | null
  refetch: () => void
}


// useQuizQuestions
export interface UseQuizQuestionsProps {
  orgId: number | string
  selectedTopics?: Array<{ id?: number; value?: string }>
  selectedDifficulties?: string[]
  searchTerm?: string
  initialFetch?: boolean
}

export interface UseQuizQuestionsReturn {
  quizQuestions: any[]
  loading: boolean
  error: any
  fetchQuizQuestions: (opts?: {
    topics?: Array<{ id?: number; value?: string }>
    difficulties?: string[]
    search?: string
  }) => Promise<{ data: any[]; error?: any }>
  refetch: () => Promise<{ data: any[]; error?: any }>
}


// useRbacPermissions
export interface PermissionsResponse {
  status?: string
  message?: string
  code?: number
  data?: Array<{ id: number; name: string }>
}


// useRbacResources
export interface RbacResource {
  id: number
  title: string
  description: string
  permissions: string[]
  parentResourceId?: number | null
  parentId?: number | null
  isParent?: boolean
  parentGroupId?: number | null
  depth?: number
}

export interface RawRbacResource {
  id?: number
  name?: string
  title?: string
  description?: string
  permissions?: string[]
  actions?: string[]
  resource?: string
  resourceId?: number
  parentResourceId?: number | null
  parentId?: number | null
  isParent?: boolean
  children?: RawRbacResource[]
}

export interface RbacResourcesResponse {
  status?: string
  message?: string
  code?: number
  data?: RawRbacResource[]
}


// useRoles
export interface Role {
  id: number
  name: string
  description: string
}

export interface RolesResponse {
  status: string
  message: string
  code: number
  data: Role[]
}


// useStudentMentorFeedbacks
export interface StudentFeedbackEntry {
  id: number
  bookingId: number
  studentName?: string | null
  studentUserName?: string | null
  studentFullName?: string | null
  learnerName?: string | null
  rating?: number
  studentRating?: number
  /** The student's feedback text, as the backend sends it */
  studentFeedback?: string | null
  feedback?: string | null
  notes?: string | null
  createdAt?: string | null
  submittedAt?: string | null
  date?: string | null
}


// useSubmitMentorSlotFeedback
export interface MentorSessionFeedbackPayload {
  feedback: {
    notes: string
    areasOfImprovement: string
  }
  rating: number
}

export interface SubmitFeedbackResponse {
  message?: string
  feedbackLockedAt?: string
  rating?: number
  [key: string]: unknown
}


// useTrackingLog
export interface TrackingLogEntry {
  id: number
  orgId: number
  actorUserId: number
  actorName: string
  actorEmail: string
  permissionId: number
  resourceId: number
  action: string
  resourceType: string
  description: string
  createdAt: string
  status: string
  actorRoles: string[]
}

export interface TrackingLogPagination {
  offset: number
  limit: number
  total: number
}

export interface TrackingLogData {
  logs: TrackingLogEntry[]
  pagination: TrackingLogPagination
}

export interface TrackingLogResponse {
  success: boolean
  message: string
  data: TrackingLogData
}

export interface UseTrackingLogArgs {
  orgId?: number
  actorUserId?: number | string
  action?: string
  role?: string
  status?: string
  offset?: number
  limit?: number
  timeRange?: string
  search?: string
  initialFetch?: boolean
  updateState?: boolean
}

export interface UseTrackingLogReturn {
  trackingLogs: TrackingLogEntry[]
  loading: boolean
  error: unknown
  totalRows: number
  pagination: TrackingLogPagination
  refetch: (params?: Partial<UseTrackingLogArgs>) => Promise<void>
  fetchTrackingLog: (params?: Partial<UseTrackingLogArgs>) => Promise<TrackingLogEntry[]>
}

export interface TrackingLogFetchResult {
  logs: TrackingLogEntry[]
  pagination: {
    offset: number
    limit: number
    total: number
  }
}


// useUpdateOpenEndedQuestion
export type UpdateOpenEndedQuestionData = CreateOpenEndedQuestionData;

export interface UseUpdateOpenEndedQuestionReturn {
  updateOpenEndedQuestion: (questionId: number, data: UpdateOpenEndedQuestionData) => Promise<boolean>;
  loading: boolean;
  error: string | null;
}


// useUpdateStudent
export interface UpdateStudentPayload {
  email: string
  name: string
  status: string
  batchId: number
}

export interface UpdateStudentOptions {
  onSuccess?: (resData: any) => void
  onError?: (err: any) => void
}


// useVideoSubmissions
export interface UseVideoSubmissionsOptions {
  searchAssessment?: string
  enabled?: boolean
}

export interface UseVideoSubmissionsResult {
  videoData: VideoData | null
  loading: boolean
  error: Error | null
  refetch: () => void
}
