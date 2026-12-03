import crypto from 'node:crypto';
import type {
  AssignmentResource,
  AttendanceAuditEntry,
  AttendanceMarkStatus,
  ExerciseResultVisibility,
  ExerciseStatus,
  ExerciseSubmissionRecord,
  FacultyAssignedSubjectAllocation,
  FacultyAssignmentRecord,
  FacultyAttendancePayload,
  FacultyAttendanceSessionDetail,
  FacultyAttendanceSummaryItem,
  FacultyDashboardFullPayload,
  FacultyExerciseResultSummary,
  FacultySectionSummary,
  FacultyStudentAcademicRecord,
  FacultyStudentItem,
  FacultySubjectRequestItem,
  FacultySubjectsPayload,
  LeaderboardEntry,
  LeaderboardPayload,
  ProgrammingExercise,
  ProgrammingQuestion,
  ResultPublicationMode,
  StudentAttendanceEntry,
} from '../src/shared/facultyTypes';
import type { ApprovalRequestRecord, StudentRecord } from '../src/shared/hodTypes';
import type { UserProfile } from '../src/shared/types';
import {
  buildVisibilityFromPublicationMode,
  formatScheduleWindowLabel,
  SUPPORTED_LANGUAGES,
  validateExerciseSchedule,
} from '../src/utils/examHelpers';
import {
  canFacultyAccessSection,
  canFacultyAccessSubject,
  canFacultyAccessSubjectSection,
  computeAttendanceSummary,
  computeExerciseTotalMarks,
  generateUniqueExerciseCode,
  makeSubjectSectionKey,
  resolveFacultyPermissions,
  type ResolvedFacultyScope,
} from '../src/utils/facultyHelpers';
import {
  computeSectionStudentCounts,
  generateNextRegisterNumber,
} from '../src/utils/hodHelpers';
import { ACTIVE_TERM } from './data';
import {
  hodAcademicYears,
  hodApprovals,
  hodAttendanceSessions,
  hodBatches,
  hodFaculty,
  hodSections,
  hodStudents,
  hodSubjects,
  recordAuditEntry,
} from './hodStore';

export class FacultyPermissionError extends Error {
  statusCode: number;
  errorCode: string;

  constructor(message: string, statusCode = 403, errorCode = 'FORBIDDEN') {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export function getFacultyScope(user: Pick<UserProfile, 'employeeOrRollCode'>): ResolvedFacultyScope {
  return resolveFacultyPermissions(
    user.employeeOrRollCode,
    hodFaculty,
    hodSubjects,
    hodSections,
  );
}

export function assertSubjectAccess(scope: ResolvedFacultyScope, subjectId: string): void {
  if (!canFacultyAccessSubject(scope, subjectId)) {
    throw new FacultyPermissionError(
      'You do not have permission to access or modify this subject.',
      403,
      'SUBJECT_FORBIDDEN',
    );
  }
}

export function assertSectionAccess(scope: ResolvedFacultyScope, sectionId: string): void {
  if (!canFacultyAccessSection(scope, sectionId)) {
    throw new FacultyPermissionError(
      'You do not have permission to access students or records outside your assigned sections.',
      403,
      'SECTION_FORBIDDEN',
    );
  }
}

export function assertSubjectSectionAccess(
  scope: ResolvedFacultyScope,
  subjectId: string,
  sectionId: string,
): void {
  if (!canFacultyAccessSubjectSection(scope, subjectId, sectionId)) {
    throw new FacultyPermissionError(
      'Access denied: you are not assigned to this subject and section combination.',
      403,
      'ALLOCATION_FORBIDDEN',
    );
  }
}

function formatSectionSummary(secId: string, counts: Record<string, number>): FacultySectionSummary | null {
  const sec = hodSections.find((s) => s.id === secId);
  if (!sec) return null;
  const year = hodAcademicYears.find((y) => y.id === sec.academicYearId);
  const batch = hodBatches.find((b) => b.id === sec.batchId);
  return {
    sectionId: sec.id,
    sectionName: sec.name,
    yearLabel: year?.label ?? 'Year III',
    batchName: batch?.name ?? 'Batch 2023–2027',
    semesterLabel: year?.semesterLabel ?? 'Semester V',
    roomNumber: sec.roomNumber,
    studentCount: counts[sec.id] ?? 0,
    capacity: sec.capacity,
  };
}

function mapStudentItem(student: StudentRecord): FacultyStudentItem {
  const batch = hodBatches.find((b) => b.id === student.batchId);
  const year = hodAcademicYears.find((y) => y.id === student.academicYearId);
  const section = hodSections.find((s) => s.id === student.sectionId);
  return {
    id: student.id,
    registerNumber: student.registerNumber,
    fullName: student.fullName,
    email: student.email,
    phone: student.phone,
    guardianPhone: student.guardianPhone,
    batchId: student.batchId,
    batchName: batch?.name ?? '—',
    academicYearId: student.academicYearId,
    yearLabel: year?.label ?? '—',
    sectionId: student.sectionId,
    sectionName: section?.name ?? '—',
    status: student.status,
    attendancePct: student.attendancePct,
    cgpa: student.cgpa,
    creditsEarned: student.creditsEarned,
    enrolledOn: student.enrolledOn,
  };
}

// ---------- Seeded Programming Questions ----------
export const facultyQuestions: ProgrammingQuestion[] = [
  {
    id: 'q_cs302_01',
    subjectId: 'sub_cs302',
    subjectCode: 'CS302',
    subjectTitle: 'Data Structures & Algorithms',
    topic: 'Trees & BST',
    title: 'Validate Binary Search Tree & Inorder Range Sum',
    difficulty: 'Medium',
    problemStatement:
      'Given a level-order representation of a binary tree with N integers (-1 represents null), verify whether it satisfies strict BST ordering and return the sum of keys within [L, R].',
    inputFormat:
      'Line 1: Integer N. Line 2: N space-separated integers. Line 3: Two integers L and R.',
    outputFormat: 'Print YES <sum> if valid BST, otherwise NO 0.',
    constraints: '1 <= N <= 10^4, -10^5 <= node.val <= 10^5',
    sampleTestCases: [
      {
        id: 'tc_s1',
        input: '7\n10 5 15 3 7 -1 18\n7 15',
        expectedOutput: 'YES 32',
        explanation: 'Nodes 7, 10, and 15 fall inside [7, 15], summing to 32.',
      },
    ],
    hiddenTestCases: [
      {
        id: 'tc_h1',
        input: '5\n5 1 4 -1 -1\n1 5',
        expectedOutput: 'NO 0',
      },
      {
        id: 'tc_h2',
        input: '3\n8 4 12\n4 12',
        expectedOutput: 'YES 24',
      },
    ],
    marks: 25,
    timeLimitMs: 1500,
    memoryLimitMb: 256,
    supportedLanguages: ['C', 'C++', 'Java', 'Python', 'JavaScript'],
    createdByFacultyId: 'fac_01',
    updatedAt: '2026-11-28T10:00:00Z',
  },
  {
    id: 'q_cs302_02',
    subjectId: 'sub_cs302',
    subjectCode: 'CS302',
    subjectTitle: 'Data Structures & Algorithms',
    topic: 'Graphs & BFS',
    title: 'Shortest Unweighted Path with Blocked Checkpoints',
    difficulty: 'Hard',
    problemStatement:
      'Find the shortest path distance from source node S to target node T in an undirected graph of V vertices while avoiding blocked checkpoint nodes.',
    inputFormat:
      'Line 1: V E. Next E lines: edges u v. Next line: K blocked count + K nodes. Last line: S T.',
    outputFormat: 'Single integer representing minimum edges, or -1 if unreachable.',
    constraints: '2 <= V <= 5*10^4, 0 <= E <= 10^5',
    sampleTestCases: [
      {
        id: 'tc_s2',
        input: '5 5\n0 1\n1 2\n0 3\n3 4\n4 2\n1 1\n0 2',
        expectedOutput: '3',
        explanation: 'Node 1 is blocked, so shortest route is 0 -> 3 -> 4 -> 2.',
      },
    ],
    hiddenTestCases: [
      {
        id: 'tc_h3',
        input: '4 2\n0 1\n2 3\n0\n0 3',
        expectedOutput: '-1',
      },
    ],
    marks: 35,
    timeLimitMs: 2000,
    memoryLimitMb: 512,
    supportedLanguages: ['C', 'C++', 'Java', 'Python', 'JavaScript'],
    createdByFacultyId: 'fac_01',
    updatedAt: '2026-11-29T14:20:00Z',
  },
  {
    id: 'q_cs304_01',
    subjectId: 'sub_cs304',
    subjectCode: 'CS304',
    subjectTitle: 'Database Management Systems',
    topic: 'Indexing & Partition Ranking',
    title: 'Department Top-K Attendance Partition Engine',
    difficulty: 'Easy',
    problemStatement:
      'Given N student attendance records (section_code, reg_no, attendance_pct) and an integer K, output the top K students per section ordered by attendance_pct descending, breaking ties by reg_no ascending.',
    inputFormat: 'Line 1: N K. Next N lines: section_code reg_no attendance_pct.',
    outputFormat: 'For each section sorted alphabetically, print top K reg_no and attendance_pct.',
    constraints: '1 <= N <= 5000, 1 <= K <= 50',
    sampleTestCases: [
      {
        id: 'tc_s3',
        input: '3 2\nA 24CSE1042 91.2\nA 23CSE1015 94.0\nA 23CSE1008 88.5',
        expectedOutput: '23CSE1015 94.0\n24CSE1042 91.2',
      },
    ],
    hiddenTestCases: [
      {
        id: 'tc_h4',
        input: '2 1\nA 23CSE1012 88.5\nA 23CSE1008 88.5',
        expectedOutput: '23CSE1008 88.5',
      },
    ],
    marks: 20,
    timeLimitMs: 1000,
    memoryLimitMb: 128,
    supportedLanguages: ['C', 'C++', 'Java', 'Python', 'JavaScript'],
    createdByFacultyId: 'fac_01',
    updatedAt: '2026-11-30T09:15:00Z',
  },
  {
    id: 'q_cs511_01',
    subjectId: 'sub_cs511',
    subjectCode: 'CS511',
    subjectTitle: 'Operating Systems & Systems Programming Lab',
    topic: 'CPU Scheduling',
    title: 'Round-Robin Turnaround & Waiting Time Simulator',
    difficulty: 'Medium',
    problemStatement:
      'Simulate non-preemptive quantum-based Round Robin CPU scheduling given arrival times, burst durations, and time quantum Q. Output average waiting and turnaround times.',
    inputFormat: 'Line 1: N Q. Next N lines: pid arrival_time burst_time.',
    outputFormat: 'Two space-separated floats rounded to 2 decimal places.',
    constraints: '1 <= N <= 200, 1 <= Q <= 20',
    sampleTestCases: [
      {
        id: 'tc_s4',
        input: '3 2\nP1 0 5\nP2 1 3\nP3 2 1',
        expectedOutput: '4.33 7.33',
      },
    ],
    hiddenTestCases: [
      {
        id: 'tc_h5',
        input: '2 4\nP1 0 4\nP2 0 4',
        expectedOutput: '2.00 6.00',
      },
    ],
    marks: 25,
    timeLimitMs: 1500,
    memoryLimitMb: 256,
    supportedLanguages: ['C', 'C++', 'Java', 'Python'],
    createdByFacultyId: 'fac_01',
    updatedAt: '2026-12-01T11:30:00Z',
  },
  {
    id: 'q_cs402_locked',
    subjectId: 'sub_cs402',
    subjectCode: 'CS402',
    subjectTitle: 'Distributed Systems & Microservices',
    topic: 'Consensus',
    title: 'Raft Term Election Safety Check',
    difficulty: 'Hard',
    problemStatement: 'Verify Raft log matching invariant across term snapshots.',
    inputFormat: 'Log index and term pairs.',
    outputFormat: 'VALID or CONFLICT',
    constraints: 'N <= 1000',
    sampleTestCases: [{ id: 'tc_s5', input: '1 1', expectedOutput: 'VALID' }],
    hiddenTestCases: [{ id: 'tc_h6', input: '2 2', expectedOutput: 'VALID' }],
    marks: 30,
    timeLimitMs: 2000,
    memoryLimitMb: 256,
    supportedLanguages: ['C++', 'Java', 'Python'],
    createdByFacultyId: 'fac_02',
    updatedAt: '2026-11-25T10:00:00Z',
  },
];

// ---------- Seeded Exercises ----------
export const facultyExercises: ProgrammingExercise[] = [
  {
    id: 'ex_cs302_02',
    exerciseCode: 'EX-CS302-48F1',
    title: 'Trees & Graph Traversal Timed Lab #2',
    subjectId: 'sub_cs302',
    subjectCode: 'CS302',
    subjectTitle: 'Data Structures & Algorithms',
    questionIds: ['q_cs302_01', 'q_cs302_02'],
    targetMode: 'Sections',
    targetSectionIds: ['sec_3a', 'sec_3b'],
    targetStudentIds: [],
    targetSummary: 'Year III · Section A, Section B',
    durationMinutes: 60,
    attemptLimit: 2,
    randomizeQuestions: true,
    totalMarks: 60,
    status: 'Published',
    startTime: '2026-12-01T09:00:00Z',
    endTime: '2026-12-20T18:00:00Z',
    scheduledFor: '2026-12-01 09:00 – 2026-12-20 18:00 UTC',
    resultPublicationMode: 'total_with_breakdown',
    createdAt: '2026-11-29T16:00:00Z',
  },
  {
    id: 'ex_cs304_01',
    exerciseCode: 'EX-CS304-7C2D',
    title: 'Database Partition & Top-K Indexing Quiz',
    subjectId: 'sub_cs304',
    subjectCode: 'CS304',
    subjectTitle: 'Database Management Systems',
    questionIds: ['q_cs304_01'],
    targetMode: 'Sections',
    targetSectionIds: ['sec_3a', 'sec_3b'],
    targetStudentIds: [],
    targetSummary: 'Year III · Section A, Section B',
    durationMinutes: 45,
    attemptLimit: 1,
    randomizeQuestions: false,
    totalMarks: 20,
    status: 'Closed',
    startTime: '2026-11-26T08:00:00Z',
    endTime: '2026-11-26T18:00:00Z',
    scheduledFor: '2026-11-26 08:00 – 2026-11-26 18:00 UTC',
    resultPublicationMode: 'total_only',
    createdAt: '2026-11-22T09:30:00Z',
  },
  {
    id: 'ex_cs511_01',
    exerciseCode: 'EX-CS511-9B14',
    title: 'CPU Scheduling Algorithm Practice Lab',
    subjectId: 'sub_cs511',
    subjectCode: 'CS511',
    subjectTitle: 'Operating Systems & Systems Programming Lab',
    questionIds: ['q_cs511_01'],
    targetMode: 'SelectedStudents',
    targetSectionIds: [],
    targetStudentIds: ['stu_01', 'stu_02', 'stu_03'],
    targetSummary: '3 Selected Students (Section A)',
    durationMinutes: 50,
    attemptLimit: 3,
    randomizeQuestions: false,
    totalMarks: 25,
    status: 'Draft',
    startTime: '2026-12-08T09:00:00Z',
    endTime: '2026-12-18T18:00:00Z',
    scheduledFor: '2026-12-08 09:00 – 2026-12-18 18:00 UTC',
    resultPublicationMode: 'total_with_breakdown',
    createdAt: '2026-12-01T14:00:00Z',
  },
];

// ---------- Seeded Exercise Result Settings & Submissions ----------
export const exerciseResultsMeta = new Map<
  string,
  {
    publishedToStudents: boolean;
    publishedAt: string | null;
    visibility: ExerciseResultVisibility;
  }
>([
  [
    'ex_cs302_02',
    {
      publishedToStudents: false,
      publishedAt: null,
      visibility: {
        showScoreToStudents: true,
        showTestCaseBreakdown: true,
        showRankOnLeaderboard: true,
      },
    },
  ],
  [
    'ex_cs304_01',
    {
      publishedToStudents: true,
      publishedAt: '2026-11-27T17:15:00Z',
      visibility: {
        showScoreToStudents: true,
        showTestCaseBreakdown: false,
        showRankOnLeaderboard: true,
      },
    },
  ],
  [
    'ex_cs511_01',
    {
      publishedToStudents: false,
      publishedAt: null,
      visibility: {
        showScoreToStudents: true,
        showTestCaseBreakdown: true,
        showRankOnLeaderboard: false,
      },
    },
  ],
]);

export const exerciseSubmissions: ExerciseSubmissionRecord[] = [
  {
    id: 'subm_ex_01',
    sessionId: 'sess_seed_01',
    exerciseId: 'ex_cs302_02',
    studentId: 'stu_03',
    registerNumber: '23CSE1015',
    studentName: 'Ananya Deshmukh',
    sectionId: 'sec_3a',
    sectionName: 'Section A',
    attemptNumber: 1,
    passedTestCases: 5,
    totalTestCases: 5,
    marksObtained: 58,
    totalMarks: 60,
    scorePct: 96.7,
    executionStatus: 'Accepted',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: false,
    languagesUsed: ['C++'],
    questionResults: [
      {
        questionId: 'q_cs302_01',
        questionTitle: 'Validate Binary Search Tree & Inorder Range Sum',
        language: 'C++',
        passedTestCases: 3,
        totalTestCases: 3,
        marksAwarded: 25,
        maxMarks: 25,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 42,
        memoryUsedKb: 3120,
        executionMode: 'demonstration',
        sourceCode: '// Seeded C++ BST solution',
      },
      {
        questionId: 'q_cs302_02',
        questionTitle: 'Shortest Unweighted Path with Blocked Checkpoints',
        language: 'C++',
        passedTestCases: 2,
        totalTestCases: 2,
        marksAwarded: 33,
        maxMarks: 35,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 85,
        memoryUsedKb: 4860,
        executionMode: 'demonstration',
        sourceCode: '// Seeded C++ BFS checkpoint solution',
      },
    ],
    submittedAt: '2026-12-02T09:18:00Z',
    evaluatedAt: '2026-12-02T09:18:10Z',
    facultyRemarks: 'Optimal O(V+E) BFS implementation and clean BST bounds check.',
  },
  {
    id: 'subm_ex_02',
    sessionId: 'sess_seed_02',
    exerciseId: 'ex_cs302_02',
    studentId: 'stu_01',
    registerNumber: '24CSE1042',
    studentName: 'Maya Chen',
    sectionId: 'sec_3a',
    sectionName: 'Section A',
    attemptNumber: 1,
    passedTestCases: 5,
    totalTestCases: 5,
    marksObtained: 55,
    totalMarks: 60,
    scorePct: 91.7,
    executionStatus: 'Accepted',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: false,
    languagesUsed: ['Python', 'Java'],
    questionResults: [
      {
        questionId: 'q_cs302_01',
        questionTitle: 'Validate Binary Search Tree & Inorder Range Sum',
        language: 'Python',
        passedTestCases: 3,
        totalTestCases: 3,
        marksAwarded: 25,
        maxMarks: 25,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 112,
        memoryUsedKb: 9420,
        executionMode: 'demonstration',
        sourceCode: '# Seeded Python BST solution',
      },
      {
        questionId: 'q_cs302_02',
        questionTitle: 'Shortest Unweighted Path with Blocked Checkpoints',
        language: 'Java',
        passedTestCases: 2,
        totalTestCases: 2,
        marksAwarded: 30,
        maxMarks: 35,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 148,
        memoryUsedKb: 21400,
        executionMode: 'demonstration',
        sourceCode: '// Seeded Java BFS checkpoint solution',
      },
    ],
    submittedAt: '2026-12-02T09:24:00Z',
    evaluatedAt: '2026-12-02T09:24:08Z',
    facultyRemarks: 'All public and hidden cases passed cleanly.',
  },
  {
    id: 'subm_ex_03',
    sessionId: 'sess_seed_03',
    exerciseId: 'ex_cs302_02',
    studentId: 'stu_02',
    registerNumber: '23CSE1008',
    studentName: 'Liam O’Connor',
    sectionId: 'sec_3a',
    sectionName: 'Section A',
    attemptNumber: 2,
    passedTestCases: 4,
    totalTestCases: 5,
    marksObtained: 47,
    totalMarks: 60,
    scorePct: 78.3,
    executionStatus: 'Partial',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: false,
    languagesUsed: ['Java'],
    questionResults: [
      {
        questionId: 'q_cs302_01',
        questionTitle: 'Validate Binary Search Tree & Inorder Range Sum',
        language: 'Java',
        passedTestCases: 3,
        totalTestCases: 3,
        marksAwarded: 25,
        maxMarks: 25,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 95,
        memoryUsedKb: 18500,
        executionMode: 'demonstration',
        sourceCode: '// Seeded Java BST solution',
      },
      {
        questionId: 'q_cs302_02',
        questionTitle: 'Shortest Unweighted Path with Blocked Checkpoints',
        language: 'Java',
        passedTestCases: 1,
        totalTestCases: 2,
        marksAwarded: 22,
        maxMarks: 35,
        verdict: 'Partial',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 160,
        memoryUsedKb: 22100,
        executionMode: 'demonstration',
        sourceCode: '// Seeded Java partial graph BFS',
      },
    ],
    submittedAt: '2026-12-02T09:39:00Z',
    evaluatedAt: '2026-12-02T09:39:06Z',
    facultyRemarks: 'Missed disconnected graph edge case in Q2.',
  },
  {
    id: 'subm_ex_04',
    sessionId: 'sess_seed_04',
    exerciseId: 'ex_cs302_02',
    studentId: 'stu_05',
    registerNumber: '23CSE1054',
    studentName: 'Sofia Rodriguez',
    sectionId: 'sec_3b',
    sectionName: 'Section B',
    attemptNumber: 1,
    passedTestCases: 4,
    totalTestCases: 5,
    marksObtained: 49,
    totalMarks: 60,
    scorePct: 81.7,
    executionStatus: 'Partial',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: false,
    languagesUsed: ['Python'],
    questionResults: [
      {
        questionId: 'q_cs302_01',
        questionTitle: 'Validate Binary Search Tree & Inorder Range Sum',
        language: 'Python',
        passedTestCases: 3,
        totalTestCases: 3,
        marksAwarded: 25,
        maxMarks: 25,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 108,
        memoryUsedKb: 8900,
        executionMode: 'demonstration',
        sourceCode: '# Seeded Python BST solution',
      },
      {
        questionId: 'q_cs302_02',
        questionTitle: 'Shortest Unweighted Path with Blocked Checkpoints',
        language: 'Python',
        passedTestCases: 1,
        totalTestCases: 2,
        marksAwarded: 24,
        maxMarks: 35,
        verdict: 'Partial',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 145,
        memoryUsedKb: 10120,
        executionMode: 'demonstration',
        sourceCode: '# Seeded Python partial BFS',
      },
    ],
    submittedAt: '2026-12-02T09:42:00Z',
    evaluatedAt: '2026-12-02T09:42:05Z',
    facultyRemarks: 'Good traversal structure; watch blocked checkpoint handling.',
  },
  {
    id: 'subm_ex_05',
    sessionId: 'sess_seed_05',
    exerciseId: 'ex_cs302_02',
    studentId: 'stu_04',
    registerNumber: '23CSE1049',
    studentName: 'Noah Patel',
    sectionId: 'sec_3b',
    sectionName: 'Section B',
    attemptNumber: 1,
    passedTestCases: 3,
    totalTestCases: 5,
    marksObtained: 36,
    totalMarks: 60,
    scorePct: 60.0,
    executionStatus: 'Time Limit',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: true,
    languagesUsed: ['C'],
    questionResults: [
      {
        questionId: 'q_cs302_01',
        questionTitle: 'Validate Binary Search Tree & Inorder Range Sum',
        language: 'C',
        passedTestCases: 3,
        totalTestCases: 3,
        marksAwarded: 25,
        maxMarks: 25,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 18,
        memoryUsedKb: 1420,
        executionMode: 'demonstration',
        sourceCode: '/* Seeded C BST solution */',
      },
      {
        questionId: 'q_cs302_02',
        questionTitle: 'Shortest Unweighted Path with Blocked Checkpoints',
        language: 'C',
        passedTestCases: 0,
        totalTestCases: 2,
        marksAwarded: 11,
        maxMarks: 35,
        verdict: 'Time Limit Exceeded',
        compileError: null,
        runtimeError: 'Exceeded 2000ms CPU limit on dense graph hidden test.',
        executionTimeMs: 2001,
        memoryUsedKb: 4200,
        executionMode: 'demonstration',
        sourceCode: '/* Seeded C BFS exceeding limit */',
      },
    ],
    submittedAt: '2026-12-02T09:50:00Z',
    evaluatedAt: '2026-12-02T09:50:11Z',
    facultyRemarks: 'Auto-submitted at timer expiry; nested adjacency scan exceeded 2000ms limit on large graph.',
  },
  {
    id: 'subm_ex_06',
    sessionId: 'sess_seed_06',
    exerciseId: 'ex_cs304_01',
    studentId: 'stu_01',
    registerNumber: '24CSE1042',
    studentName: 'Maya Chen',
    sectionId: 'sec_3a',
    sectionName: 'Section A',
    attemptNumber: 1,
    passedTestCases: 2,
    totalTestCases: 2,
    marksObtained: 19,
    totalMarks: 20,
    scorePct: 95.0,
    executionStatus: 'Accepted',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: false,
    languagesUsed: ['Python'],
    questionResults: [
      {
        questionId: 'q_cs304_01',
        questionTitle: 'Department Top-K Attendance Partition Engine',
        language: 'Python',
        passedTestCases: 2,
        totalTestCases: 2,
        marksAwarded: 19,
        maxMarks: 20,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 48,
        memoryUsedKb: 7200,
        executionMode: 'demonstration',
        sourceCode: '# Seeded Python partition ranker',
      },
    ],
    submittedAt: '2026-11-26T14:35:00Z',
    evaluatedAt: '2026-11-26T14:35:04Z',
    facultyRemarks: 'Clean deterministic partition sorting and tie-breaking.',
  },
  {
    id: 'subm_ex_07',
    sessionId: 'sess_seed_07',
    exerciseId: 'ex_cs304_01',
    studentId: 'stu_03',
    registerNumber: '23CSE1015',
    studentName: 'Ananya Deshmukh',
    sectionId: 'sec_3a',
    sectionName: 'Section A',
    attemptNumber: 1,
    passedTestCases: 2,
    totalTestCases: 2,
    marksObtained: 20,
    totalMarks: 20,
    scorePct: 100.0,
    executionStatus: 'Accepted',
    executionMode: 'demonstration',
    serviceConnected: false,
    autoSubmitted: false,
    languagesUsed: ['JavaScript'],
    questionResults: [
      {
        questionId: 'q_cs304_01',
        questionTitle: 'Department Top-K Attendance Partition Engine',
        language: 'JavaScript',
        passedTestCases: 2,
        totalTestCases: 2,
        marksAwarded: 20,
        maxMarks: 20,
        verdict: 'Accepted',
        compileError: null,
        runtimeError: null,
        executionTimeMs: 36,
        memoryUsedKb: 14200,
        executionMode: 'demonstration',
        sourceCode: '// Seeded Node partition ranker',
      },
    ],
    submittedAt: '2026-11-26T14:31:00Z',
    evaluatedAt: '2026-11-26T14:31:04Z',
    facultyRemarks: 'Full marks.',
  },
];

// ---------- Seeded Student-Level Attendance Registers & Audit ----------
interface StoredAttendanceRegister {
  id: string;
  date: string;
  subjectId: string;
  sectionId: string;
  facultyId: string;
  topic: string;
  entries: StudentAttendanceEntry[];
  lastModifiedAt: string;
  lastModifiedBy: string;
}

export const facultyAttendanceRegisters: StoredAttendanceRegister[] = [
  {
    id: 'att_01',
    date: '2026-12-02',
    subjectId: 'sub_cs302',
    sectionId: 'sec_3a',
    facultyId: 'fac_01',
    topic: 'Balanced Search Trees & AVL Rotations',
    entries: [
      { studentId: 'stu_01', registerNumber: '24CSE1042', studentName: 'Maya Chen', status: 'Present', remarks: '' },
      { studentId: 'stu_02', registerNumber: '23CSE1008', studentName: 'Liam O’Connor', status: 'Present', remarks: '' },
      { studentId: 'stu_03', registerNumber: '23CSE1015', studentName: 'Ananya Deshmukh', status: 'Present', remarks: '' },
    ],
    lastModifiedAt: '2026-12-02T11:10:00Z',
    lastModifiedBy: 'Prof. Marcus Sterling',
  },
  {
    id: 'att_02',
    date: '2026-12-02',
    subjectId: 'sub_cs304',
    sectionId: 'sec_3b',
    facultyId: 'fac_01',
    topic: 'B+ Tree Indexing & Query Costing',
    entries: [
      { studentId: 'stu_04', registerNumber: '23CSE1049', studentName: 'Noah Patel', status: 'OD', remarks: 'Inter-college hackathon duty' },
      { studentId: 'stu_05', registerNumber: '23CSE1054', studentName: 'Sofia Rodriguez', status: 'Present', remarks: '' },
    ],
    lastModifiedAt: '2026-12-02T14:25:00Z',
    lastModifiedBy: 'Prof. Marcus Sterling',
  },
];

export const facultyAttendanceAuditTrail: AttendanceAuditEntry[] = [
  {
    id: 'aud_att_02',
    timestamp: '2026-12-02T14:25:00Z',
    date: '2026-12-02',
    subjectCode: 'CS304',
    sectionLabel: 'Year III · Section B',
    actorName: 'Prof. Marcus Sterling',
    action: 'Register Edited',
    reason: 'Approved On-Duty circular verified for 23CSE1049',
    changesSummary: 'Noah Patel updated Absent -> OD (1 Present, 1 OD)',
  },
  {
    id: 'aud_att_01',
    timestamp: '2026-12-02T11:10:00Z',
    date: '2026-12-02',
    subjectCode: 'CS302',
    sectionLabel: 'Year III · Section A',
    actorName: 'Prof. Marcus Sterling',
    action: 'Session Recorded',
    reason: 'Regular morning lecture attendance capture',
    changesSummary: '3 Present, 0 Absent (100.0%)',
  },
];

// ---------- Seeded Assignments ----------
export const facultyAssignments: FacultyAssignmentRecord[] = [
  {
    id: 'asg_cs304_03',
    title: 'BCNF Normalization & Execution Plan Analysis',
    subjectId: 'sub_cs304',
    subjectCode: 'CS304',
    subjectTitle: 'Database Management Systems',
    sectionId: 'sec_3a',
    sectionLabel: 'Year III · Section A',
    description:
      'Decompose the supplied 12-attribute university schema into BCNF relations and attach EXPLAIN ANALYZE screenshots comparing nested-loop vs hash joins.',
    deadline: '2026-12-06',
    maxMarks: 25,
    resources: [
      {
        id: 'res_01',
        label: 'Schema Normalization Spec (PDF)',
        url: 'https://curriculum.cse.edu/cs304/bcnf-assignment-spec.pdf',
        type: 'PDF Specification',
      },
      {
        id: 'res_02',
        label: 'Benchmark SQL Seed Dataset',
        url: 'https://curriculum.cse.edu/cs304/university-seed.sql',
        type: 'Dataset',
      },
    ],
    status: 'Open',
    createdAt: '2026-11-27T10:00:00Z',
    submissions: [
      {
        id: 'asub_01',
        assignmentId: 'asg_cs304_03',
        studentId: 'stu_01',
        registerNumber: '24CSE1042',
        studentName: 'Maya Chen',
        sectionName: 'Section A',
        submittedAt: '2026-12-01T19:40:00Z',
        artifactUrl: 'https://submissions.cse.edu/24CSE1042/cs304-bcnf-report.pdf',
        artifactLabel: '24CSE1042_BCNF_Report.pdf',
        status: 'Evaluated',
        marksAwarded: 24,
        feedback: 'Thorough dependency closure proof and accurate index scan analysis.',
        evaluatedAt: '2026-12-02T09:05:00Z',
      },
      {
        id: 'asub_02',
        assignmentId: 'asg_cs304_03',
        studentId: 'stu_02',
        registerNumber: '23CSE1008',
        studentName: 'Liam O’Connor',
        sectionName: 'Section A',
        submittedAt: '2026-12-02T08:12:00Z',
        artifactUrl: 'https://submissions.cse.edu/23CSE1008/cs304-bcnf-report.pdf',
        artifactLabel: '23CSE1008_BCNF_Report.pdf',
        status: 'Submitted',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
      {
        id: 'asub_03',
        assignmentId: 'asg_cs304_03',
        studentId: 'stu_03',
        registerNumber: '23CSE1015',
        studentName: 'Ananya Deshmukh',
        sectionName: 'Section A',
        submittedAt: '2026-12-02T07:45:00Z',
        artifactUrl: 'https://submissions.cse.edu/23CSE1015/cs304-bcnf-report.pdf',
        artifactLabel: '23CSE1015_BCNF_Report.pdf',
        status: 'Submitted',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
    ],
  },
  {
    id: 'asg_cs302_04',
    title: 'AVL Tree Balancing & Iterator Lab Report',
    subjectId: 'sub_cs302',
    subjectCode: 'CS302',
    subjectTitle: 'Data Structures & Algorithms',
    sectionId: 'sec_3b',
    sectionLabel: 'Year III · Section B',
    description:
      'Implement LL, RR, LR, and RL single/double rotations in Java with JUnit unit tests and memory overhead comparison.',
    deadline: '2026-12-09',
    maxMarks: 20,
    resources: [
      {
        id: 'res_03',
        label: 'AVL Starter Template Repo',
        url: 'https://git.cse.edu/cs302/avl-starter-template',
        type: 'Starter Repository',
      },
    ],
    status: 'Open',
    createdAt: '2026-11-30T11:30:00Z',
    submissions: [
      {
        id: 'asub_04',
        assignmentId: 'asg_cs302_04',
        studentId: 'stu_05',
        registerNumber: '23CSE1054',
        studentName: 'Sofia Rodriguez',
        sectionName: 'Section B',
        submittedAt: '2026-12-02T09:15:00Z',
        artifactUrl: 'https://git.cse.edu/23CSE1054/avl-rotations-lab',
        artifactLabel: 'avl-rotations-lab.zip',
        status: 'Submitted',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
      {
        id: 'asub_05',
        assignmentId: 'asg_cs302_04',
        studentId: 'stu_04',
        registerNumber: '23CSE1049',
        studentName: 'Noah Patel',
        sectionName: 'Section B',
        submittedAt: null,
        artifactUrl: '',
        artifactLabel: 'Not yet uploaded',
        status: 'Pending',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
    ],
  },
  {
    id: 'asg_cs302_05',
    title: 'Graph Traversal & Dijkstra Benchmark Report',
    subjectId: 'sub_cs302',
    subjectCode: 'CS302',
    subjectTitle: 'Data Structures & Algorithms',
    sectionId: 'sec_3a',
    sectionLabel: 'Year III · Section A',
    description:
      'Compare BFS, DFS, and binary-heap Dijkstra runtime scaling across sparse and dense campus routing graphs and attach your empirical report.',
    deadline: '2026-12-11',
    maxMarks: 30,
    resources: [
      {
        id: 'res_04',
        label: 'Graph Benchmark Prompt & Dataset (PDF)',
        url: 'https://curriculum.cse.edu/cs302/graph-benchmark-spec.pdf',
        type: 'PDF Specification',
      },
      {
        id: 'res_05',
        label: 'Adjacency Generator Starter Script',
        url: 'https://git.cse.edu/cs302/graph-generator',
        type: 'Starter Repository',
      },
    ],
    status: 'Open',
    createdAt: '2026-12-01T10:00:00Z',
    submissions: [
      {
        id: 'asub_06',
        assignmentId: 'asg_cs302_05',
        studentId: 'stu_01',
        registerNumber: '24CSE1042',
        studentName: 'Maya Chen',
        sectionName: 'Section A',
        submittedAt: null,
        artifactUrl: '',
        artifactLabel: 'Not yet uploaded',
        status: 'Pending',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
      {
        id: 'asub_07',
        assignmentId: 'asg_cs302_05',
        studentId: 'stu_02',
        registerNumber: '23CSE1008',
        studentName: 'Liam O’Connor',
        sectionName: 'Section A',
        submittedAt: '2026-12-02T09:10:00Z',
        artifactUrl: 'https://submissions.cse.edu/23CSE1008/cs302-graph-report.pdf',
        artifactLabel: '23CSE1008_Graph_Benchmark.pdf',
        status: 'Submitted',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
      {
        id: 'asub_08',
        assignmentId: 'asg_cs302_05',
        studentId: 'stu_03',
        registerNumber: '23CSE1015',
        studentName: 'Ananya Deshmukh',
        sectionName: 'Section A',
        submittedAt: null,
        artifactUrl: '',
        artifactLabel: 'Not yet uploaded',
        status: 'Pending',
        marksAwarded: null,
        feedback: '',
        evaluatedAt: null,
      },
    ],
  },
];

// ---------- Helpers to assemble Faculty Portal Payloads ----------
const SCHEDULE_SLOTS: Record<string, string> = {
  sub_cs302__sec_3a: 'Mon / Wed · 11:00 AM · LH-204',
  sub_cs302__sec_3b: 'Tue / Thu · 10:00 AM · LH-208',
  sub_cs304__sec_3a: 'Tue / Fri · 01:30 PM · LH-204',
  sub_cs304__sec_3b: 'Wed / Fri · 02:15 PM · LH-208',
  sub_cs511__sec_3a: 'Thu · 02:00 PM · Lab-02',
  sub_cs511__sec_3b: 'Fri · 09:30 AM · Lab-02',
};

export function getFacultyAssignedAllocations(
  scope: ResolvedFacultyScope,
): {
  allocations: FacultyAssignedSubjectAllocation[];
  assignedSections: FacultySectionSummary[];
} {
  const counts = computeSectionStudentCounts(hodSections, hodStudents);
  const allocations: FacultyAssignedSubjectAllocation[] = [];
  const sectionMap = new Map<string, FacultySectionSummary>();

  for (const subject of hodSubjects) {
    if (!canFacultyAccessSubject(scope, subject.id)) continue;

    for (const sectionId of subject.assignedSectionIds) {
      if (!canFacultyAccessSubjectSection(scope, subject.id, sectionId)) continue;
      const section = hodSections.find((s) => s.id === sectionId);
      if (!section) continue;
      const year = hodAcademicYears.find((y) => y.id === section.academicYearId);
      const batch = hodBatches.find((b) => b.id === section.batchId);

      const secSummary = formatSectionSummary(sectionId, counts);
      if (secSummary) sectionMap.set(sectionId, secSummary);

      const secStudents = hodStudents.filter((st) => st.sectionId === sectionId);
      const avgAtt =
        secStudents.length > 0
          ? Number(
              (
                secStudents.reduce((sum, st) => sum + st.attendancePct, 0) / secStudents.length
              ).toFixed(1),
            )
          : 88.0;

      const pairKey = makeSubjectSectionKey(subject.id, sectionId);
      allocations.push({
        allocationKey: pairKey,
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectTitle: subject.title,
        credits: subject.credits,
        type: subject.type,
        semesterNumber: subject.semesterNumber,
        sectionId: section.id,
        sectionName: section.name,
        yearLabel: year?.label ?? 'Year III',
        batchName: batch?.name ?? 'Batch 2023–2027',
        roomNumber: section.roomNumber,
        enrolledCount: counts[sectionId] ?? 0,
        avgAttendancePct: avgAtt,
        scheduleLabel: SCHEDULE_SLOTS[pairKey] ?? `Weekly · ${section.roomNumber}`,
      });
    }
  }

  return {
    allocations,
    assignedSections: Array.from(sectionMap.values()),
  };
}

export function getFacultyDashboardFullPayload(user: UserProfile): FacultyDashboardFullPayload {
  const scope = getFacultyScope(user);
  const { allocations, assignedSections } = getFacultyAssignedAllocations(scope);

  const uniqueSubjectIds = new Set(allocations.map((a) => a.subjectId));
  const scopedStudents = hodStudents.filter((s) => canFacultyAccessSection(scope, s.sectionId));
  const belowThresholdStudents = scopedStudents.filter((s) => s.attendancePct < 75).length;

  const avgAttendance =
    scopedStudents.length > 0
      ? Number(
          (
            scopedStudents.reduce((sum, s) => sum + s.attendancePct, 0) / scopedStudents.length
          ).toFixed(1),
        )
      : 88.0;

  const scopedExercises = facultyExercises.filter((ex) =>
    canFacultyAccessSubject(scope, ex.subjectId),
  );
  const upcomingExaminations = scopedExercises
    .filter((ex) => ex.status !== 'Closed')
    .map((ex) => ({
      id: ex.id,
      exerciseCode: ex.exerciseCode,
      title: ex.title,
      subjectCode: ex.subjectCode,
      targetSummary: ex.targetSummary,
      durationMinutes: ex.durationMinutes,
      status: ex.status,
      scheduledFor: ex.scheduledFor,
    }));

  const scopedAssignments = facultyAssignments.filter(
    (a) => canFacultyAccessSubject(scope, a.subjectId) && canFacultyAccessSection(scope, a.sectionId),
  );

  const pendingAssignments = scopedAssignments.map((asg) => {
    const pendingEval = asg.submissions.filter(
      (s) => s.status === 'Submitted' || s.status === 'Late',
    ).length;
    const submittedCount = asg.submissions.filter((s) => s.status !== 'Pending').length;
    return {
      id: asg.id,
      title: asg.title,
      subjectCode: asg.subjectCode,
      sectionLabel: asg.sectionLabel,
      dueDate: asg.deadline,
      submittedCount,
      totalStudents: asg.submissions.length,
      pendingEvaluationCount: pendingEval,
    };
  });

  const totalPendingEvaluations = pendingAssignments.reduce(
    (sum, a) => sum + a.pendingEvaluationCount,
    0,
  );

  const recentExerciseActivity = exerciseSubmissions
    .filter((sub) => canFacultyAccessSection(scope, sub.sectionId))
    .slice(0, 3)
    .map((sub) => {
      const ex = facultyExercises.find((e) => e.id === sub.exerciseId);
      return {
        id: `act_${sub.id}`,
        studentName: sub.studentName,
        registerNumber: sub.registerNumber,
        sectionLabel: sub.sectionName,
        activityType: 'Exercise Submission' as const,
        description: `Submitted ${ex?.exerciseCode ?? 'Exercise'} (${sub.passedTestCases}/${sub.totalTestCases} test cases passed)`,
        timestamp: sub.submittedAt,
      };
    });

  const recentAssignmentActivity = scopedAssignments
    .flatMap((asg) =>
      asg.submissions
        .filter((s) => s.submittedAt)
        .map((s) => ({
          id: `act_${s.id}`,
          studentName: s.studentName,
          registerNumber: s.registerNumber,
          sectionLabel: s.sectionName,
          activityType: 'Assignment Upload' as const,
          description: `Uploaded ${asg.subjectCode}: ${asg.title}`,
          timestamp: s.submittedAt!,
        })),
    )
    .slice(0, 3);

  const recentStudentActivity = [...recentExerciseActivity, ...recentAssignmentActivity]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  const conductedCount = facultyAttendanceRegisters.filter((r) =>
    canFacultyAccessSubjectSection(scope, r.subjectId, r.sectionId),
  ).length;

  return {
    activeTerm: ACTIVE_TERM,
    kpis: [
      {
        id: 'fac_kpi_subjects',
        label: 'Assigned Subjects',
        value: String(uniqueSubjectIds.size),
        context: `${allocations.length} Subject-Section Allocations`,
        statusTone: 'neutral',
      },
      {
        id: 'fac_kpi_sections',
        label: 'Assigned Sections',
        value: String(assignedSections.length),
        context: `${scopedStudents.length} Students Enrolled`,
        statusTone: 'neutral',
      },
      {
        id: 'fac_kpi_attendance',
        label: 'Attendance Summary',
        value: `${avgAttendance}%`,
        context:
          belowThresholdStudents > 0
            ? `${belowThresholdStudents} student below 75% threshold`
            : 'All assigned sections above 75%',
        statusTone: belowThresholdStudents > 0 ? 'warning' : 'nominal',
      },
      {
        id: 'fac_kpi_pending',
        label: 'Upcoming & Pending',
        value: String(upcomingExaminations.length + totalPendingEvaluations),
        context: `${upcomingExaminations.length} Active Exams · ${totalPendingEvaluations} Awaiting Grading`,
        statusTone: totalPendingEvaluations > 0 ? 'warning' : 'nominal',
      },
    ],
    assignedSubjects: allocations,
    assignedSections,
    upcomingExaminations,
    pendingAssignments,
    attendanceSummary: {
      overallPct: avgAttendance,
      totalSessionsConducted: conductedCount,
      belowThresholdStudents,
      weeklyTrend: [
        { week: 'Week 06', attendancePct: 86, submissionRatePct: 91 },
        { week: 'Week 07', attendancePct: 89, submissionRatePct: 94 },
        { week: 'Week 08', attendancePct: 85, submissionRatePct: 88 },
        { week: 'Week 09', attendancePct: 90, submissionRatePct: 95 },
        { week: 'Week 10', attendancePct: avgAttendance, submissionRatePct: 92 },
      ],
    },
    recentStudentActivity,
  };
}

// ---------- Students Module (Assigned Sections Only) ----------
export function getFacultyStudents(user: UserProfile, sectionId?: string, search?: string) {
  const scope = getFacultyScope(user);
  if (sectionId && sectionId !== 'ALL') {
    assertSectionAccess(scope, sectionId);
  }

  const { assignedSections } = getFacultyAssignedAllocations(scope);
  const query = (search ?? '').trim().toLowerCase();

  const filtered = hodStudents
    .filter((s) => canFacultyAccessSection(scope, s.sectionId))
    .filter((s) => !sectionId || sectionId === 'ALL' || s.sectionId === sectionId)
    .filter(
      (s) =>
        !query ||
        s.fullName.toLowerCase().includes(query) ||
        s.registerNumber.toLowerCase().includes(query) ||
        s.email.toLowerCase().includes(query),
    )
    .map(mapStudentItem);

  return {
    students: filtered,
    assignedSections,
  };
}

export function getFacultyStudentRecordDetail(
  user: UserProfile,
  studentId: string,
): FacultyStudentAcademicRecord {
  const scope = getFacultyScope(user);
  const student = hodStudents.find((s) => s.id === studentId);
  if (!student) {
    throw new FacultyPermissionError('Student record not found.', 404, 'NOT_FOUND');
  }
  assertSectionAccess(scope, student.sectionId);

  const { allocations } = getFacultyAssignedAllocations(scope);
  const studentAllocations = allocations.filter((a) => a.sectionId === student.sectionId);

  const subjectWiseMetrics = studentAllocations.map((alloc) => {
    const subjAssignments = facultyAssignments.filter(
      (a) => a.subjectId === alloc.subjectId && a.sectionId === alloc.sectionId,
    );
    const completed = subjAssignments.filter((a) =>
      a.submissions.some((sub) => sub.studentId === student.id && sub.status !== 'Pending'),
    ).length;

    const latestSub = exerciseSubmissions
      .filter((sub) => sub.studentId === student.id)
      .find((sub) => {
        const ex = facultyExercises.find((e) => e.id === sub.exerciseId);
        return ex?.subjectId === alloc.subjectId;
      });

    return {
      subjectCode: alloc.subjectCode,
      subjectTitle: alloc.subjectTitle,
      attendancePct: student.attendancePct,
      assignmentsCompleted: completed,
      assignmentsTotal: subjAssignments.length,
      latestExerciseScorePct: latestSub ? latestSub.scorePct : null,
    };
  });

  const recentExerciseSubs = exerciseSubmissions
    .filter((sub) => sub.studentId === student.id)
    .map((sub) => {
      const ex = facultyExercises.find((e) => e.id === sub.exerciseId);
      return {
        id: sub.id,
        title: ex ? `${ex.subjectCode} · ${ex.title}` : 'Programming Exercise',
        kind: 'Exercise' as const,
        scoreLabel: `${sub.marksObtained}/${sub.totalMarks}`,
        submittedAt: sub.submittedAt,
        status: sub.executionStatus,
      };
    });

  const recentAssignmentSubs = facultyAssignments
    .filter((asg) => canFacultyAccessSection(scope, asg.sectionId))
    .flatMap((asg) =>
      asg.submissions
        .filter((s) => s.studentId === student.id && s.submittedAt)
        .map((s) => ({
          id: s.id,
          title: `${asg.subjectCode} · ${asg.title}`,
          kind: 'Assignment' as const,
          scoreLabel: s.marksAwarded !== null ? `${s.marksAwarded}/${asg.maxMarks}` : 'Pending Review',
          submittedAt: s.submittedAt!,
          status: s.status,
        })),
    );

  return {
    student: mapStudentItem(student),
    subjectWiseMetrics,
    recentSubmissions: [...recentExerciseSubs, ...recentAssignmentSubs].sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
    ),
  };
}

export function addStudentInAssignedSection(
  user: UserProfile,
  input: {
    fullName: string;
    email: string;
    phone: string;
    guardianPhone: string;
    sectionId: string;
    registerNumber?: string;
  },
): FacultyStudentItem {
  const scope = getFacultyScope(user);
  assertSectionAccess(scope, input.sectionId);

  const section = hodSections.find((s) => s.id === input.sectionId);
  if (!section) {
    throw new FacultyPermissionError('Assigned section could not be resolved.', 404, 'NOT_FOUND');
  }
  const batch = hodBatches.find((b) => b.id === section.batchId);
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();

  if (fullName.length < 2) {
    throw new FacultyPermissionError('Student full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new FacultyPermissionError('Enter a valid institutional email address.', 400, 'VALIDATION_ERROR');
  }
  if (hodStudents.some((s) => s.email.toLowerCase() === email)) {
    throw new FacultyPermissionError('A student with this email already exists.', 409, 'DUPLICATE_EMAIL');
  }

  const registerNumber =
    input.registerNumber && input.registerNumber.trim().length > 0
      ? input.registerNumber.trim().toUpperCase()
      : generateNextRegisterNumber(
          hodStudents.map((s) => s.registerNumber),
          batch?.code ?? '23CSE',
        );

  if (hodStudents.some((s) => s.registerNumber.toUpperCase() === registerNumber)) {
    throw new FacultyPermissionError(
      `Register Number ${registerNumber} is already assigned.`,
      409,
      'DUPLICATE_REG_NO',
    );
  }

  const newStudent: StudentRecord = {
    id: `stu_${crypto.randomBytes(4).toString('hex')}`,
    registerNumber,
    fullName,
    email,
    phone: input.phone.trim() || '+1-555-0290',
    guardianPhone: input.guardianPhone.trim() || '+1-555-0390',
    batchId: section.batchId,
    academicYearId: section.academicYearId,
    sectionId: section.id,
    status: 'Active',
    attendancePct: 100.0,
    cgpa: 0.0,
    creditsEarned: 0,
    admissionMode: 'Direct Entry',
    enrolledOn: '2026-12-02',
  };

  hodStudents.unshift(newStudent);
  recordAuditEntry(
    user,
    'Students',
    'Added Student Within Assigned Section',
    `${newStudent.registerNumber} · ${newStudent.fullName}`,
    `Enrolled in ${section.name} by ${user.fullName}.`,
  );

  return mapStudentItem(newStudent);
}

export function updatePermittedStudentInfo(
  user: UserProfile,
  studentId: string,
  updates: {
    fullName?: string;
    email?: string;
    phone?: string;
    guardianPhone?: string;
    status?: 'Active' | 'Inactive';
  },
): FacultyStudentItem {
  const scope = getFacultyScope(user);
  const student = hodStudents.find((s) => s.id === studentId);
  if (!student) {
    throw new FacultyPermissionError('Student record not found.', 404, 'NOT_FOUND');
  }
  assertSectionAccess(scope, student.sectionId);

  if (typeof updates.fullName === 'string') {
    const trimmed = updates.fullName.trim();
    if (trimmed.length < 2) {
      throw new FacultyPermissionError('Full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    student.fullName = trimmed;
  }
  if (typeof updates.email === 'string') {
    const normalizedEmail = updates.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new FacultyPermissionError('Enter a valid institutional email.', 400, 'VALIDATION_ERROR');
    }
    const conflict = hodStudents.find(
      (s) => s.id !== student.id && s.email.toLowerCase() === normalizedEmail,
    );
    if (conflict) {
      throw new FacultyPermissionError('Email address belongs to another student.', 409, 'DUPLICATE_EMAIL');
    }
    student.email = normalizedEmail;
  }
  if (typeof updates.phone === 'string' && updates.phone.trim()) {
    student.phone = updates.phone.trim();
  }
  if (typeof updates.guardianPhone === 'string' && updates.guardianPhone.trim()) {
    student.guardianPhone = updates.guardianPhone.trim();
  }
  if (updates.status === 'Active' || updates.status === 'Inactive') {
    student.status = updates.status;
  }

  recordAuditEntry(
    user,
    'Students',
    'Updated Permitted Student Information',
    `${student.registerNumber} · ${student.fullName}`,
    `Faculty updated permitted profile contact/status details.`,
  );

  return mapStudentItem(student);
}

// ---------- Subjects & Subject Requests ----------
export function getFacultySubjectsPayload(user: UserProfile): FacultySubjectsPayload {
  const scope = getFacultyScope(user);
  const { allocations, assignedSections } = getFacultyAssignedAllocations(scope);

  const subjectRequests: FacultySubjectRequestItem[] = hodApprovals
    .filter(
      (apr) =>
        apr.category === 'Subject Request' &&
        (apr.submittedById === scope.facultyRecordId || apr.submittedByCode === user.employeeOrRollCode) &&
        Boolean(apr.subjectPayload),
    )
    .map((apr) => {
      const payload = apr.subjectPayload!;
      const yr = hodAcademicYears.find((y) => y.id === payload.academicYearId);
      return {
        id: apr.id,
        proposedCode: payload.proposedCode,
        proposedTitle: payload.proposedTitle,
        credits: payload.credits,
        type: payload.type,
        academicYearId: payload.academicYearId,
        yearLabel: yr?.label ?? 'Year III',
        semesterNumber: payload.semesterNumber,
        syllabusSummary: payload.syllabusSummary,
        status: apr.status,
        submittedAt: apr.submittedAt,
        dueLabel: apr.dueLabel,
        reviewNotes: apr.reviewNotes,
      };
    });

  return {
    allocations,
    assignedSections,
    subjectRequests,
    academicYears: hodAcademicYears.map((y) => ({
      id: y.id,
      label: y.label,
      semesterLabel: y.semesterLabel,
    })),
  };
}

export function createFacultySubjectRequest(
  user: UserProfile,
  input: {
    proposedCode: string;
    proposedTitle: string;
    credits: number;
    type: 'Core' | 'Elective' | 'Lab';
    academicYearId: string;
    semesterNumber: number;
    syllabusSummary: string;
  },
): FacultySubjectRequestItem {
  const scope = getFacultyScope(user);
  const code = input.proposedCode.trim().toUpperCase();
  const title = input.proposedTitle.trim();
  const syllabusSummary = input.syllabusSummary.trim();

  if (!/^[A-Z0-9-]{3,12}$/.test(code)) {
    throw new FacultyPermissionError('Subject code must be 3–12 alphanumeric characters.', 400, 'VALIDATION_ERROR');
  }
  if (title.length < 4) {
    throw new FacultyPermissionError('Subject title must be at least 4 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!Number.isFinite(input.credits) || input.credits < 1 || input.credits > 6) {
    throw new FacultyPermissionError('Credits must be between 1 and 6.', 400, 'VALIDATION_ERROR');
  }
  if (syllabusSummary.length < 12) {
    throw new FacultyPermissionError('Provide a syllabus justification of at least 12 characters.', 400, 'VALIDATION_ERROR');
  }

  const targetYear = hodAcademicYears.find((y) => y.id === input.academicYearId);
  if (!targetYear) {
    throw new FacultyPermissionError('Selected academic year level does not exist.', 400, 'VALIDATION_ERROR');
  }

  const approval: ApprovalRequestRecord = {
    id: `apr_sub_${crypto.randomBytes(3).toString('hex')}`,
    category: 'Subject Request',
    title: `${code} · ${title} (${input.type})`,
    description: syllabusSummary,
    submittedById: scope.facultyRecordId || user.id,
    submittedByName: user.fullName,
    submittedByCode: user.employeeOrRollCode,
    submittedAt: new Date().toISOString(),
    dueLabel: 'Pending HOD Review',
    status: 'Pending',
    subjectPayload: {
      proposedCode: code,
      proposedTitle: title,
      credits: input.credits,
      type: input.type,
      academicYearId: targetYear.id,
      semesterNumber: input.semesterNumber,
      syllabusSummary,
    },
  };

  hodApprovals.unshift(approval);
  recordAuditEntry(
    user,
    'Subjects',
    'Submitted New Subject Request for HOD Approval',
    `${code} · ${title}`,
    `Requested ${input.credits} credits (${input.type}) for ${targetYear.label}. Pending HOD sign-off.`,
  );

  return {
    id: approval.id,
    proposedCode: code,
    proposedTitle: title,
    credits: input.credits,
    type: input.type,
    academicYearId: targetYear.id,
    yearLabel: targetYear.label,
    semesterNumber: input.semesterNumber,
    syllabusSummary,
    status: 'Pending',
    submittedAt: approval.submittedAt,
    dueLabel: approval.dueLabel,
  };
}

// ---------- Programming Questions ----------
export function getFacultyQuestions(user: UserProfile, subjectId?: string) {
  const scope = getFacultyScope(user);
  if (subjectId && subjectId !== 'ALL') {
    assertSubjectAccess(scope, subjectId);
  }
  return facultyQuestions
    .filter((q) => canFacultyAccessSubject(scope, q.subjectId))
    .filter((q) => !subjectId || subjectId === 'ALL' || q.subjectId === subjectId);
}

export function saveFacultyQuestion(
  user: UserProfile,
  questionId: string | null,
  input: Omit<
    ProgrammingQuestion,
    'id' | 'subjectCode' | 'subjectTitle' | 'createdByFacultyId' | 'updatedAt'
  >,
): ProgrammingQuestion {
  const scope = getFacultyScope(user);
  assertSubjectAccess(scope, input.subjectId);

  const subject = hodSubjects.find((s) => s.id === input.subjectId);
  if (!subject) {
    throw new FacultyPermissionError('Assigned subject not found.', 404, 'NOT_FOUND');
  }

  if (questionId) {
    const existing = facultyQuestions.find((q) => q.id === questionId);
    if (!existing) {
      throw new FacultyPermissionError('Question not found.', 404, 'NOT_FOUND');
    }
    assertSubjectAccess(scope, existing.subjectId);

    existing.subjectId = subject.id;
    existing.subjectCode = subject.code;
    existing.subjectTitle = subject.title;
    existing.topic = input.topic.trim();
    existing.title = input.title.trim();
    existing.difficulty = input.difficulty;
    existing.problemStatement = input.problemStatement.trim();
    existing.inputFormat = input.inputFormat.trim();
    existing.outputFormat = input.outputFormat.trim();
    existing.constraints = input.constraints.trim();
    existing.sampleTestCases = input.sampleTestCases;
    existing.hiddenTestCases = input.hiddenTestCases;
    existing.marks = input.marks;
    existing.timeLimitMs = input.timeLimitMs;
    existing.memoryLimitMb = input.memoryLimitMb;
    existing.supportedLanguages =
      input.supportedLanguages.length > 0 ? input.supportedLanguages : [...SUPPORTED_LANGUAGES];
    existing.updatedAt = new Date().toISOString();
    return existing;
  }

  const created: ProgrammingQuestion = {
    id: `q_${crypto.randomBytes(4).toString('hex')}`,
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectTitle: subject.title,
    topic: input.topic.trim(),
    title: input.title.trim(),
    difficulty: input.difficulty,
    problemStatement: input.problemStatement.trim(),
    inputFormat: input.inputFormat.trim(),
    outputFormat: input.outputFormat.trim(),
    constraints: input.constraints.trim(),
    sampleTestCases: input.sampleTestCases,
    hiddenTestCases: input.hiddenTestCases,
    marks: input.marks,
    timeLimitMs: input.timeLimitMs,
    memoryLimitMb: input.memoryLimitMb,
    supportedLanguages:
      input.supportedLanguages.length > 0 ? input.supportedLanguages : [...SUPPORTED_LANGUAGES],
    createdByFacultyId: scope.facultyRecordId || user.id,
    updatedAt: new Date().toISOString(),
  };

  facultyQuestions.unshift(created);
  return created;
}

// ---------- Programming Exercises ----------
export function getFacultyExercises(user: UserProfile): ProgrammingExercise[] {
  const scope = getFacultyScope(user);
  return facultyExercises.filter((ex) => canFacultyAccessSubject(scope, ex.subjectId));
}

export function previewGeneratedExerciseCode(user: UserProfile, subjectId: string): string {
  const scope = getFacultyScope(user);
  assertSubjectAccess(scope, subjectId);
  const subject = hodSubjects.find((s) => s.id === subjectId);
  if (!subject) {
    throw new FacultyPermissionError('Subject not found.', 404, 'NOT_FOUND');
  }
  return generateUniqueExerciseCode(
    facultyExercises.map((e) => e.exerciseCode),
    subject.code,
  );
}

export function createFacultyExercise(
  user: UserProfile,
  input: {
    title: string;
    subjectId: string;
    questionIds: string[];
    targetMode: 'Sections' | 'SelectedStudents';
    targetSectionIds: string[];
    targetStudentIds: string[];
    durationMinutes: number;
    attemptLimit: number;
    randomizeQuestions: boolean;
    startTime: string;
    endTime: string;
    totalMarks?: number;
    exerciseCode?: string;
    resultPublicationMode?: ResultPublicationMode;
    publishResultsNow?: boolean;
    scheduledFor?: string;
    publishNow?: boolean;
  },
): ProgrammingExercise {
  const scope = getFacultyScope(user);
  assertSubjectAccess(scope, input.subjectId);

  const subject = hodSubjects.find((s) => s.id === input.subjectId);
  if (!subject) {
    throw new FacultyPermissionError('Subject not found.', 404, 'NOT_FOUND');
  }

  if (input.title.trim().length < 4) {
    throw new FacultyPermissionError('Exercise title must be at least 4 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!Array.isArray(input.questionIds) || input.questionIds.length < 1) {
    throw new FacultyPermissionError('Select at least one programming question.', 400, 'VALIDATION_ERROR');
  }

  const scheduleError = validateExerciseSchedule(input.startTime, input.endTime);
  if (scheduleError) {
    throw new FacultyPermissionError(scheduleError, 400, 'VALIDATION_ERROR');
  }

  // Verify every selected question belongs to an authorized subject
  for (const qId of input.questionIds) {
    const q = facultyQuestions.find((item) => item.id === qId);
    if (!q || !canFacultyAccessSubject(scope, q.subjectId)) {
      throw new FacultyPermissionError('One or more selected questions are outside your permission scope.', 403, 'FORBIDDEN');
    }
  }

  let targetSummary = '';
  if (input.targetMode === 'Sections') {
    if (!Array.isArray(input.targetSectionIds) || input.targetSectionIds.length < 1) {
      throw new FacultyPermissionError('Select at least one assigned section.', 400, 'VALIDATION_ERROR');
    }
    const labels: string[] = [];
    for (const secId of input.targetSectionIds) {
      assertSubjectSectionAccess(scope, input.subjectId, secId);
      const sec = hodSections.find((s) => s.id === secId);
      if (sec) labels.push(sec.name);
    }
    if (Array.isArray(input.targetStudentIds) && input.targetStudentIds.length > 0) {
      for (const stuId of input.targetStudentIds) {
        const stu = hodStudents.find((s) => s.id === stuId);
        if (!stu || !input.targetSectionIds.includes(stu.sectionId) || !canFacultyAccessSection(scope, stu.sectionId)) {
          throw new FacultyPermissionError('Selected students must belong to the chosen assigned sections.', 403, 'FORBIDDEN');
        }
      }
      targetSummary = `${labels.join(', ')} · ${input.targetStudentIds.length} Selected Student(s)`;
    } else {
      targetSummary = `Year III · ${labels.join(', ')}`;
    }
  } else {
    if (!Array.isArray(input.targetStudentIds) || input.targetStudentIds.length < 1) {
      throw new FacultyPermissionError('Select at least one student from your assigned sections.', 400, 'VALIDATION_ERROR');
    }
    for (const stuId of input.targetStudentIds) {
      const stu = hodStudents.find((s) => s.id === stuId);
      if (!stu || !canFacultyAccessSection(scope, stu.sectionId)) {
        throw new FacultyPermissionError('Cannot assign exercise to students outside your sections.', 403, 'FORBIDDEN');
      }
    }
    targetSummary = `${input.targetStudentIds.length} Selected Student${input.targetStudentIds.length > 1 ? 's' : ''}`;
  }

  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 240) {
    throw new FacultyPermissionError('Duration must be between 1 and 240 minutes.', 400, 'VALIDATION_ERROR');
  }
  if (!Number.isFinite(input.attemptLimit) || input.attemptLimit < 1 || input.attemptLimit > 10) {
    throw new FacultyPermissionError('Attempt limit must be between 1 and 10.', 400, 'VALIDATION_ERROR');
  }

  const questionMarksSum = computeExerciseTotalMarks(input.questionIds, facultyQuestions);
  const configuredTotalMarks =
    typeof input.totalMarks === 'number' && Number.isFinite(input.totalMarks) && input.totalMarks > 0
      ? Math.round(input.totalMarks)
      : questionMarksSum;

  const existingCodes = facultyExercises.map((e) => e.exerciseCode.toUpperCase());
  const requestedCode = (input.exerciseCode ?? '').trim().toUpperCase();
  let exerciseCode: string;
  if (requestedCode && /^EX-[A-Z0-9]{2,8}-[A-Z0-9]{3,8}$/.test(requestedCode)) {
    if (existingCodes.includes(requestedCode)) {
      throw new FacultyPermissionError(
        `Exercise code ${requestedCode} already exists. Generate a fresh unique code.`,
        409,
        'DUPLICATE_CODE',
      );
    }
    exerciseCode = requestedCode;
  } else {
    exerciseCode = generateUniqueExerciseCode(existingCodes, subject.code);
  }

  const publicationMode: ResultPublicationMode =
    input.resultPublicationMode === 'total_only' ? 'total_only' : 'total_with_breakdown';

  const startIso = new Date(input.startTime).toISOString();
  const endIso = new Date(input.endTime).toISOString();

  const created: ProgrammingExercise = {
    id: `ex_${crypto.randomBytes(4).toString('hex')}`,
    exerciseCode,
    title: input.title.trim(),
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectTitle: subject.title,
    questionIds: Array.from(new Set(input.questionIds)),
    targetMode:
      input.targetMode === 'Sections' && input.targetStudentIds.length > 0
        ? 'SelectedStudents'
        : input.targetMode,
    targetSectionIds: input.targetMode === 'Sections' ? input.targetSectionIds : [],
    targetStudentIds:
      input.targetMode === 'SelectedStudents' || input.targetStudentIds.length > 0
        ? input.targetStudentIds
        : [],
    targetSummary,
    durationMinutes: input.durationMinutes,
    attemptLimit: input.attemptLimit,
    randomizeQuestions: Boolean(input.randomizeQuestions),
    totalMarks: configuredTotalMarks,
    status: input.publishNow ? 'Published' : 'Draft',
    startTime: startIso,
    endTime: endIso,
    scheduledFor: formatScheduleWindowLabel(startIso, endIso),
    resultPublicationMode: publicationMode,
    createdAt: new Date().toISOString(),
  };

  facultyExercises.unshift(created);
  exerciseResultsMeta.set(created.id, {
    publishedToStudents: Boolean(input.publishResultsNow),
    publishedAt: input.publishResultsNow ? new Date().toISOString() : null,
    visibility: buildVisibilityFromPublicationMode(publicationMode, true),
  });

  recordAuditEntry(
    user,
    'Academics',
    'Created Programming Examination',
    `${created.exerciseCode} · ${created.title}`,
    `Configured ${created.totalMarks} marks, ${created.durationMinutes} min, publication=${publicationMode}, status=${created.status}.`,
  );

  return created;
}

export function updateExerciseStatus(
  user: UserProfile,
  exerciseId: string,
  status: ExerciseStatus,
): ProgrammingExercise {
  const scope = getFacultyScope(user);
  const exercise = facultyExercises.find((e) => e.id === exerciseId);
  if (!exercise) {
    throw new FacultyPermissionError('Exercise not found.', 404, 'NOT_FOUND');
  }
  assertSubjectAccess(scope, exercise.subjectId);
  exercise.status = status;
  return exercise;
}

// ---------- Results & Visibility ----------
export function getFacultyResultsPayload(user: UserProfile): FacultyExerciseResultSummary[] {
  const scope = getFacultyScope(user);
  return facultyExercises
    .filter((ex) => canFacultyAccessSubject(scope, ex.subjectId))
    .map((ex) => {
      const meta = exerciseResultsMeta.get(ex.id) ?? {
        publishedToStudents: false,
        publishedAt: null,
        visibility: buildVisibilityFromPublicationMode(ex.resultPublicationMode, true),
      };
      const scopedSubs = exerciseSubmissions.filter(
        (sub) => sub.exerciseId === ex.id && canFacultyAccessSection(scope, sub.sectionId),
      );
      return {
        exercise: ex,
        publishedToStudents: meta.publishedToStudents,
        publishedAt: meta.publishedAt,
        visibility: meta.visibility,
        submissions: scopedSubs,
      };
    });
}

export function updateExerciseResultsConfig(
  user: UserProfile,
  exerciseId: string,
  updates: {
    publishedToStudents?: boolean;
    resultPublicationMode?: ResultPublicationMode;
    visibility?: Partial<ExerciseResultVisibility>;
  },
): FacultyExerciseResultSummary {
  const scope = getFacultyScope(user);
  const exercise = facultyExercises.find((e) => e.id === exerciseId);
  if (!exercise) {
    throw new FacultyPermissionError('Exercise not found.', 404, 'NOT_FOUND');
  }
  assertSubjectAccess(scope, exercise.subjectId);

  const current = exerciseResultsMeta.get(exercise.id) ?? {
    publishedToStudents: false,
    publishedAt: null,
    visibility: buildVisibilityFromPublicationMode(exercise.resultPublicationMode, true),
  };

  if (typeof updates.publishedToStudents === 'boolean') {
    current.publishedToStudents = updates.publishedToStudents;
    current.publishedAt = updates.publishedToStudents ? new Date().toISOString() : null;
  }

  if (updates.resultPublicationMode === 'total_only' || updates.resultPublicationMode === 'total_with_breakdown') {
    exercise.resultPublicationMode = updates.resultPublicationMode;
    current.visibility = buildVisibilityFromPublicationMode(
      updates.resultPublicationMode,
      current.visibility.showRankOnLeaderboard,
    );
  }

  if (updates.visibility) {
    current.visibility = {
      showScoreToStudents:
        typeof updates.visibility.showScoreToStudents === 'boolean'
          ? updates.visibility.showScoreToStudents
          : current.visibility.showScoreToStudents,
      showTestCaseBreakdown:
        typeof updates.visibility.showTestCaseBreakdown === 'boolean'
          ? updates.visibility.showTestCaseBreakdown
          : current.visibility.showTestCaseBreakdown,
      showRankOnLeaderboard:
        typeof updates.visibility.showRankOnLeaderboard === 'boolean'
          ? updates.visibility.showRankOnLeaderboard
          : current.visibility.showRankOnLeaderboard,
    };
    exercise.resultPublicationMode = current.visibility.showTestCaseBreakdown
      ? 'total_with_breakdown'
      : 'total_only';
  }

  exerciseResultsMeta.set(exercise.id, current);
  if (typeof updates.publishedToStudents === 'boolean' || updates.resultPublicationMode) {
    recordAuditEntry(
      user,
      'Results',
      updates.publishedToStudents === false
        ? 'Unpublished Exercise Results'
        : 'Updated Exercise Result Publication',
      `${exercise.exerciseCode} · ${exercise.title}`,
      `Published=${current.publishedToStudents}, Mode=${exercise.resultPublicationMode}, Leaderboard=${current.visibility.showRankOnLeaderboard}`,
    );
  }

  return getFacultyResultsPayload(user).find((item) => item.exercise.id === exercise.id)!;
}

// ---------- Attendance & Audit Tracking ----------
function buildSessionDetail(reg: StoredAttendanceRegister): FacultyAttendanceSessionDetail {
  const subject = hodSubjects.find((s) => s.id === reg.subjectId);
  const section = hodSections.find((s) => s.id === reg.sectionId);
  const year = hodAcademicYears.find((y) => y.id === section?.academicYearId);
  return {
    id: reg.id,
    date: reg.date,
    subjectId: reg.subjectId,
    subjectCode: subject?.code ?? '—',
    subjectTitle: subject?.title ?? '—',
    sectionId: reg.sectionId,
    sectionName: section?.name ?? '—',
    yearLabel: year?.label ?? 'Year III',
    topic: reg.topic,
    entries: reg.entries,
    summary: computeAttendanceSummary(reg.entries),
    lastModifiedAt: reg.lastModifiedAt,
    lastModifiedBy: reg.lastModifiedBy,
  };
}

export function getFacultyAttendancePayload(
  user: UserProfile,
  subjectId?: string,
  sectionId?: string,
  date?: string,
): FacultyAttendancePayload {
  const scope = getFacultyScope(user);
  const { allocations } = getFacultyAssignedAllocations(scope);

  const selectedAlloc =
    (subjectId && sectionId
      ? allocations.find((a) => a.subjectId === subjectId && a.sectionId === sectionId)
      : undefined) ?? allocations[0];

  if (subjectId && sectionId) {
    assertSubjectSectionAccess(scope, subjectId, sectionId);
  }

  const targetDate = date || '2026-12-02';
  let activeSession: FacultyAttendanceSessionDetail | null = null;
  let rosterDefaults: StudentAttendanceEntry[] = [];

  if (selectedAlloc) {
    const existing = facultyAttendanceRegisters.find(
      (r) =>
        r.subjectId === selectedAlloc.subjectId &&
        r.sectionId === selectedAlloc.sectionId &&
        r.date === targetDate,
    );
    const sectionRoster = hodStudents.filter((s) => s.sectionId === selectedAlloc.sectionId);

    rosterDefaults = sectionRoster.map((stu) => {
      const prior = existing?.entries.find((e) => e.studentId === stu.id);
      return (
        prior ?? {
          studentId: stu.id,
          registerNumber: stu.registerNumber,
          studentName: stu.fullName,
          status: 'Present',
          remarks: '',
        }
      );
    });

    if (existing) {
      activeSession = buildSessionDetail({
        ...existing,
        entries: rosterDefaults,
      });
    }
  }

  const summaries: FacultyAttendanceSummaryItem[] = allocations.map((alloc) => {
    const matchingRegs = facultyAttendanceRegisters.filter(
      (r) => r.subjectId === alloc.subjectId && r.sectionId === alloc.sectionId,
    );
    const secStudents = hodStudents.filter((s) => s.sectionId === alloc.sectionId);
    const below75 = secStudents.filter((s) => s.attendancePct < 75).length;

    const avgFromSessions =
      matchingRegs.length > 0
        ? Number(
            (
              matchingRegs.reduce(
                (sum, r) => sum + computeAttendanceSummary(r.entries).attendancePct,
                0,
              ) / matchingRegs.length
            ).toFixed(1),
          )
        : alloc.avgAttendancePct;

    return {
      subjectId: alloc.subjectId,
      subjectCode: alloc.subjectCode,
      subjectTitle: alloc.subjectTitle,
      sectionId: alloc.sectionId,
      sectionLabel: `${alloc.yearLabel} · ${alloc.sectionName}`,
      sessionsConducted: matchingRegs.length,
      avgAttendancePct: avgFromSessions,
      studentsBelow75: below75,
    };
  });

  const scopedCodes = new Set(allocations.map((a) => a.subjectCode));
  const auditTrail = facultyAttendanceAuditTrail.filter((entry) => scopedCodes.has(entry.subjectCode));

  return {
    allocations,
    activeSession,
    rosterDefaults,
    summaries,
    auditTrail,
  };
}

export function saveFacultyAttendanceSession(
  user: UserProfile,
  input: {
    subjectId: string;
    sectionId: string;
    date: string;
    topic: string;
    auditReason: string;
    entries: Array<{ studentId: string; status: AttendanceMarkStatus; remarks?: string }>;
  },
): FacultyAttendanceSessionDetail {
  const scope = getFacultyScope(user);
  assertSubjectSectionAccess(scope, input.subjectId, input.sectionId);

  const subject = hodSubjects.find((s) => s.id === input.subjectId);
  const section = hodSections.find((s) => s.id === input.sectionId);
  const year = hodAcademicYears.find((y) => y.id === section?.academicYearId);
  if (!subject || !section) {
    throw new FacultyPermissionError('Subject or section not found.', 404, 'NOT_FOUND');
  }

  const validStatuses: AttendanceMarkStatus[] = ['Present', 'Absent', 'Late', 'OD', 'Leave'];
  const sectionStudents = hodStudents.filter((s) => s.sectionId === section.id);
  const studentMap = new Map(sectionStudents.map((s) => [s.id, s]));

  const normalizedEntries: StudentAttendanceEntry[] = [];
  for (const item of input.entries) {
    const stu = studentMap.get(item.studentId);
    if (!stu) {
      throw new FacultyPermissionError(
        'Attendance entry contains a student outside the assigned section.',
        403,
        'STUDENT_FORBIDDEN',
      );
    }
    if (!validStatuses.includes(item.status)) {
      throw new FacultyPermissionError(`Invalid attendance status: ${item.status}`, 400, 'VALIDATION_ERROR');
    }
    normalizedEntries.push({
      studentId: stu.id,
      registerNumber: stu.registerNumber,
      studentName: stu.fullName,
      status: item.status,
      remarks: (item.remarks ?? '').trim(),
    });
  }

  const existing = facultyAttendanceRegisters.find(
    (r) => r.subjectId === subject.id && r.sectionId === section.id && r.date === input.date,
  );
  const summary = computeAttendanceSummary(normalizedEntries);
  const nowIso = new Date().toISOString();

  if (existing) {
    const changes: string[] = [];
    for (const nextEntry of normalizedEntries) {
      const prev = existing.entries.find((e) => e.studentId === nextEntry.studentId);
      if (prev && prev.status !== nextEntry.status) {
        changes.push(`${nextEntry.studentName} (${prev.status} -> ${nextEntry.status})`);
      }
    }

    if (changes.length > 0 && input.auditReason.trim().length < 4) {
      throw new FacultyPermissionError(
        'Provide an audit reason (at least 4 characters) when modifying recorded attendance.',
        400,
        'AUDIT_REASON_REQUIRED',
      );
    }

    existing.topic = input.topic.trim() || existing.topic;
    existing.entries = normalizedEntries;
    existing.lastModifiedAt = nowIso;
    existing.lastModifiedBy = user.fullName;

    facultyAttendanceAuditTrail.unshift({
      id: `aud_att_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: nowIso,
      date: input.date,
      subjectCode: subject.code,
      sectionLabel: `${year?.label ?? 'Year III'} · ${section.name}`,
      actorName: user.fullName,
      action: 'Register Edited',
      reason: input.auditReason.trim() || 'Attendance register updated',
      changesSummary:
        changes.length > 0
          ? `${changes.slice(0, 3).join(', ')}${changes.length > 3 ? ` (+${changes.length - 3} more)` : ''}`
          : `Updated topic/remarks (${summary.attendancePct}%)`,
    });

    const hodSess = hodAttendanceSessions.find(
      (s) => s.subjectId === subject.id && s.sectionId === section.id && s.date === input.date,
    );
    if (hodSess) {
      hodSess.topic = existing.topic;
      hodSess.presentCount = summary.present + summary.late + summary.od;
      hodSess.totalStudents = summary.total;
    }

    recordAuditEntry(
      user,
      'Attendance',
      'Edited Session Attendance Register',
      `${subject.code} · ${section.name} (${input.date})`,
      input.auditReason.trim() || 'Register updated.',
    );

    return buildSessionDetail(existing);
  }

  const created: StoredAttendanceRegister = {
    id: `att_${crypto.randomBytes(4).toString('hex')}`,
    date: input.date,
    subjectId: subject.id,
    sectionId: section.id,
    facultyId: scope.facultyRecordId || user.id,
    topic: input.topic.trim() || `${subject.code} Scheduled Session`,
    entries: normalizedEntries,
    lastModifiedAt: nowIso,
    lastModifiedBy: user.fullName,
  };
  facultyAttendanceRegisters.unshift(created);

  hodAttendanceSessions.unshift({
    id: created.id,
    date: input.date,
    batchId: section.batchId,
    academicYearId: section.academicYearId,
    sectionId: section.id,
    subjectId: subject.id,
    facultyId: scope.facultyRecordId || user.id,
    topic: created.topic,
    presentCount: summary.present + summary.late + summary.od,
    totalStudents: summary.total,
    status: 'Submitted',
  });

  facultyAttendanceAuditTrail.unshift({
    id: `aud_att_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: nowIso,
    date: input.date,
    subjectCode: subject.code,
    sectionLabel: `${year?.label ?? 'Year III'} · ${section.name}`,
    actorName: user.fullName,
    action: 'Session Recorded',
    reason: input.auditReason.trim() || 'Daily session attendance recorded',
    changesSummary: `${summary.present} Present, ${summary.absent} Absent, ${summary.late} Late, ${summary.od} OD, ${summary.leave} Leave (${summary.attendancePct}%)`,
  });

  return buildSessionDetail(created);
}

// ---------- Assignments & Submission Evaluation ----------
export function getFacultyAssignments(user: UserProfile): FacultyAssignmentRecord[] {
  const scope = getFacultyScope(user);
  return facultyAssignments.filter(
    (a) => canFacultyAccessSubject(scope, a.subjectId) && canFacultyAccessSection(scope, a.sectionId),
  );
}

export function createFacultyAssignment(
  user: UserProfile,
  input: {
    title: string;
    subjectId: string;
    sectionId: string;
    description: string;
    deadline: string;
    maxMarks: number;
    resources: Array<{ label: string; url: string; type: AssignmentResource['type'] }>;
  },
): FacultyAssignmentRecord {
  const scope = getFacultyScope(user);
  assertSubjectSectionAccess(scope, input.subjectId, input.sectionId);

  const subject = hodSubjects.find((s) => s.id === input.subjectId);
  const section = hodSections.find((s) => s.id === input.sectionId);
  const year = hodAcademicYears.find((y) => y.id === section?.academicYearId);
  if (!subject || !section) {
    throw new FacultyPermissionError('Subject or section not found.', 404, 'NOT_FOUND');
  }

  if (input.title.trim().length < 4) {
    throw new FacultyPermissionError('Assignment title must be at least 4 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!input.deadline) {
    throw new FacultyPermissionError('Submission deadline date is required.', 400, 'VALIDATION_ERROR');
  }
  if (!Number.isFinite(input.maxMarks) || input.maxMarks < 1 || input.maxMarks > 100) {
    throw new FacultyPermissionError('Maximum marks must be between 1 and 100.', 400, 'VALIDATION_ERROR');
  }

  const assignmentId = `asg_${crypto.randomBytes(4).toString('hex')}`;
  const sectionStudents = hodStudents.filter((s) => s.sectionId === section.id);

  const created: FacultyAssignmentRecord = {
    id: assignmentId,
    title: input.title.trim(),
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectTitle: subject.title,
    sectionId: section.id,
    sectionLabel: `${year?.label ?? 'Year III'} · ${section.name}`,
    description: input.description.trim() || 'Complete the coursework deliverable before the deadline.',
    deadline: input.deadline,
    maxMarks: input.maxMarks,
    resources: input.resources.map((res, idx) => ({
      id: `res_${crypto.randomBytes(3).toString('hex')}_${idx}`,
      label: res.label.trim(),
      url: res.url.trim(),
      type: res.type,
    })),
    status: 'Open',
    createdAt: new Date().toISOString(),
    submissions: sectionStudents.map((stu) => ({
      id: `asub_${crypto.randomBytes(3).toString('hex')}`,
      assignmentId,
      studentId: stu.id,
      registerNumber: stu.registerNumber,
      studentName: stu.fullName,
      sectionName: section.name,
      submittedAt: null,
      artifactUrl: '',
      artifactLabel: 'Awaiting upload',
      status: 'Pending',
      marksAwarded: null,
      feedback: '',
      evaluatedAt: null,
    })),
  };

  facultyAssignments.unshift(created);
  return created;
}

export function evaluateAssignmentSubmission(
  user: UserProfile,
  assignmentId: string,
  submissionId: string,
  marksAwarded: number,
  feedback: string,
): FacultyAssignmentRecord {
  const scope = getFacultyScope(user);
  const assignment = facultyAssignments.find((a) => a.id === assignmentId);
  if (!assignment) {
    throw new FacultyPermissionError('Assignment not found.', 404, 'NOT_FOUND');
  }
  assertSubjectSectionAccess(scope, assignment.subjectId, assignment.sectionId);

  const submission = assignment.submissions.find((s) => s.id === submissionId);
  if (!submission) {
    throw new FacultyPermissionError('Submission not found.', 404, 'NOT_FOUND');
  }

  if (!Number.isFinite(marksAwarded) || marksAwarded < 0 || marksAwarded > assignment.maxMarks) {
    throw new FacultyPermissionError(
      `Marks must be between 0 and ${assignment.maxMarks}.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  submission.marksAwarded = marksAwarded;
  submission.feedback = feedback.trim();
  submission.status = 'Evaluated';
  submission.evaluatedAt = new Date().toISOString();
  return assignment;
}

// ---------- Leaderboard (Role-Scoped for Faculty, Department-wide for HOD/Student) ----------
export function getLeaderboardPayload(
  user: UserProfile,
  subjectCodeFilter?: string,
  sectionIdFilter?: string,
  exerciseIdFilter?: string,
): LeaderboardPayload {
  const isFaculty = user.role === 'FACULTY';
  const isStudent = user.role === 'STUDENT';
  const scope = isFaculty ? getFacultyScope(user) : null;

  if (isFaculty && scope && sectionIdFilter && sectionIdFilter !== 'ALL') {
    assertSectionAccess(scope, sectionIdFilter);
  }

  const allowedSubjects = isFaculty && scope
    ? hodSubjects.filter((s) => canFacultyAccessSubject(scope, s.id))
    : hodSubjects;
  const allowedSections = isFaculty && scope
    ? hodSections.filter((s) => canFacultyAccessSection(scope, s.id))
    : hodSections;

  const availableExercises = facultyExercises
    .filter((ex) => {
      if (isFaculty && scope) {
        return canFacultyAccessSubject(scope, ex.subjectId);
      }
      if (isStudent) {
        const meta = exerciseResultsMeta.get(ex.id);
        return ex.status !== 'Draft' && (meta?.visibility.showRankOnLeaderboard ?? true);
      }
      return true;
    })
    .filter((ex) => !subjectCodeFilter || subjectCodeFilter === 'ALL' || ex.subjectCode === subjectCodeFilter)
    .map((ex) => ({
      id: ex.id,
      exerciseCode: ex.exerciseCode,
      title: ex.title,
      subjectCode: ex.subjectCode,
    }));

  const selectedExercise =
    exerciseIdFilter && exerciseIdFilter !== 'ALL'
      ? facultyExercises.find((e) => e.id === exerciseIdFilter)
      : undefined;

  if (selectedExercise && isFaculty && scope && !canFacultyAccessSubject(scope, selectedExercise.subjectId)) {
    throw new FacultyPermissionError(
      'You do not have permission to view rankings for this examination.',
      403,
      'EXERCISE_FORBIDDEN',
    );
  }

  const selectedExerciseMeta = selectedExercise ? exerciseResultsMeta.get(selectedExercise.id) : undefined;
  const studentHiddenByVisibility =
    isStudent &&
    Boolean(selectedExercise) &&
    selectedExerciseMeta?.visibility.showRankOnLeaderboard === false;

  const candidateStudents = hodStudents.filter((stu) => {
    if (isFaculty && scope && !canFacultyAccessSection(scope, stu.sectionId)) {
      return false;
    }
    if (sectionIdFilter && sectionIdFilter !== 'ALL' && stu.sectionId !== sectionIdFilter) {
      return false;
    }
    if (selectedExercise) {
      if (selectedExercise.targetMode === 'SelectedStudents') {
        if (!selectedExercise.targetStudentIds.includes(stu.id)) return false;
      } else if (!selectedExercise.targetSectionIds.includes(stu.sectionId)) {
        return false;
      }
    }
    return stu.status === 'Active';
  });

  const rawEntries: Omit<LeaderboardEntry, 'rank'>[] = studentHiddenByVisibility
    ? []
    : candidateStudents
        .map((stu) => {
          const sec = hodSections.find((s) => s.id === stu.sectionId);
          const yr = hodAcademicYears.find((y) => y.id === stu.academicYearId);
          const matchingSubs = exerciseSubmissions.filter((sub) => {
            if (sub.studentId !== stu.id) return false;
            const ex = facultyExercises.find((e) => e.id === sub.exerciseId);
            if (!ex) return false;
            if (isFaculty && scope && !canFacultyAccessSubject(scope, ex.subjectId)) return false;
            if (isStudent) {
              const meta = exerciseResultsMeta.get(ex.id);
              if (meta && !meta.visibility.showRankOnLeaderboard) return false;
            }
            if (selectedExercise && ex.id !== selectedExercise.id) {
              return false;
            }
            if (subjectCodeFilter && subjectCodeFilter !== 'ALL' && ex.subjectCode !== subjectCodeFilter) {
              return false;
            }
            return true;
          });

          if (selectedExercise && matchingSubs.length === 0) {
            return null;
          }

          const totalPoints =
            matchingSubs.length > 0
              ? matchingSubs.reduce((sum, s) => sum + s.marksObtained, 0)
              : Math.round(stu.cgpa * 6);
          const maxPoints =
            matchingSubs.length > 0
              ? matchingSubs.reduce((sum, s) => sum + s.totalMarks, 0)
              : 60;
          const accuracyPct =
            maxPoints > 0 ? Number(((totalPoints / maxPoints) * 100).toFixed(1)) : 0;

          return {
            studentId: stu.id,
            registerNumber: stu.registerNumber,
            studentName: stu.fullName,
            sectionId: stu.sectionId,
            sectionLabel: sec ? `${yr?.label ?? 'Year'} · ${sec.name}` : 'CSE',
            subjectCode:
              selectedExercise?.subjectCode ??
              (subjectCodeFilter && subjectCodeFilter !== 'ALL' ? subjectCodeFilter : 'ALL'),
            exercisesSolved: matchingSubs.filter((s) => s.executionStatus === 'Accepted').length,
            accuracyPct,
            totalPoints,
            maxPoints,
            streakCount: Math.max(1, Math.round(stu.attendancePct / 20)),
          };
        })
        .filter((entry): entry is Omit<LeaderboardEntry, 'rank'> => entry !== null);

  const sorted = rawEntries
    .sort((a, b) => b.totalPoints - a.totalPoints || b.accuracyPct - a.accuracyPct)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  let currentUserStanding: LeaderboardPayload['currentUserStanding'] = null;
  if (isStudent) {
    const matchedStudent = hodStudents.find(
      (s) =>
        s.registerNumber.toUpperCase() === user.employeeOrRollCode.trim().toUpperCase() ||
        s.email.toLowerCase() === user.email.toLowerCase(),
    );
    if (matchedStudent) {
      const found = sorted.find((e) => e.studentId === matchedStudent.id);
      currentUserStanding = {
        rank: found?.rank ?? null,
        totalPoints: found?.totalPoints ?? 0,
        maxPoints: found?.maxPoints ?? 0,
        accuracyPct: found?.accuracyPct ?? 0,
        hiddenByVisibility: studentHiddenByVisibility,
      };
    }
  }

  return {
    scopeLabel: isFaculty
      ? 'Assigned CSE Sections Leaderboard'
      : selectedExercise
        ? `${selectedExercise.exerciseCode} · Examination Leaderboard`
        : 'CSE Department Coding Leaderboard',
    entries: sorted,
    availableSubjects: allowedSubjects.map((s) => ({ code: s.code, title: s.title })),
    availableSections: allowedSections.map((s) => {
      const yr = hodAcademicYears.find((y) => y.id === s.academicYearId);
      return { id: s.id, label: `${yr?.label ?? 'Year'} · ${s.name}` };
    }),
    availableExercises,
    currentUserStanding,
  };
}
