import type {
  ActiveTestSet,
  CodingTestPlan,
  TestCasesChannelMessage,
  TestCaseSizes,
  TestCaseStatus,
  TestFieldNote,
  TestSignature,
  UseActiveTestSetReturn,
  UseCodingExamplesReturn,
  UseLiveTestCaseEditReturn,
  UseOpenTestUploadSessionReturn,
} from '@/app/[admin]/hooks/hookType';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestionType = 'MCQ';

export interface Topic {
  id: string;
  name: string;
  availableQuestions?: {
    easy: number;
    medium: number;
    hard: number;
  };
}

export interface Domain {
  id: string;
  name: string;
  topics: Topic[];
}

export interface TopicSelection {
  topicId: string;
  difficulty: Difficulty;
  questionCount: number;
}

export interface AssessmentCriteria {
  id: string;
  domainId: string;
  topics: TopicSelection[];
  questionType: QuestionType;
}

export interface AssessmentConfig {
  name: string;
  description: string;
  criteria: AssessmentCriteria[];
}

export interface PreviousAssessment {
  id: string;
  name: string;
  domains: string[];
  difficulty: Difficulty;
  totalQuestions: number;
  dateTaken: string;
}

export interface MCQQuestion {
  id: string;
  questionText: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  domain: string;
  topic: string;
  difficulty: Difficulty;
}

export interface GeneratedQuestionSet {
  id: string;
  name: string;
  totalQuestions: number;
  difficultyBreakdown: {
    easy: number;
    medium: number;
    hard: number;
  };
  domainsCovered: string[];
  questions: MCQQuestion[];
  isPublished?: boolean;
  version?: number;
}

export interface SelectedAssessmentWithWeight {
  assessmentId: string;
  weightage: number;
}

export type WizardStep = 
  | 'configuration'
  | 'fetchingPrevious'
  | 'selectPrevious'
  | 'weightage'
  | 'generatingQuestions'
  | 'generatedSets'
  | 'reviewQuestions'
  | 'finalActions';




// AIQuestionCard
export interface Tag{
  tagName: string;
  id:number
  name: string;
}
export interface QuestionCardProps {
    questionId: string | number; 
    question: string
    options: { [key: string]: string }
    correctOption: number
    difficulty: string
    tagId: string | number;
    tags: Tag[];
    handleQuestionConfirm: (questionId: string | number, setDeleteModalOpen: (open: boolean) => void) => void
}

// BulkMcqForm
export type BulkMcqProps = {
    closeModal: () => void
    setStoreQuizData: (data: any) => void
    getAllQuizQuesiton: () => Promise<void>
}

// CheckboxAndDeleteCombo
export type CheckboxProps = React.InputHTMLAttributes<HTMLInputElement> & {
    checked: boolean
    onCheckedChange: (checked: boolean) => void
}


// chatTag
export interface newTopicDialogProps {
    newTopic: string
    handleNewTopicChange: (event: React.ChangeEvent<HTMLInputElement>) => void
    handleCreateTopic: () => void
}

// DropzoneforMcq
export interface DropzoneforMcqProps {
  className?: string
acceptedFiles?: string
  mcqSide: boolean
  mcqData: any // replace with actual type if known
  setMcqData: React.Dispatch<React.SetStateAction<any>>
}

// EditCodingQuestionForm
export type ParameterType = 'str' | 'int' | 'float' | 'arrayOfnum' | 'arrayOfStr' | 'bool' | 'jsonType';

export interface TestCaseInput {
  id: number | string;
  type: ParameterType;
  parameterType:any
  parameterValue: any;  
  value?: any; 
}
export interface Output {
  type: ParameterType;
  value: string;
}

export interface ExpectedOutput {
  parameterType: ParameterType;
  parameterValue: any;
}


export interface TestCases {
  id: number | string;
  inputs: TestCaseInput[];
   output: Output;
   expectedOutput: ExpectedOutput;

}

// EditMcqForm

export type QuizVariantOption = {
  optionText: string;
};

export type QuizVariant = {
  variantId?: number;
  id:string,
  questionText: string;
  selectedOption: number;
  options: QuizVariantOption[];
};

export type QuizDataType = {
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topics: number;
  variants: QuizVariant[];
};


export type OpenEndedQuestion = {
  id: number;
  question: string;
  questionDescription: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  tagId: number;
};





// EditQuizQuestion
export type RequestBodyType = {
    questions: {
        question: string
        options: { [key: number]: string }
        correctOption: number
        tagId: number
        difficulty: string
    }[]
}
export type QuizQuestions = {
  id: number;
  question: string;
  options: (string | undefined)[]
  correctOption: number;
  tagId: number;
  difficulty: 'Easy' | 'Medium' | 'Hard';
};
export type EditQuizQuestionProps = {
  setStoreQuizData: (data: QuizQuestions[]) => void;
  quizId: number;
};


// NewCodingProblem
export interface Tags{
  id: number;
  name: string;
  tagName: string;
}


export type InputType = 'int' | 'float' | 'str' | 'bool' | 'arrayOfStr' | 'arrayOfnum';

export interface NewCodingProblemFormProps {
  tags: Tags[]
  setIsDialogOpen: (open: boolean) => void;
  filteredCodingQuestions:any
  setCodingQuestions:any
  selectedOptions?: Record<string, any>;
  difficulty?: { label: string; value: string }[];
  offset?: number;
  position?: string;
}

// TestCaseNavigator
export interface TestCaseNavigatorProps {
  testCount: number;
  currentTest: number | null;
  getStatus: (testNumber: number) => TestCaseStatus;
  canOpen: (testNumber: number) => boolean;
  onOpen: (testNumber: number) => void;
  disabled: boolean;
}

// TestCaseEntryForm
export interface TestCaseEntryFormProps {
  /** Input names and types, in order. */
  inputs: Array<{ name: string; type: string }>;
  outputType: string;
  /** One value per input, then the expected output. */
  values: string[];
  fieldErrors: Record<number, string>;
  onChange: (fieldIndex: number, value: string) => void;
  /** Checks one value against its type and shows its message, before saving. */
  onCheck?: (fieldIndex: number, value: string) => void;
  disabled: boolean;
  /**
   * Optional note per field when the test cases are being replaced with new
   * inputs or types: 'prefilled' (old value filled in) or 'new' (needs a new
   * value; highlighted).
   */
  fieldNotes?: TestFieldNote[];
  /** Start of each field's id, so two forms on one screen never share ids. */
  idPrefix?: string;
}

// TestValueInput
export interface TestValueInputProps {
  id: string;
  /** The full value. Only its start is shown when it is very long. */
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  /** Checks the value against its type (shortly after it changes, and on blur). */
  onCheck?: (value: string) => void;
  disabled: boolean;
  /** True when the field has an error message. */
  invalid: boolean;
  /** Id of the field's error message, if any. */
  errorId?: string;
  className?: string;
}

// TestSizeMeters
export interface TestSizeMetersProps {
  sizes: TestCaseSizes;
}

// TestUploadLauncher
export interface TestUploadLauncherProps {
  /** The saved question that test cases are added to. */
  questionId: number;
  /**
   * Checks the test setup in the form (input names and types, output type,
   * number of test cases) and returns it, or null when it is invalid (the form
   * then shows the errors). It must answer straight away, without waiting.
   */
  getTestPlan: () => CodingTestPlan | null;
  /** Called once a session is open (new or resumed), so the form can lock the setup. */
  onSessionStarted: () => void;
  /** Called when the open session was discarded (here or in another tab), so the form can unlock the setup. */
  onSessionEnded: () => void;
  /** Called when the test-case tab says the test cases were published. */
  onPublished?: () => void;
  onClose: () => void;
}

// LiveTestCases (Test Cases tab of the edit dialog)
export interface LiveTestCasesProps {
  questionId: number;
  /** The question's live test cases (loaded by the edit form). */
  activeTestSet: UseActiveTestSetReturn;
  /** The question's open test session, if any (loaded by the edit form). */
  openTestSession: UseOpenTestUploadSessionReturn;
  /** The examples students see (loaded by the edit form). */
  examples: UseCodingExamplesReturn;
}

// CodingExamples (examples students see, in the create and edit dialogs)
export interface CodingExamplesProps {
  /** Inputs and output type of the published test cases; every example follows them. */
  signature: TestSignature;
  examples: UseCodingExamplesReturn;
  /** Why the examples cannot be changed right now, or null when they can. */
  lockedReason?: string | null;
}

// TestSetupEditor (change inputs and types from the edit dialog)
export interface TestSetupEditorProps {
  questionId: number;
  /** The live test cases, or null when the question has none yet. */
  activeSet: ActiveTestSet | null;
  /**
   * The examples students see. They use the current inputs, so a change of
   * inputs or types deletes them first (the server refuses the change while
   * they exist).
   */
  examples: UseCodingExamplesReturn;
  onCancel: () => void;
  /** Called after inputs were removed, or a test session was opened for the change. */
  onApplied: () => void;
  /** Called when the change was refused because the live test cases or the open session changed meanwhile. */
  onOutOfDate: () => void;
  /** Tells other tabs (the test-case page) that a session was opened. */
  postMessage: (type: TestCasesChannelMessage['type'], uploadId?: string) => void;
}

// AddMoreTestCases ("How many more test cases?" in the edit dialog)
export interface AddMoreTestCasesProps {
  questionId: number;
  /** The live test cases; the new ones are added after them, with the same inputs. */
  activeSet: ActiveTestSet;
  /** Why adding is not possible right now (shown under the button), or null when it is. */
  blockedReason: string | null;
  /** Called after a session was opened, so the open session shows. */
  onOpened: () => void;
  /** Called when the live test cases or the open session changed elsewhere. */
  onOutOfDate: () => void;
  /** Tells the other tabs of this question that a session was opened. */
  postMessage: (type: TestCasesChannelMessage['type'], uploadId?: string) => void;
}

// LiveTestCaseEditor
export interface LiveTestCaseEditorProps {
  /** Input names and types of the live test cases, in order. */
  inputs: Array<{ name: string; type: string }>;
  outputType: string;
  /** State and actions of the test case being edited. */
  edit: UseLiveTestCaseEditReturn;
}




// NewMcqForm
export interface NewMcqFormProps {
    tags: Tag[];
    closeModal: () => void;
    setStoreQuizData: (data: any) => void;
    getAllQuizQuesiton:any;
    setIsMcqModalOpen: (open: boolean) => void;
}

export type TransformedMCQ = {
    title: string;
    difficulty: string;
    tagId: number;
    content: string;
    isRandomOptions: boolean;
    variantMCQs: {
        question: string;
        options: Record<number, string>;
        correctOption: number;
    }[];
};


// NewMcqProblem
export type NewMcqProblemTag = {
    label: string
    value: string
    id: number
    name:string
    tagName: string
}

export type NewMcqRequestBodyType = {
    quizzes: {
        tagId: number
        difficulty: string
        variantMCQs: {
            question: string
            options: { 1: string; 2: string; 3: string; 4: string }
        }[]
    }[]
}



export interface NewMcqProblemFormProps {
  tags: NewMcqProblemTag [];
  closeModal: () => void;
  setStoreQuizData:any;
  getAllQuizQuesiton:any;
  setIsMcqModalOpen: (open: boolean) => void;
  setMcqType: (type: string) => void;
}



// NewOpenEndedQuestionForm
export interface NewOpenEndedQuestionFormProps {
  tags: Tags[];
  setIsDialogOpen: (value: boolean) => void;
  filteredOpenEndedQuestions:any;
  setOpenEndedQuestions: any;
  selectedOptions?: Record<string, any>; 
  difficulty?: string;
  offset?: number;
  position?: string;
  onQuestionCreated?: () => void;
}

export interface DialogBoxProps {
    show: boolean
    onClose: () => void
    title: string
    message: string
    quizQuestionId: number
}


export interface PreviewBoxQuizVariant {
  id: number | string
  question: string
}

export interface PreviewBoxQuizVariantData {
  quizVariants: PreviewBoxQuizVariant[]
  difficulty: string
  tagName: string
}



// PreviewCodeBlock
export interface MyEditorProps {
    question: string
}



export type PreviewMcqProps = {
    quizQuestionId: number
    tags?: Tags[]
    assesmentSide?: boolean
    tagId?: number
}


// PreviewOpenEnded

export interface OpenEndedQuestions {
    id: number
    difficulty: string
    question: string
    tagId: number
    marks: number
    usage: number
}

export type Question = OpenEndedQuestions

export type OpenEndedQuestionProps = {
    question:any
    tag?: Tags[]
}