import type { AcademicTerm, KpiMetric } from './types';

export type QuestionDifficulty = 'Easy' | 'Medium' | 'Hard';
export type ExerciseStatus = 'Draft' | 'Published' | 'Closed';
export type ExerciseTargetMode = 'Sections' | 'SelectedStudents';
export type AttendanceMarkStatus = 'Present' | 'Absent' | 'Late' | 'OD' | 'Leave';

export interface FacultySectionSummary {
  sectionId: string;
  sectionName: string;
  yearLabel: string;
  batchName: string;
  semesterLabel: string;
  roomNumber: string;
  studentCount: number;
  capacity: number;
}

export interface FacultyAssignedSubjectAllocation {
  allocationKey: string; // e.g. "sub_cs302__sec_3a"
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  credits: number;
  type: 'Core' | 'Elective' | 'Lab';
  semesterNumber: number;
  sectionId: string;
  sectionName: string;
  yearLabel: string;
  batchName: string;
  roomNumber: string;
  enrolledCount: number;
  avgAttendancePct: number;
  scheduleLabel: string;
}

export interface FacultySubjectRequestItem {
  id: string;
  proposedCode: string;
  proposedTitle: string;
  credits: number;
  type: 'Core' | 'Elective' | 'Lab';
  academicYearId: string;
  yearLabel: string;
  semesterNumber: number;
  syllabusSummary: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedAt: string;
  dueLabel: string;
  reviewNotes?: string;
}

export interface FacultySubjectsPayload {
  allocations: FacultyAssignedSubjectAllocation[];
  assignedSections: FacultySectionSummary[];
  subjectRequests: FacultySubjectRequestItem[];
  academicYears: Array<{ id: string; label: string; semesterLabel: string }>;
}

export interface FacultyDashboardFullPayload {
  activeTerm: AcademicTerm;
  kpis: KpiMetric[];
  assignedSubjects: FacultyAssignedSubjectAllocation[];
  assignedSections: FacultySectionSummary[];
  upcomingExaminations: Array<{
    id: string;
    exerciseCode: string;
    title: string;
    subjectCode: string;
    targetSummary: string;
    durationMinutes: number;
    status: ExerciseStatus;
    scheduledFor: string;
  }>;
  pendingAssignments: Array<{
    id: string;
    title: string;
    subjectCode: string;
    sectionLabel: string;
    dueDate: string;
    submittedCount: number;
    totalStudents: number;
    pendingEvaluationCount: number;
  }>;
  attendanceSummary: {
    overallPct: number;
    totalSessionsConducted: number;
    belowThresholdStudents: number;
    weeklyTrend: Array<{
      week: string;
      attendancePct: number;
      submissionRatePct: number;
    }>;
  };
  recentStudentActivity: Array<{
    id: string;
    studentName: string;
    registerNumber: string;
    sectionLabel: string;
    activityType: 'Exercise Submission' | 'Assignment Upload' | 'Attendance Update';
    description: string;
    timestamp: string;
  }>;
}

export interface FacultyStudentItem {
  id: string;
  registerNumber: string;
  fullName: string;
  email: string;
  phone: string;
  guardianPhone: string;
  batchId: string;
  batchName: string;
  academicYearId: string;
  yearLabel: string;
  sectionId: string;
  sectionName: string;
  status: 'Active' | 'Inactive';
  attendancePct: number;
  cgpa: number;
  creditsEarned: number;
  enrolledOn: string;
}

export interface FacultyStudentAcademicRecord {
  student: FacultyStudentItem;
  subjectWiseMetrics: Array<{
    subjectCode: string;
    subjectTitle: string;
    attendancePct: number;
    assignmentsCompleted: number;
    assignmentsTotal: number;
    latestExerciseScorePct: number | null;
  }>;
  recentSubmissions: Array<{
    id: string;
    title: string;
    kind: 'Exercise' | 'Assignment';
    scoreLabel: string;
    submittedAt: string;
    status: string;
  }>;
}

export interface FacultyStudentsPayload {
  students: FacultyStudentItem[];
  assignedSections: FacultySectionSummary[];
}

export type SupportedProgrammingLanguage = 'C' | 'C++' | 'Java' | 'Python' | 'JavaScript';
export type ResultPublicationMode = 'total_only' | 'total_with_breakdown';
export type ExecutionMode = 'isolated_service' | 'demonstration';
export type QuestionExecutionVerdict =
  | 'Accepted'
  | 'Partial'
  | 'Wrong Answer'
  | 'Compilation Error'
  | 'Runtime Error'
  | 'Time Limit Exceeded'
  | 'Memory Limit Exceeded'
  | 'Demonstration Preview';

export interface QuestionTestCase {
  id: string;
  input: string;
  expectedOutput: string;
  explanation?: string;
}

export interface ProgrammingQuestion {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  topic: string;
  title: string;
  difficulty: QuestionDifficulty;
  problemStatement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  sampleTestCases: QuestionTestCase[];
  hiddenTestCases: QuestionTestCase[];
  marks: number;
  timeLimitMs: number;
  memoryLimitMb: number;
  supportedLanguages: SupportedProgrammingLanguage[];
  createdByFacultyId: string;
  updatedAt: string;
}

export interface ProgrammingExercise {
  id: string;
  exerciseCode: string;
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  questionIds: string[];
  targetMode: ExerciseTargetMode;
  targetSectionIds: string[];
  targetStudentIds: string[];
  targetSummary: string;
  durationMinutes: number;
  attemptLimit: number;
  randomizeQuestions: boolean;
  totalMarks: number;
  status: ExerciseStatus;
  startTime: string;
  endTime: string;
  scheduledFor: string;
  resultPublicationMode: ResultPublicationMode;
  createdAt: string;
}

export interface ExerciseResultVisibility {
  showScoreToStudents: boolean;
  showTestCaseBreakdown: boolean;
  showRankOnLeaderboard: boolean;
}

export interface QuestionExecutionOutcome {
  questionId: string;
  questionTitle: string;
  language: SupportedProgrammingLanguage;
  passedTestCases: number;
  totalTestCases: number;
  marksAwarded: number;
  maxMarks: number;
  verdict: QuestionExecutionVerdict;
  compileError: string | null;
  runtimeError: string | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  executionMode: ExecutionMode;
  sourceCode: string;
}

export interface ExerciseSubmissionRecord {
  id: string;
  sessionId: string;
  exerciseId: string;
  studentId: string;
  registerNumber: string;
  studentName: string;
  sectionId: string;
  sectionName: string;
  attemptNumber: number;
  passedTestCases: number;
  totalTestCases: number;
  marksObtained: number;
  totalMarks: number;
  scorePct: number;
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
  questionResults: QuestionExecutionOutcome[];
  submittedAt: string;
  evaluatedAt: string;
  facultyRemarks: string;
}

export interface FacultyExerciseResultSummary {
  exercise: ProgrammingExercise;
  publishedToStudents: boolean;
  publishedAt: string | null;
  visibility: ExerciseResultVisibility;
  submissions: ExerciseSubmissionRecord[];
}

export interface StudentAttendanceEntry {
  studentId: string;
  registerNumber: string;
  studentName: string;
  status: AttendanceMarkStatus;
  remarks: string;
}

export interface FacultyAttendanceSessionDetail {
  id: string;
  date: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  sectionId: string;
  sectionName: string;
  yearLabel: string;
  topic: string;
  entries: StudentAttendanceEntry[];
  summary: {
    total: number;
    present: number;
    absent: number;
    late: number;
    od: number;
    leave: number;
    attendancePct: number;
  };
  lastModifiedAt: string;
  lastModifiedBy: string;
}

export interface AttendanceAuditEntry {
  id: string;
  timestamp: string;
  date: string;
  subjectCode: string;
  sectionLabel: string;
  actorName: string;
  action: 'Session Recorded' | 'Register Edited';
  reason: string;
  changesSummary: string;
}

export interface FacultyAttendanceSummaryItem {
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  sectionId: string;
  sectionLabel: string;
  sessionsConducted: number;
  avgAttendancePct: number;
  studentsBelow75: number;
}

export interface FacultyAttendancePayload {
  allocations: FacultyAssignedSubjectAllocation[];
  activeSession: FacultyAttendanceSessionDetail | null;
  rosterDefaults: StudentAttendanceEntry[];
  summaries: FacultyAttendanceSummaryItem[];
  auditTrail: AttendanceAuditEntry[];
}

export interface AssignmentResource {
  id: string;
  label: string;
  url: string;
  type: 'PDF Specification' | 'Starter Repository' | 'Dataset' | 'Reference Link';
}

export interface AssignmentSubmissionItem {
  id: string;
  assignmentId: string;
  studentId: string;
  registerNumber: string;
  studentName: string;
  sectionName: string;
  submittedAt: string | null;
  artifactUrl: string;
  artifactLabel: string;
  status: 'Pending' | 'Submitted' | 'Late' | 'Evaluated';
  marksAwarded: number | null;
  feedback: string;
  evaluatedAt: string | null;
}

export interface FacultyAssignmentRecord {
  id: string;
  title: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  sectionId: string;
  sectionLabel: string;
  description: string;
  deadline: string;
  maxMarks: number;
  resources: AssignmentResource[];
  status: 'Open' | 'Closed';
  createdAt: string;
  submissions: AssignmentSubmissionItem[];
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  registerNumber: string;
  studentName: string;
  sectionId: string;
  sectionLabel: string;
  subjectCode: string;
  exercisesSolved: number;
  accuracyPct: number;
  totalPoints: number;
  maxPoints: number;
  streakCount: number;
}

export interface LeaderboardPayload {
  scopeLabel: string;
  entries: LeaderboardEntry[];
  availableSubjects: Array<{ code: string; title: string }>;
  availableSections: Array<{ id: string; label: string }>;
  availableExercises: Array<{
    id: string;
    exerciseCode: string;
    title: string;
    subjectCode: string;
  }>;
  currentUserStanding: {
    rank: number | null;
    totalPoints: number;
    maxPoints: number;
    accuracyPct: number;
    hiddenByVisibility: boolean;
  } | null;
}
