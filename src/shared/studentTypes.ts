import type {
  AssignmentResource,
  AttendanceMarkStatus,
  ExecutionMode,
  ExerciseResultVisibility,
  ExerciseStatus,
  QuestionDifficulty,
  QuestionExecutionVerdict,
  QuestionTestCase,
  ResultPublicationMode,
  SupportedProgrammingLanguage,
} from './facultyTypes';
import type { AcademicTerm, KpiMetric, UserPreferences, UserRole } from './types';

export interface StudentDashboardFullPayload {
  activeTerm: AcademicTerm;
  studentIdentity: {
    studentName: string;
    registerNumber: string;
    departmentName: string;
    departmentCode: string;
    batchName: string;
    yearLabel: string;
    sectionName: string;
    semesterLabel: string;
    attendancePct: number;
    cgpa: number;
    creditsEarned: number;
  };
  kpis: KpiMetric[];
  subjectPerformanceChart: Array<{
    subjectCode: string;
    attendancePct: number;
    internalScorePct: number;
  }>;
  enrolledCourses: Array<{
    subjectId: string;
    code: string;
    title: string;
    facultyName: string;
    credits: number;
    type: 'Core' | 'Elective' | 'Lab';
    attendancePct: number;
    attendanceStatus: 'Good Standing' | 'Watchlist';
  }>;
  upcomingExaminations: Array<{
    id: string;
    exerciseCode: string;
    title: string;
    subjectCode: string;
    scheduledFor: string;
    durationMinutes: number;
    attemptsUsed: number;
    attemptLimit: number;
    status: ExerciseStatus;
  }>;
  pendingAssignments: Array<{
    id: string;
    title: string;
    subjectCode: string;
    deadline: string;
    maxMarks: number;
    status: 'Pending' | 'Submitted' | 'Late' | 'Evaluated';
  }>;
  recentResults: Array<{
    id: string;
    title: string;
    subjectCode: string;
    scoreLabel: string;
    scorePct: number | null;
    executionStatus: string;
    publishedAt: string;
  }>;
}

export interface StudentLearningMaterial {
  id: string;
  title: string;
  kind: 'Lecture Notes' | 'Lab Manual' | 'Reference Deck' | 'Code Repository';
  url: string;
  uploadedBy: string;
  updatedAt: string;
}

export interface StudentSubjectItem {
  id: string;
  code: string;
  title: string;
  credits: number;
  type: 'Core' | 'Elective' | 'Lab';
  semesterNumber: number;
  facultyName: string;
  facultyDesignation: string;
  facultySpecialization: string;
  facultyEmail: string;
  scheduleLabel: string;
  roomNumber: string;
  syllabusOverview: string;
  materials: StudentLearningMaterial[];
}

export interface StudentSubjectsPayload {
  sectionLabel: string;
  semesterLabel: string;
  totalCredits: number;
  subjects: StudentSubjectItem[];
}

export type ProgrammingLanguageOption = SupportedProgrammingLanguage;

export interface ExecutionServiceStatusInfo {
  connected: boolean;
  mode: ExecutionMode;
  statusLabel: string;
}

export interface StudentExerciseQuestionPublic {
  id: string;
  title: string;
  topic: string;
  difficulty: QuestionDifficulty;
  problemStatement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  sampleTestCases: QuestionTestCase[];
  marks: number;
  timeLimitMs: number;
  memoryLimitMb: number;
  supportedLanguages: SupportedProgrammingLanguage[];
  hiddenTestCaseCount: number;
}

export interface StudentQuestionSubmissionView {
  questionId: string;
  questionTitle: string;
  language: SupportedProgrammingLanguage;
  verdict: QuestionExecutionVerdict;
  passedTestCases: number | null;
  totalTestCases: number | null;
  marksAwarded: number | null;
  maxMarks: number;
  compileError: string | null;
  runtimeError: string | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  executionMode: ExecutionMode;
}

export interface StudentExerciseSubmissionSummary {
  id: string;
  sessionId: string;
  attemptNumber: number;
  passedTestCases: number | null;
  totalTestCases: number | null;
  marksObtained: number | null;
  totalMarks: number;
  scorePct: number | null;
  executionStatus:
    | 'Accepted'
    | 'Partial'
    | 'Time Limit'
    | 'Runtime Error'
    | 'Compilation Error'
    | 'Demonstration Preview';
  executionMode: ExecutionMode;
  serviceConnected: boolean;
  autoSubmitted: boolean;
  languagesUsed: SupportedProgrammingLanguage[];
  submittedAt: string;
  resultsPublished: boolean;
  questionResults?: StudentQuestionSubmissionView[];
}

export interface StudentExerciseListItem {
  id: string;
  exerciseCode: string;
  title: string;
  subjectCode: string;
  subjectTitle: string;
  durationMinutes: number;
  attemptLimit: number;
  attemptsUsed: number;
  remainingAttempts: number;
  randomizeQuestions: boolean;
  totalMarks: number;
  questionCount: number;
  status: ExerciseStatus;
  startTime: string;
  endTime: string;
  scheduledFor: string;
  resultPublicationMode: ResultPublicationMode;
  eligible: boolean;
  eligibilityReason: string;
  hasActiveSession: boolean;
  latestSubmission: StudentExerciseSubmissionSummary | null;
  submissionHistory: StudentExerciseSubmissionSummary[];
}

export interface StudentExercisesPayload {
  exercises: StudentExerciseListItem[];
  executionService: ExecutionServiceStatusInfo;
}

export interface StudentExerciseValidationResult {
  eligible: boolean;
  reason: string;
  exercise: StudentExerciseListItem | null;
  instructions: string[];
  executionService: ExecutionServiceStatusInfo;
}

export interface StudentSavedAnswer {
  questionId: string;
  language: SupportedProgrammingLanguage;
  sourceCode: string;
  updatedAt: string;
}

export interface StudentExerciseSessionPayload {
  sessionId: string;
  exercise: StudentExerciseListItem;
  attemptNumber: number;
  startedAt: string;
  serverNow: string;
  expiresAt: string;
  remainingSeconds: number;
  resumed: boolean;
  instructions: string[];
  questions: StudentExerciseQuestionPublic[];
  savedAnswers: Record<string, StudentSavedAnswer>;
  executionService: ExecutionServiceStatusInfo;
}

export interface StudentSampleRunCaseResult {
  testCaseId: string;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
}

export interface StudentSampleRunResult {
  questionId: string;
  language: SupportedProgrammingLanguage;
  executionMode: ExecutionMode;
  serviceConnected: boolean;
  notice: string;
  verdict: QuestionExecutionVerdict;
  compileError: string | null;
  runtimeError: string | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  cases: StudentSampleRunCaseResult[];
}

export interface StudentAttendanceSessionRecord {
  id: string;
  date: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  topic: string;
  facultyName: string;
  status: AttendanceMarkStatus;
  remarks: string;
}

export interface StudentSubjectAttendanceSummary {
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  facultyName: string;
  totalSessions: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  odCount: number;
  leaveCount: number;
  attendancePct: number;
  standing: 'Good Standing' | 'Watchlist';
}

export interface StudentAttendancePayload {
  overallPct: number;
  minimumRequiredPct: number;
  eligibilityStatus: 'Eligible' | 'Watchlist';
  counts: {
    total: number;
    present: number;
    absent: number;
    late: number;
    od: number;
    leave: number;
  };
  subjectSummaries: StudentSubjectAttendanceSummary[];
  records: StudentAttendanceSessionRecord[];
}

export interface StudentPublishedExamResult {
  exerciseId: string;
  exerciseCode: string;
  title: string;
  subjectCode: string;
  subjectTitle: string;
  publishedAt: string;
  visibility: ExerciseResultVisibility;
  attemptNumber: number;
  executionStatus:
    | 'Accepted'
    | 'Partial'
    | 'Time Limit'
    | 'Runtime Error'
    | 'Compilation Error'
    | 'Demonstration Preview';
  executionMode: ExecutionMode;
  autoSubmitted: boolean;
  marksObtained: number | null;
  totalMarks: number;
  scorePct: number | null;
  passedTestCases: number | null;
  totalTestCases: number | null;
  submittedAt: string;
  facultyRemarks: string;
  questionResults?: StudentQuestionSubmissionView[];
}

export interface StudentSubjectMarkSummary {
  subjectCode: string;
  subjectTitle: string;
  credits: number;
  internalMarks: number;
  internalMax: number;
  labOrAssignmentMarks: number;
  labOrAssignmentMax: number;
  totalMarks: number;
  totalMax: number;
  percentage: number;
  gradeLetter: string;
}

export interface StudentHistoricalSemesterRecord {
  semesterLabel: string;
  academicYear: string;
  creditsEarned: number;
  sgpa: number;
  status: 'Archived';
}

export interface StudentResultsPayload {
  publishedExams: StudentPublishedExamResult[];
  subjectMarks: StudentSubjectMarkSummary[];
  historicalSemesters: StudentHistoricalSemesterRecord[];
  cgpa: number;
  creditsEarned: number;
}

export interface StudentAssignmentItem {
  id: string;
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  facultyName: string;
  description: string;
  deadline: string;
  maxMarks: number;
  assignmentStatus: 'Open' | 'Closed';
  resources: AssignmentResource[];
  submission: {
    id: string;
    status: 'Pending' | 'Submitted' | 'Late' | 'Evaluated';
    submittedAt: string | null;
    artifactUrl: string;
    artifactLabel: string;
    marksAwarded: number | null;
    feedback: string;
    evaluatedAt: string | null;
  };
}

export interface StudentAssignmentsPayload {
  sectionLabel: string;
  assignments: StudentAssignmentItem[];
}

export interface StudentProfilePayload {
  personalInfo: {
    fullName: string;
    email: string;
    phone: string;
    guardianPhone: string;
    avatarUrl: string;
    status: 'Active' | 'Inactive';
  };
  academicInfo: {
    registerNumber: string;
    collegeName: string;
    departmentName: string;
    departmentCode: string;
    batchName: string;
    yearLabel: string;
    semesterLabel: string;
    sectionName: string;
    admissionMode: string;
    enrolledOn: string;
    cgpa: number;
    creditsEarned: number;
    attendancePct: number;
  };
  accountInfo: {
    userId: string;
    role: UserRole;
    designation: string;
    preferences: UserPreferences;
    editableFields: string[];
    lockedOfficialFields: string[];
  };
}
