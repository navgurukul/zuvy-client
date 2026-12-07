export interface TestCase {
  inputs: Record<string, unknown> | Array<{
    parameterName: string;
    parameterValue: unknown;
    parameterType: string;
  }>;
  expectedOutput: {
    parameterValue: unknown;
  };
}

export interface TestCasesSubmission {
  status: string;
  /** The linked test case; null once it was deleted, absent for hidden tests. */
  testCases?: TestCase | null;
  /** The input and expected output it was judged with (plain text; null for hidden tests and older results). */
  stdIn?: string | null;
  expectedOutput?: string | null;
  /** Set for hidden (uploaded) test cases. */
  hidden?: boolean;
  testSetId?: number | null;
  stdout?: string;
  stderr?: string;
  memory?: string;
  time?: string;
}

export interface CodingSubmissionData {
  status?: string;
  action?: string;
  message?: string;
  data?: {
    sourceCode: string;
    TestCasesSubmission: TestCasesSubmission[];
  };
}