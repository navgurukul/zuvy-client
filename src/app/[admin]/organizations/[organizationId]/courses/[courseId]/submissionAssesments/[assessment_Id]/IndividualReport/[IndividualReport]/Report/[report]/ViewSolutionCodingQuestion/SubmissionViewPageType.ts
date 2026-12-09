import { JSX } from "react";

// page.tsx
export type CodingSubmissionData = {
    data: {
        questionDetail: {
            title: string;
            description:string;
            difficulty?:string
            constraints?: string;
        };
    };
};


export type BootcampData = {
    name: string;
};


export type ProctoringData = {
    user: {
        name: string;
    };
};


// TestCase
export type Parameter = {
  parameterType: string;
  parameterValue: any;
};
export type TestCase = {
    inputs: Parameter;
    output: string;
    stderr:string
    status: string;
    memory?: number; 
    time?: number;
    stdout:string
  /** The linked test case; null once it was deleted, absent for hidden tests. */
  testCases?: {
    map(arg0: (testCase: TestCase, index: number) => JSX.Element): import("react").ReactNode;
    inputs: any;
    expectedOutput: {
      parameterType: string;
      parameterValue: any;
    };
  } | null;
  /** The input and expected output it was judged with (plain text; null for hidden tests and older results). */
  stdIn?: string | null;
  expectedOutput?: string | null;
  /** Set for hidden (uploaded) test cases. */
  hidden?: boolean;
  testSetId?: number | null;
};


export type QuestionDetail = {
    title: string;
    description: string;
    difficulty?: string;
    constraints?: string;
};

export type CodingSubmissionResponse = {
    data: {
        sourceCode: string;
        TestCasesSubmission: TestCase[];
        questionDetail: QuestionDetail;
    };
};


export interface InputPage{
    parameterValue:string
}