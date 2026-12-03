import crypto from 'node:crypto';
import type {
  AttendanceMarkStatus,
  ExerciseSubmissionRecord,
  ProgrammingExercise,
  QuestionExecutionOutcome,
  SupportedProgrammingLanguage,
} from '../src/shared/facultyTypes';
import type { StudentRecord, SubjectRecord } from '../src/shared/hodTypes';
import type {
  StudentAssignmentItem,
  StudentAssignmentsPayload,
  StudentAttendancePayload,
  StudentAttendanceSessionRecord,
  StudentDashboardFullPayload,
  StudentExerciseListItem,
  StudentExercisesPayload,
  StudentExerciseSessionPayload,
  StudentExerciseSubmissionSummary,
  StudentExerciseValidationResult,
  StudentLearningMaterial,
  StudentProfilePayload,
  StudentPublishedExamResult,
  StudentQuestionSubmissionView,
  StudentResultsPayload,
  StudentSampleRunResult,
  StudentSavedAnswer,
  StudentSubjectAttendanceSummary,
  StudentSubjectItem,
  StudentSubjectsPayload,
} from '../src/shared/studentTypes';
import type { UserProfile } from '../src/shared/types';
import {
  computePartialQuestionMarks,
  computeRemainingSeconds,
  computeServerExpiryIso,
  getStarterCodeTemplate,
  isSupportedLanguage,
  scaleExamTotalMarks,
  SUPPORTED_LANGUAGES,
} from '../src/utils/examHelpers';
import { sanitizeExternalUrl } from '../src/utils/facultyHelpers';
import {
  computeStudentAttendanceCounts,
  findImmutableAcademicAttempt,
  isStudentAssignedToExercise,
  stripHiddenTestCasesForStudent,
  validateExerciseEligibility,
} from '../src/utils/studentHelpers';
import { findUserById } from './auth';
import { ACTIVE_TERM, SAMPLE_COLLEGE, SAMPLE_DEPARTMENT } from './data';
import {
  executeInIsolatedService,
  getExecutionServiceStatus,
} from './executionServiceClient';
import {
  exerciseResultsMeta,
  exerciseSubmissions,
  facultyAssignments,
  facultyAttendanceRegisters,
  facultyExercises,
  facultyQuestions,
} from './facultyStore';
import {
  hodAcademicYears,
  hodBatches,
  hodFaculty,
  hodSections,
  hodStudents,
  hodSubjects,
  recordAuditEntry,
} from './hodStore';

export class StudentPermissionError extends Error {
  statusCode: number;
  errorCode: string;

  constructor(message: string, statusCode = 403, errorCode = 'FORBIDDEN') {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export function resolveStudentForSession(user: UserProfile): StudentRecord {
  const byReg = hodStudents.find(
    (s) => s.registerNumber.toUpperCase() === user.employeeOrRollCode.trim().toUpperCase(),
  );
  const matched =
    byReg ?? hodStudents.find((s) => s.email.toLowerCase() === user.email.trim().toLowerCase());

  if (!matched) {
    throw new StudentPermissionError(
      'Authenticated student profile could not be matched to an active department roster.',
      403,
      'STUDENT_NOT_FOUND',
    );
  }
  return matched;
}

const SUBJECT_SCHEDULE_SLOTS: Record<string, string> = {
  sub_cs301__sec_3a: 'Mon / Thu · 09:00 AM',
  sub_cs302__sec_3a: 'Mon / Wed · 11:00 AM',
  sub_cs304__sec_3a: 'Tue / Fri · 01:30 PM',
  sub_cs306__sec_3a: 'Wed / Fri · 03:15 PM',
  sub_cs511__sec_3a: 'Thu · 02:00 PM',
  sub_cs302__sec_3b: 'Tue / Thu · 10:00 AM',
  sub_cs304__sec_3b: 'Wed / Fri · 02:15 PM',
  sub_cs511__sec_3b: 'Fri · 09:30 AM',
};

const SUBJECT_SYLLABUS_SUMMARIES: Record<string, string> = {
  CS301: 'Instruction pipelines, cache coherence, virtual memory mapping, and RISC processor datapaths.',
  CS302: 'Asymptotic complexity, balanced search trees, graph traversals, greedy optimization, and dynamic programming.',
  CS304: 'Relational algebra, BCNF normalization, B+ tree indexing, transaction isolation, and query optimization.',
  CS306: 'Agile verification, domain modeling, automated unit/integration testing, and software release governance.',
  CS511: 'Process scheduling simulators, POSIX synchronization primitives, deadlock detection, and memory allocators.',
  CS201: 'Propositional logic, graph theory, inheritance hierarchies, and design contracts.',
  CS101: 'Structured C programming, pointer arithmetic, recursion, and dynamic memory safety.',
  CS402: 'Consensus protocols, replication logs, partitioning, and resilient microservice patterns.',
};

const SUBJECT_LEARNING_MATERIALS: Record<string, StudentLearningMaterial[]> = {
  CS301: [
    {
      id: 'mat_cs301_1',
      title: 'Unit III · Cache Coherence & MESI Protocol Slides',
      kind: 'Reference Deck',
      url: 'https://curriculum.cse.edu/cs301/cache-coherence-slides.pdf',
      uploadedBy: 'Dr. Priya Nair',
      updatedAt: '2026-11-28',
    },
    {
      id: 'mat_cs301_2',
      title: 'Pipeline Hazard Detection Workbook',
      kind: 'Lecture Notes',
      url: 'https://curriculum.cse.edu/cs301/pipeline-hazards-notes.pdf',
      uploadedBy: 'Dr. Priya Nair',
      updatedAt: '2026-11-24',
    },
  ],
  CS302: [
    {
      id: 'mat_cs302_1',
      title: 'AVL, Red-Black & Graph Traversal Lecture Notes',
      kind: 'Lecture Notes',
      url: 'https://curriculum.cse.edu/cs302/trees-graphs-handbook.pdf',
      uploadedBy: 'Prof. Marcus Sterling',
      updatedAt: '2026-12-01',
    },
    {
      id: 'mat_cs302_2',
      title: 'Standard Graph & BST Java/Python Reference Templates',
      kind: 'Code Repository',
      url: 'https://git.cse.edu/cs302/dsa-reference-templates',
      uploadedBy: 'Prof. Marcus Sterling',
      updatedAt: '2026-11-29',
    },
  ],
  CS304: [
    {
      id: 'mat_cs304_1',
      title: 'BCNF Decomposition & Functional Dependency Guide',
      kind: 'Lecture Notes',
      url: 'https://curriculum.cse.edu/cs304/bcnf-closure-guide.pdf',
      uploadedBy: 'Prof. Marcus Sterling',
      updatedAt: '2026-11-27',
    },
    {
      id: 'mat_cs304_2',
      title: 'Window Functions & Query Cost Lab Manual',
      kind: 'Lab Manual',
      url: 'https://curriculum.cse.edu/cs304/sql-analytics-lab.pdf',
      uploadedBy: 'Prof. Marcus Sterling',
      updatedAt: '2026-11-25',
    },
  ],
  CS306: [
    {
      id: 'mat_cs306_1',
      title: 'Integration Testing & Architecture Blueprints',
      kind: 'Reference Deck',
      url: 'https://curriculum.cse.edu/cs306/testing-blueprints.pdf',
      uploadedBy: 'Dr. Hannah Brooks',
      updatedAt: '2026-11-26',
    },
  ],
  CS511: [
    {
      id: 'mat_cs511_1',
      title: 'CPU Scheduling & Semaphore Lab Manual',
      kind: 'Lab Manual',
      url: 'https://curriculum.cse.edu/cs511/os-scheduling-lab.pdf',
      uploadedBy: 'Prof. Marcus Sterling',
      updatedAt: '2026-11-30',
    },
  ],
};

function getEnrolledSubjectsForStudent(student: StudentRecord): SubjectRecord[] {
  return hodSubjects.filter(
    (sub) =>
      sub.status === 'Active' &&
      sub.assignedSectionIds.includes(student.sectionId) &&
      sub.academicYearId === student.academicYearId,
  );
}

function resolvePrimaryFacultyForSubject(subject: SubjectRecord, sectionId: string) {
  const candidates = hodFaculty.filter((f) => subject.assignedFacultyIds.includes(f.id));
  const sectionAligned = candidates.find((f) =>
    f.assignedAllocations.some((a) => a.sectionId === sectionId),
  );
  return sectionAligned ?? candidates[0] ?? hodFaculty[0];
}

// Baseline historical classroom attendance sessions for Semester V (Section A & Section B)
// Merged cleanly with live facultyAttendanceRegisters so any faculty updates reflect immediately.
const BASELINE_CLASSROOM_SESSIONS: Array<{
  id: string;
  date: string;
  subjectId: string;
  sectionId: string;
  facultyName: string;
  topic: string;
  defaultStatusByStudent: Record<string, AttendanceMarkStatus>;
  remarksByStudent?: Record<string, string>;
}> = [
  {
    id: 'base_att_1124_cs301',
    date: '2026-11-24',
    subjectId: 'sub_cs301',
    sectionId: 'sec_3a',
    facultyName: 'Dr. Priya Nair',
    topic: 'Instruction Pipelining & Data Hazards',
    defaultStatusByStudent: { stu_01: 'Present', stu_02: 'Present', stu_03: 'Present' },
  },
  {
    id: 'base_att_1125_cs302',
    date: '2026-11-25',
    subjectId: 'sub_cs302',
    sectionId: 'sec_3a',
    facultyName: 'Prof. Marcus Sterling',
    topic: 'Binary Search Tree Deletion Cases',
    defaultStatusByStudent: { stu_01: 'Present', stu_02: 'Late', stu_03: 'Present' },
  },
  {
    id: 'base_att_1126_cs304',
    date: '2026-11-26',
    subjectId: 'sub_cs304',
    sectionId: 'sec_3a',
    facultyName: 'Prof. Marcus Sterling',
    topic: 'SQL Window Functions & Partitioning',
    defaultStatusByStudent: { stu_01: 'Late', stu_02: 'Present', stu_03: 'Present' },
    remarksByStudent: { stu_01: 'Arrived 7 minutes after bell' },
  },
  {
    id: 'base_att_1127_cs511',
    date: '2026-11-27',
    subjectId: 'sub_cs511',
    sectionId: 'sec_3a',
    facultyName: 'Prof. Marcus Sterling',
    topic: 'Round-Robin Scheduling Queue Lab',
    defaultStatusByStudent: { stu_01: 'OD', stu_02: 'Present', stu_03: 'Present' },
    remarksByStudent: { stu_01: 'Approved ACM Regional Programming Contest Duty' },
  },
  {
    id: 'base_att_1128_cs306',
    date: '2026-11-28',
    subjectId: 'sub_cs306',
    sectionId: 'sec_3a',
    facultyName: 'Dr. Hannah Brooks',
    topic: 'Sprint Retrospectives & Defect Triage',
    defaultStatusByStudent: { stu_01: 'Leave', stu_02: 'Present', stu_03: 'Present' },
    remarksByStudent: { stu_01: 'Approved family travel leave' },
  },
  {
    id: 'base_att_1129_cs304',
    date: '2026-11-29',
    subjectId: 'sub_cs304',
    sectionId: 'sec_3a',
    facultyName: 'Prof. Marcus Sterling',
    topic: 'Multi-Granularity Locking & Isolation',
    defaultStatusByStudent: { stu_01: 'Absent', stu_02: 'Present', stu_03: 'Present' },
    remarksByStudent: { stu_01: 'Unexcused morning session miss' },
  },
  {
    id: 'base_att_1130_cs302',
    date: '2026-11-30',
    subjectId: 'sub_cs302',
    sectionId: 'sec_3a',
    facultyName: 'Prof. Marcus Sterling',
    topic: 'BFS & Shortest Unweighted Paths',
    defaultStatusByStudent: { stu_01: 'Present', stu_02: 'Present', stu_03: 'Present' },
  },
  {
    id: 'base_att_1201_cs301',
    date: '2026-12-01',
    subjectId: 'sub_cs301',
    sectionId: 'sec_3a',
    facultyName: 'Dr. Priya Nair',
    topic: 'Cache Coherence Protocols',
    defaultStatusByStudent: { stu_01: 'Present', stu_02: 'Absent', stu_03: 'Present' },
  },
  {
    id: 'base_att_1201_cs306',
    date: '2026-12-01',
    subjectId: 'sub_cs306',
    sectionId: 'sec_3a',
    facultyName: 'Dr. Hannah Brooks',
    topic: 'Automated Integration & Contract Testing',
    defaultStatusByStudent: { stu_01: 'Present', stu_02: 'Present', stu_03: 'Present' },
  },
  {
    id: 'base_att_1202_cs304',
    date: '2026-12-02',
    subjectId: 'sub_cs304',
    sectionId: 'sec_3a',
    facultyName: 'Prof. Marcus Sterling',
    topic: 'B+ Tree Leaf Splitting & Cost Estimation',
    defaultStatusByStudent: { stu_01: 'Present', stu_02: 'Present', stu_03: 'Present' },
  },
];

// ---------- 1. Student Attendance ----------
export function getStudentAttendancePayload(user: UserProfile): StudentAttendancePayload {
  const student = resolveStudentForSession(user);
  const enrolledSubjects = getEnrolledSubjectsForStudent(student);
  const subjectById = new Map(enrolledSubjects.map((s) => [s.id, s]));

  // Live registers first (keyed by date__subjectId) so faculty edits override baseline
  const liveMap = new Map<string, StudentAttendanceSessionRecord>();
  for (const reg of facultyAttendanceRegisters) {
    if (reg.sectionId !== student.sectionId) continue;
    const stuEntry = reg.entries.find((e) => e.studentId === student.id);
    if (!stuEntry) continue;
    const subj = subjectById.get(reg.subjectId) ?? hodSubjects.find((s) => s.id === reg.subjectId);
    if (!subj) continue;

    const key = `${reg.date}__${reg.subjectId}`;
    liveMap.set(key, {
      id: reg.id,
      date: reg.date,
      subjectId: reg.subjectId,
      subjectCode: subj.code,
      subjectTitle: subj.title,
      topic: reg.topic,
      facultyName: reg.lastModifiedBy,
      status: stuEntry.status,
      remarks: stuEntry.remarks,
    });
  }

  for (const base of BASELINE_CLASSROOM_SESSIONS) {
    if (base.sectionId !== student.sectionId) continue;
    const key = `${base.date}__${base.subjectId}`;
    if (liveMap.has(key)) continue;
    const subj = subjectById.get(base.subjectId);
    if (!subj) continue;

    liveMap.set(key, {
      id: base.id,
      date: base.date,
      subjectId: base.subjectId,
      subjectCode: subj.code,
      subjectTitle: subj.title,
      topic: base.topic,
      facultyName: base.facultyName,
      status: base.defaultStatusByStudent[student.id] ?? 'Present',
      remarks: base.remarksByStudent?.[student.id] ?? '',
    });
  }

  const records = Array.from(liveMap.values()).sort((a, b) => b.date.localeCompare(a.date));
  const overallCounts = computeStudentAttendanceCounts(records.map((r) => r.status));

  const subjectSummaries: StudentSubjectAttendanceSummary[] = enrolledSubjects.map((subj) => {
    const subjRecords = records.filter((r) => r.subjectId === subj.id);
    const counts = computeStudentAttendanceCounts(subjRecords.map((r) => r.status));
    const faculty = resolvePrimaryFacultyForSubject(subj, student.sectionId);
    const pct = subjRecords.length > 0 ? counts.attendancePct : student.attendancePct;
    return {
      subjectId: subj.id,
      subjectCode: subj.code,
      subjectTitle: subj.title,
      facultyName: faculty?.fullName ?? 'Department Faculty',
      totalSessions: counts.total,
      presentCount: counts.present,
      absentCount: counts.absent,
      lateCount: counts.late,
      odCount: counts.od,
      leaveCount: counts.leave,
      attendancePct: pct,
      standing: pct >= 75 ? 'Good Standing' : 'Watchlist',
    };
  });

  const overallPct = records.length > 0 ? overallCounts.attendancePct : student.attendancePct;

  return {
    overallPct,
    minimumRequiredPct: 75.0,
    eligibilityStatus: overallPct >= 75 ? 'Eligible' : 'Watchlist',
    counts: {
      total: overallCounts.total,
      present: overallCounts.present,
      absent: overallCounts.absent,
      late: overallCounts.late,
      od: overallCounts.od,
      leave: overallCounts.leave,
    },
    subjectSummaries,
    records,
  };
}

// ---------- 2. Student Subjects ----------
export function getStudentSubjectsPayload(user: UserProfile): StudentSubjectsPayload {
  const student = resolveStudentForSession(user);
  const year = hodAcademicYears.find((y) => y.id === student.academicYearId);
  const section = hodSections.find((s) => s.id === student.sectionId);
  const enrolled = getEnrolledSubjectsForStudent(student);

  const subjects: StudentSubjectItem[] = enrolled.map((subj) => {
    const faculty = resolvePrimaryFacultyForSubject(subj, student.sectionId);
    const pairKey = `${subj.id}__${student.sectionId}`;
    const rawMaterials = SUBJECT_LEARNING_MATERIALS[subj.code] ?? [];
    const safeMaterials = rawMaterials.filter((m) => sanitizeExternalUrl(m.url) !== null);

    return {
      id: subj.id,
      code: subj.code,
      title: subj.title,
      credits: subj.credits,
      type: subj.type,
      semesterNumber: subj.semesterNumber,
      facultyName: faculty?.fullName ?? 'Department Faculty',
      facultyDesignation: faculty?.designation ?? 'Faculty',
      facultySpecialization: faculty?.specialization ?? 'Computer Science & Engineering',
      facultyEmail: faculty?.email ?? 'cse@cse.edu',
      scheduleLabel: SUBJECT_SCHEDULE_SLOTS[pairKey] ?? 'Scheduled Weekly',
      roomNumber: section?.roomNumber ?? 'LH-204',
      syllabusOverview:
        SUBJECT_SYLLABUS_SUMMARIES[subj.code] ??
        'Core departmental curriculum and practical problem solving.',
      materials: safeMaterials,
    };
  });

  return {
    sectionLabel: `${year?.label ?? 'Year III'} · ${section?.name ?? 'Section A'}`,
    semesterLabel: year?.semesterLabel ?? 'Semester V',
    totalCredits: subjects.reduce((sum, s) => sum + s.credits, 0),
    subjects,
  };
}

// ---------- 3. Student Exercises (Sessions, Server Timer, Autosave, Isolated Run, Auto-Submit, History) ----------
interface ActiveExamSessionRecord {
  sessionId: string;
  studentId: string;
  exerciseId: string;
  attemptNumber: number;
  startedAt: string;
  expiresAt: string;
  questionOrder: string[];
  savedAnswers: Record<string, StudentSavedAnswer>;
  status: 'InProgress' | 'Submitted' | 'AutoSubmitted';
}

export const activeExamSessions = new Map<string, ActiveExamSessionRecord>();

function findActiveSessionForStudentExercise(
  studentId: string,
  exerciseId: string,
): ActiveExamSessionRecord | undefined {
  for (const session of activeExamSessions.values()) {
    if (
      session.studentId === studentId &&
      session.exerciseId === exerciseId &&
      session.status === 'InProgress'
    ) {
      return session;
    }
  }
  return undefined;
}

function getStudentAttemptsForExercise(studentId: string, exerciseId: string): ExerciseSubmissionRecord[] {
  return exerciseSubmissions
    .filter((sub) => sub.studentId === studentId && sub.exerciseId === exerciseId)
    .sort((a, b) => b.attemptNumber - a.attemptNumber);
}

function buildQuestionSubmissionViews(
  outcomes: QuestionExecutionOutcome[],
  showScore: boolean,
  showBreakdown: boolean,
): StudentQuestionSubmissionView[] {
  return outcomes.map((q) => ({
    questionId: q.questionId,
    questionTitle: q.questionTitle,
    language: q.language,
    verdict: q.verdict,
    passedTestCases: showBreakdown ? q.passedTestCases : null,
    totalTestCases: showBreakdown ? q.totalTestCases : null,
    marksAwarded: showScore ? q.marksAwarded : null,
    maxMarks: q.maxMarks,
    compileError: q.compileError,
    runtimeError: q.runtimeError,
    executionTimeMs: q.executionTimeMs,
    memoryUsedKb: q.memoryUsedKb,
    executionMode: q.executionMode,
  }));
}

function buildStudentSubmissionSummary(
  exercise: ProgrammingExercise,
  submission: ExerciseSubmissionRecord | undefined,
): StudentExerciseSubmissionSummary | null {
  if (!submission) return null;
  const meta = exerciseResultsMeta.get(exercise.id);
  const resultsPublished = Boolean(meta?.publishedToStudents);
  const showScore = resultsPublished && (meta?.visibility.showScoreToStudents ?? true);
  const showBreakdown = resultsPublished && (meta?.visibility.showTestCaseBreakdown ?? true);

  return {
    id: submission.id,
    sessionId: submission.sessionId,
    attemptNumber: submission.attemptNumber,
    passedTestCases: showBreakdown ? submission.passedTestCases : null,
    totalTestCases: showBreakdown ? submission.totalTestCases : null,
    marksObtained: showScore ? submission.marksObtained : null,
    totalMarks: submission.totalMarks,
    scorePct: showScore ? submission.scorePct : null,
    executionStatus: submission.executionStatus,
    executionMode: submission.executionMode,
    serviceConnected: submission.serviceConnected,
    autoSubmitted: submission.autoSubmitted,
    languagesUsed: submission.languagesUsed,
    submittedAt: submission.submittedAt,
    resultsPublished,
    questionResults: buildQuestionSubmissionViews(
      submission.questionResults ?? [],
      showScore,
      showBreakdown,
    ),
  };
}

function mapStudentExerciseItem(
  exercise: ProgrammingExercise,
  student: StudentRecord,
): StudentExerciseListItem {
  const attempts = getStudentAttemptsForExercise(student.id, exercise.id);
  const attemptsUsed = attempts.length;
  const eligibility = validateExerciseEligibility(
    exercise,
    student.id,
    student.sectionId,
    student.status,
    attemptsUsed,
  );
  const activeSession = findActiveSessionForStudentExercise(student.id, exercise.id);

  return {
    id: exercise.id,
    exerciseCode: exercise.exerciseCode,
    title: exercise.title,
    subjectCode: exercise.subjectCode,
    subjectTitle: exercise.subjectTitle,
    durationMinutes: exercise.durationMinutes,
    attemptLimit: exercise.attemptLimit,
    attemptsUsed,
    remainingAttempts: Math.max(0, exercise.attemptLimit - attemptsUsed),
    randomizeQuestions: exercise.randomizeQuestions,
    totalMarks: exercise.totalMarks,
    questionCount: exercise.questionIds.length,
    status: exercise.status,
    startTime: exercise.startTime,
    endTime: exercise.endTime,
    scheduledFor: exercise.scheduledFor,
    resultPublicationMode: exercise.resultPublicationMode,
    eligible: eligibility.eligible,
    eligibilityReason: eligibility.reason,
    hasActiveSession: Boolean(activeSession),
    latestSubmission: buildStudentSubmissionSummary(exercise, attempts[0]),
    submissionHistory: attempts
      .map((sub) => buildStudentSubmissionSummary(exercise, sub))
      .filter((item): item is StudentExerciseSubmissionSummary => Boolean(item)),
  };
}

function buildExamInstructions(exercise: ProgrammingExercise): string[] {
  return [
    `Server-controlled duration: ${exercise.durationMinutes} minutes from attempt start (capped at ${exercise.endTime.slice(0, 16).replace('T', ' ')} UTC).`,
    `Maximum allowed attempts: ${exercise.attemptLimit}. Duplicate submissions for the same session are blocked.`,
    exercise.randomizeQuestions
      ? 'Question order is randomized and locked for your session; all questions carry full listed marks.'
      : 'Questions are presented in standard assessment sequence.',
    'Code changes autosave automatically to the server while your timer is active.',
    'If the server countdown reaches 00:00, your latest saved code is automatically submitted.',
    'Hidden evaluation test cases remain strictly on the server and run only upon submission.',
  ];
}

async function evaluateAndRecordSubmission(
  user: UserProfile,
  student: StudentRecord,
  exercise: ProgrammingExercise,
  session: ActiveExamSessionRecord,
  answers: Array<{ questionId: string; language: string; sourceCode: string }>,
  autoSubmitted: boolean,
): Promise<ExerciseSubmissionRecord> {
  // Lock session synchronously before any async runner call to prevent duplicate submissions
  session.status = autoSubmitted ? 'AutoSubmitted' : 'Submitted';

  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  const orderedQuestions = session.questionOrder
    .map((qid) => facultyQuestions.find((q) => q.id === qid))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  const questionResults: QuestionExecutionOutcome[] = [];
  let totalPassedCases = 0;
  let totalCases = 0;
  let rawMarksObtained = 0;
  let rawMarksTotal = 0;
  const languagesUsedSet = new Set<SupportedProgrammingLanguage>();
  let anyServiceConnected = false;
  let anyCompileError = false;
  let anyRuntimeError = false;
  let anyTle = false;

  for (const question of orderedQuestions) {
    const submitted = answerMap.get(question.id) ?? session.savedAnswers[question.id];
    const fallbackLang: SupportedProgrammingLanguage =
      question.supportedLanguages[0] ?? SUPPORTED_LANGUAGES[3];
    const chosenLang =
      submitted && isSupportedLanguage(submitted.language) && question.supportedLanguages.includes(submitted.language)
        ? submitted.language
        : fallbackLang;
    const sourceCode = submitted?.sourceCode ?? getStarterCodeTemplate(chosenLang, question.title);
    languagesUsedSet.add(chosenLang);

    const allTestCases = [...question.sampleTestCases, ...question.hiddenTestCases];
    const execRes = await executeInIsolatedService({
      language: chosenLang,
      sourceCode,
      testCases: allTestCases,
      limits: {
        cpuCores: 1,
        timeLimitMs: question.timeLimitMs,
        memoryLimitMb: question.memoryLimitMb,
      },
    });

    if (execRes.serviceConnected) anyServiceConnected = true;
    if (execRes.verdict === 'Compilation Error') anyCompileError = true;
    if (execRes.verdict === 'Runtime Error') anyRuntimeError = true;
    if (execRes.verdict === 'Time Limit Exceeded') anyTle = true;

    const qMarksAwarded = computePartialQuestionMarks(
      execRes.passedCount,
      execRes.totalCount,
      question.marks,
    );

    totalPassedCases += execRes.passedCount;
    totalCases += execRes.totalCount;
    rawMarksObtained += qMarksAwarded;
    rawMarksTotal += question.marks;

    questionResults.push({
      questionId: question.id,
      questionTitle: question.title,
      language: chosenLang,
      passedTestCases: execRes.passedCount,
      totalTestCases: execRes.totalCount,
      marksAwarded: qMarksAwarded,
      maxMarks: question.marks,
      verdict: execRes.verdict,
      compileError: execRes.compileError,
      runtimeError: execRes.runtimeError,
      executionTimeMs: execRes.executionTimeMs,
      memoryUsedKb: execRes.memoryUsedKb,
      executionMode: execRes.executionMode,
      sourceCode,
    });
  }

  const finalMarks = scaleExamTotalMarks(rawMarksObtained, rawMarksTotal, exercise.totalMarks);
  const scorePct =
    exercise.totalMarks > 0 ? Number(((finalMarks / exercise.totalMarks) * 100).toFixed(1)) : 0;

  let executionStatus: ExerciseSubmissionRecord['executionStatus'] = 'Partial';
  if (!anyServiceConnected && totalPassedCases === totalCases && totalCases > 0) {
    executionStatus = 'Demonstration Preview';
  } else if (anyCompileError && totalPassedCases === 0) {
    executionStatus = 'Compilation Error';
  } else if (anyTle) {
    executionStatus = 'Time Limit';
  } else if (anyRuntimeError && totalPassedCases === 0) {
    executionStatus = 'Runtime Error';
  } else if (totalCases > 0 && totalPassedCases === totalCases) {
    executionStatus = 'Accepted';
  }

  const section = hodSections.find((s) => s.id === student.sectionId);
  const nowIso = new Date().toISOString();

  const createdSubmission: ExerciseSubmissionRecord = {
    id: `subm_ex_${crypto.randomBytes(4).toString('hex')}`,
    sessionId: session.sessionId,
    exerciseId: exercise.id,
    studentId: student.id,
    registerNumber: student.registerNumber,
    studentName: student.fullName,
    sectionId: student.sectionId,
    sectionName: section?.name ?? 'Section A',
    attemptNumber: session.attemptNumber,
    passedTestCases: totalPassedCases,
    totalTestCases: totalCases,
    marksObtained: finalMarks,
    totalMarks: exercise.totalMarks,
    scorePct,
    executionStatus,
    executionMode: anyServiceConnected ? 'isolated_service' : 'demonstration',
    serviceConnected: anyServiceConnected,
    autoSubmitted,
    languagesUsed: Array.from(languagesUsedSet),
    questionResults,
    submittedAt: nowIso,
    evaluatedAt: nowIso,
    facultyRemarks: autoSubmitted
      ? `Auto-submitted upon server timer deadline (${executionStatus}).`
      : anyServiceConnected
        ? `Evaluated via isolated sandbox service (${executionStatus}).`
        : `Recorded in Demonstration Mode (execution runner not connected; ${executionStatus}).`,
  };

  exerciseSubmissions.unshift(createdSubmission);
  recordAuditEntry(
    user,
    'Academics',
    autoSubmitted
      ? 'Auto-Submitted Programming Examination at Deadline'
      : 'Submitted Programming Examination Attempt',
    `${exercise.exerciseCode} · Attempt #${createdSubmission.attemptNumber}`,
    `${student.registerNumber} (${createdSubmission.executionStatus}, mode=${createdSubmission.executionMode}).`,
  );

  return createdSubmission;
}

export async function finalizeExpiredSessionsForStudent(
  student: StudentRecord,
  user: UserProfile,
): Promise<void> {
  const nowMs = Date.now();
  const expired: ActiveExamSessionRecord[] = [];
  for (const session of activeExamSessions.values()) {
    if (
      session.studentId === student.id &&
      session.status === 'InProgress' &&
      nowMs > Date.parse(session.expiresAt)
    ) {
      expired.push(session);
    }
  }

  for (const session of expired) {
    const exercise = facultyExercises.find((e) => e.id === session.exerciseId);
    if (!exercise) {
      session.status = 'AutoSubmitted';
      continue;
    }
    const savedList = session.questionOrder.map((qid) => {
      const saved = session.savedAnswers[qid];
      return {
        questionId: qid,
        language: saved?.language ?? 'Python',
        sourceCode: saved?.sourceCode ?? '',
      };
    });
    await evaluateAndRecordSubmission(user, student, exercise, session, savedList, true);
  }
}

export async function getStudentExercisesPayload(user: UserProfile): Promise<StudentExercisesPayload> {
  const student = resolveStudentForSession(user);
  await finalizeExpiredSessionsForStudent(student, user);

  const assigned = facultyExercises
    .filter(
      (ex) =>
        ex.status !== 'Draft' && isStudentAssignedToExercise(ex, student.id, student.sectionId),
    )
    .map((ex) => mapStudentExerciseItem(ex, student));

  return {
    exercises: assigned,
    executionService: getExecutionServiceStatus(),
  };
}

export async function validateStudentExerciseCode(
  user: UserProfile,
  rawCode: string,
): Promise<StudentExerciseValidationResult> {
  const student = resolveStudentForSession(user);
  await finalizeExpiredSessionsForStudent(student, user);

  const code = rawCode.trim().toUpperCase();
  if (!code) {
    throw new StudentPermissionError('Enter a valid exercise code to validate eligibility.', 400, 'VALIDATION_ERROR');
  }

  const executionService = getExecutionServiceStatus();
  const exercise = facultyExercises.find((e) => e.exerciseCode.toUpperCase() === code);
  if (!exercise) {
    return {
      eligible: false,
      reason: `No examination matches code "${code}". Verify the code shared by your course faculty.`,
      exercise: null,
      instructions: [],
      executionService,
    };
  }

  const mapped = mapStudentExerciseItem(exercise, student);
  return {
    eligible: mapped.eligible,
    reason: mapped.eligibilityReason,
    exercise: mapped,
    instructions: mapped.eligible ? buildExamInstructions(exercise) : [],
    executionService,
  };
}

export async function startStudentExerciseSession(
  user: UserProfile,
  exerciseId: string,
): Promise<StudentExerciseSessionPayload> {
  const student = resolveStudentForSession(user);
  await finalizeExpiredSessionsForStudent(student, user);

  const exercise = facultyExercises.find((e) => e.id === exerciseId);
  if (!exercise) {
    throw new StudentPermissionError('Requested programming exercise was not found.', 404, 'NOT_FOUND');
  }

  // Resume existing in-progress session if still valid on the server
  const existingSession = findActiveSessionForStudentExercise(student.id, exercise.id);
  const nowIso = new Date().toISOString();
  const nowMs = Date.parse(nowIso);

  if (existingSession && nowMs <= Date.parse(existingSession.expiresAt)) {
    const questions = existingSession.questionOrder
      .map((qid) => facultyQuestions.find((q) => q.id === qid))
      .filter((q): q is NonNullable<typeof q> => Boolean(q))
      .map(stripHiddenTestCasesForStudent);

    return {
      sessionId: existingSession.sessionId,
      exercise: mapStudentExerciseItem(exercise, student),
      attemptNumber: existingSession.attemptNumber,
      startedAt: existingSession.startedAt,
      serverNow: nowIso,
      expiresAt: existingSession.expiresAt,
      remainingSeconds: computeRemainingSeconds(existingSession.expiresAt, nowMs),
      resumed: true,
      instructions: buildExamInstructions(exercise),
      questions,
      savedAnswers: existingSession.savedAnswers,
      executionService: getExecutionServiceStatus(),
    };
  }

  const attempts = getStudentAttemptsForExercise(student.id, exercise.id);
  const eligibility = validateExerciseEligibility(
    exercise,
    student.id,
    student.sectionId,
    student.status,
    attempts.length,
    nowMs,
  );
  if (!eligibility.eligible) {
    throw new StudentPermissionError(eligibility.reason, 403, 'EXAM_INELIGIBLE');
  }

  const resolvedQuestions = exercise.questionIds
    .map((qid) => facultyQuestions.find((q) => q.id === qid))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  const orderedQuestions =
    exercise.randomizeQuestions && resolvedQuestions.length > 1 && attempts.length % 2 === 1
      ? [...resolvedQuestions].reverse()
      : resolvedQuestions;

  const sessionId = `exsess_${crypto.randomBytes(6).toString('hex')}`;
  const expiresAt = computeServerExpiryIso(nowIso, exercise.durationMinutes, exercise.endTime);

  const initialSavedAnswers: Record<string, StudentSavedAnswer> = {};
  for (const q of orderedQuestions) {
    const defaultLang = q.supportedLanguages[0] ?? 'Python';
    initialSavedAnswers[q.id] = {
      questionId: q.id,
      language: defaultLang,
      sourceCode: getStarterCodeTemplate(defaultLang, q.title),
      updatedAt: nowIso,
    };
  }

  const createdSession: ActiveExamSessionRecord = {
    sessionId,
    studentId: student.id,
    exerciseId: exercise.id,
    attemptNumber: attempts.length + 1,
    startedAt: nowIso,
    expiresAt,
    questionOrder: orderedQuestions.map((q) => q.id),
    savedAnswers: initialSavedAnswers,
    status: 'InProgress',
  };
  activeExamSessions.set(sessionId, createdSession);

  return {
    sessionId,
    exercise: mapStudentExerciseItem(exercise, student),
    attemptNumber: createdSession.attemptNumber,
    startedAt: nowIso,
    serverNow: nowIso,
    expiresAt,
    remainingSeconds: computeRemainingSeconds(expiresAt, nowMs),
    resumed: false,
    instructions: buildExamInstructions(exercise),
    questions: orderedQuestions.map(stripHiddenTestCasesForStudent),
    savedAnswers: initialSavedAnswers,
    executionService: getExecutionServiceStatus(),
  };
}

function getOwnedInProgressSession(
  student: StudentRecord,
  exerciseId: string,
  sessionId: string,
): ActiveExamSessionRecord {
  const session = activeExamSessions.get(sessionId);
  if (!session || session.exerciseId !== exerciseId) {
    throw new StudentPermissionError('Examination session was not found.', 404, 'SESSION_NOT_FOUND');
  }
  if (session.studentId !== student.id) {
    throw new StudentPermissionError(
      'You are not authorized to access another student examination session.',
      403,
      'SESSION_FORBIDDEN',
    );
  }
  return session;
}

export function autosaveStudentExerciseCode(
  user: UserProfile,
  exerciseId: string,
  sessionId: string,
  input: { questionId: string; language: string; sourceCode: string },
): { savedAt: string; remainingSeconds: number } {
  const student = resolveStudentForSession(user);
  const session = getOwnedInProgressSession(student, exerciseId, sessionId);

  if (session.status !== 'InProgress') {
    throw new StudentPermissionError(
      'This examination session has already been submitted.',
      409,
      'DUPLICATE_SUBMISSION',
    );
  }

  const nowMs = Date.now();
  if (nowMs > Date.parse(session.expiresAt) + 5000) {
    throw new StudentPermissionError(
      'Examination timer has expired. Autosave is closed.',
      409,
      'TIMER_EXPIRED',
    );
  }

  const question = facultyQuestions.find((q) => q.id === input.questionId);
  if (!question || !session.questionOrder.includes(question.id)) {
    throw new StudentPermissionError('Question does not belong to this session.', 400, 'VALIDATION_ERROR');
  }

  if (!isSupportedLanguage(input.language) || !question.supportedLanguages.includes(input.language)) {
    throw new StudentPermissionError(
      `Language "${input.language}" is not enabled for this question.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  const savedAt = new Date().toISOString();
  session.savedAnswers[question.id] = {
    questionId: question.id,
    language: input.language,
    sourceCode: String(input.sourceCode ?? '').slice(0, 64000),
    updatedAt: savedAt,
  };

  return {
    savedAt,
    remainingSeconds: computeRemainingSeconds(session.expiresAt, nowMs),
  };
}

export async function runStudentSampleTests(
  user: UserProfile,
  exerciseId: string,
  sessionId: string,
  input: { questionId: string; language: string; sourceCode: string },
): Promise<StudentSampleRunResult> {
  const student = resolveStudentForSession(user);
  const session = getOwnedInProgressSession(student, exerciseId, sessionId);

  if (session.status !== 'InProgress') {
    throw new StudentPermissionError(
      'Cannot execute sample tests after the examination session has been submitted.',
      409,
      'DUPLICATE_SUBMISSION',
    );
  }

  const nowMs = Date.now();
  if (nowMs > Date.parse(session.expiresAt) + 5000) {
    throw new StudentPermissionError('Examination timer has expired.', 409, 'TIMER_EXPIRED');
  }

  const question = facultyQuestions.find((q) => q.id === input.questionId);
  if (!question || !session.questionOrder.includes(question.id)) {
    throw new StudentPermissionError('Question does not belong to this session.', 400, 'VALIDATION_ERROR');
  }

  if (!isSupportedLanguage(input.language) || !question.supportedLanguages.includes(input.language)) {
    throw new StudentPermissionError(
      `Language "${input.language}" is not permitted for this question.`,
      400,
      'VALIDATION_ERROR',
    );
  }

  const sourceCode = String(input.sourceCode ?? '').slice(0, 64000);
  // Save draft snippet on Run as well
  session.savedAnswers[question.id] = {
    questionId: question.id,
    language: input.language,
    sourceCode,
    updatedAt: new Date().toISOString(),
  };

  // Strictly pass ONLY sampleTestCases to the execution adapter (hiddenTestCases stay server-side only)
  const execRes = await executeInIsolatedService({
    language: input.language,
    sourceCode,
    testCases: question.sampleTestCases,
    limits: {
      cpuCores: 1,
      timeLimitMs: question.timeLimitMs,
      memoryLimitMb: question.memoryLimitMb,
    },
  });

  return {
    questionId: question.id,
    language: input.language,
    executionMode: execRes.executionMode,
    serviceConnected: execRes.serviceConnected,
    notice: execRes.notice,
    verdict: execRes.verdict,
    compileError: execRes.compileError,
    runtimeError: execRes.runtimeError,
    executionTimeMs: execRes.executionTimeMs,
    memoryUsedKb: execRes.memoryUsedKb,
    cases: execRes.caseResults,
  };
}

export async function submitStudentExerciseAttempt(
  user: UserProfile,
  exerciseId: string,
  answers: Array<{ questionId: string; language: string; sourceCode: string }>,
  options?: { sessionId?: string; autoSubmitted?: boolean },
): Promise<{
  exercise: StudentExerciseListItem;
  submission: StudentExerciseSubmissionSummary;
}> {
  const student = resolveStudentForSession(user);
  const exercise = facultyExercises.find((e) => e.id === exerciseId);
  if (!exercise) {
    throw new StudentPermissionError('Requested programming exercise was not found.', 404, 'NOT_FOUND');
  }

  let session: ActiveExamSessionRecord | undefined;
  if (options?.sessionId) {
    session = getOwnedInProgressSession(student, exercise.id, options.sessionId);
    if (session.status !== 'InProgress') {
      throw new StudentPermissionError(
        'Duplicate submission blocked: this examination attempt has already been submitted.',
        409,
        'DUPLICATE_SUBMISSION',
      );
    }
  } else {
    session = findActiveSessionForStudentExercise(student.id, exercise.id);
    if (!session) {
      // Allow direct API test calls only when student still has eligible attempts
      const attempts = getStudentAttemptsForExercise(student.id, exercise.id);
      const eligibility = validateExerciseEligibility(
        exercise,
        student.id,
        student.sectionId,
        student.status,
        attempts.length,
      );
      if (!eligibility.eligible) {
        throw new StudentPermissionError(eligibility.reason, 403, 'EXAM_INELIGIBLE');
      }
      const nowIso = new Date().toISOString();
      session = {
        sessionId: `exsess_${crypto.randomBytes(6).toString('hex')}`,
        studentId: student.id,
        exerciseId: exercise.id,
        attemptNumber: attempts.length + 1,
        startedAt: nowIso,
        expiresAt: computeServerExpiryIso(nowIso, exercise.durationMinutes, exercise.endTime),
        questionOrder: exercise.questionIds,
        savedAnswers: {},
        status: 'InProgress',
      };
      activeExamSessions.set(session.sessionId, session);
    }
  }

  if (!Array.isArray(answers) || answers.length === 0) {
    throw new StudentPermissionError('At least one question solution must be submitted.', 400, 'VALIDATION_ERROR');
  }

  const nowMs = Date.now();
  const isExpired = nowMs > Date.parse(session.expiresAt) + 10000;
  const isAutoSubmitted = Boolean(options?.autoSubmitted || isExpired);

  const createdSubmission = await evaluateAndRecordSubmission(
    user,
    student,
    exercise,
    session,
    answers,
    isAutoSubmitted,
  );

  const updatedExercise = mapStudentExerciseItem(exercise, student);
  return {
    exercise: updatedExercise,
    submission: buildStudentSubmissionSummary(exercise, createdSubmission)!,
  };
}

// ---------- 4. Student Results ----------
export function getStudentResultsPayload(user: UserProfile): StudentResultsPayload {
  const student = resolveStudentForSession(user);
  const enrolledSubjects = getEnrolledSubjectsForStudent(student);

  const publishedExams: StudentPublishedExamResult[] = [];
  for (const exercise of facultyExercises) {
    const meta = exerciseResultsMeta.get(exercise.id);
    if (!meta?.publishedToStudents) continue;
    if (!isStudentAssignedToExercise(exercise, student.id, student.sectionId)) continue;

    const latest = getStudentAttemptsForExercise(student.id, exercise.id)[0];
    if (!latest) continue;

    const showScore = meta.visibility.showScoreToStudents;
    const showBreakdown = meta.visibility.showTestCaseBreakdown;

    publishedExams.push({
      exerciseId: exercise.id,
      exerciseCode: exercise.exerciseCode,
      title: exercise.title,
      subjectCode: exercise.subjectCode,
      subjectTitle: exercise.subjectTitle,
      publishedAt: meta.publishedAt ?? latest.evaluatedAt,
      visibility: meta.visibility,
      attemptNumber: latest.attemptNumber,
      executionStatus: latest.executionStatus,
      executionMode: latest.executionMode,
      autoSubmitted: latest.autoSubmitted,
      marksObtained: showScore ? latest.marksObtained : null,
      totalMarks: latest.totalMarks,
      scorePct: showScore ? latest.scorePct : null,
      passedTestCases: showBreakdown ? latest.passedTestCases : null,
      totalTestCases: showBreakdown ? latest.totalTestCases : null,
      submittedAt: latest.submittedAt,
      facultyRemarks: latest.facultyRemarks,
      questionResults: showBreakdown
        ? buildQuestionSubmissionViews(latest.questionResults ?? [], showScore, showBreakdown)
        : undefined,
    });
  }

  const subjectMarks = enrolledSubjects.map((subj, idx) => {
    const internalMax = 50;
    const labMax = 50;
    // Reflect live assignment/exam marks where evaluated
    const evaluatedAsg = facultyAssignments
      .filter((a) => a.subjectId === subj.id && a.sectionId === student.sectionId)
      .flatMap((a) => a.submissions)
      .find((s) => s.studentId === student.id && s.marksAwarded !== null);

    const publishedExamForSubj = publishedExams.find((pe) => pe.subjectCode === subj.code);
    const baseInternal = [44, 46, 43, 45, 44][idx % 5];
    const internalMarks =
      publishedExamForSubj && publishedExamForSubj.scorePct !== null
        ? Math.min(internalMax, Math.round((publishedExamForSubj.scorePct / 100) * internalMax))
        : baseInternal;

    const labOrAssignmentMarks = evaluatedAsg?.marksAwarded
      ? Math.min(labMax, Math.round((evaluatedAsg.marksAwarded / 25) * 48))
      : [42, 45, 43, 44, 46][idx % 5];

    const totalMarks = internalMarks + labOrAssignmentMarks;
    const totalMax = internalMax + labMax;
    const percentage = Number(((totalMarks / totalMax) * 100).toFixed(1));
    const gradeLetter =
      percentage >= 90 ? 'O' : percentage >= 80 ? 'A+' : percentage >= 70 ? 'A' : 'B+';

    return {
      subjectCode: subj.code,
      subjectTitle: subj.title,
      credits: subj.credits,
      internalMarks,
      internalMax,
      labOrAssignmentMarks,
      labOrAssignmentMax: labMax,
      totalMarks,
      totalMax,
      percentage,
      gradeLetter,
    };
  });

  return {
    publishedExams,
    subjectMarks,
    historicalSemesters: [
      {
        semesterLabel: 'Semester IV · Even Term',
        academicYear: '2024–2025',
        creditsEarned: 24,
        sgpa: 9.08,
        status: 'Archived',
      },
      {
        semesterLabel: 'Semester III · Odd Term',
        academicYear: '2024–2025',
        creditsEarned: 24,
        sgpa: 8.92,
        status: 'Archived',
      },
      {
        semesterLabel: 'Semester II · Even Term',
        academicYear: '2023–2024',
        creditsEarned: 22,
        sgpa: 8.84,
        status: 'Archived',
      },
      {
        semesterLabel: 'Semester I · Odd Term',
        academicYear: '2023–2024',
        creditsEarned: 22,
        sgpa: 8.91,
        status: 'Archived',
      },
    ],
    cgpa: student.cgpa,
    creditsEarned: student.creditsEarned,
  };
}

// ---------- 5. Student Assignments ----------
export function getStudentAssignmentsPayload(user: UserProfile): StudentAssignmentsPayload {
  const student = resolveStudentForSession(user);
  const year = hodAcademicYears.find((y) => y.id === student.academicYearId);
  const section = hodSections.find((s) => s.id === student.sectionId);

  const assignments: StudentAssignmentItem[] = facultyAssignments
    .filter((asg) => asg.sectionId === student.sectionId)
    .map((asg) => {
      const subj = hodSubjects.find((s) => s.id === asg.subjectId);
      const faculty = subj ? resolvePrimaryFacultyForSubject(subj, student.sectionId) : hodFaculty[0];
      const ownSub = asg.submissions.find((s) => s.studentId === student.id);

      return {
        id: asg.id,
        title: asg.title,
        subjectId: asg.subjectId,
        subjectCode: asg.subjectCode,
        subjectTitle: asg.subjectTitle,
        facultyName: faculty?.fullName ?? 'Course Faculty',
        description: asg.description,
        deadline: asg.deadline,
        maxMarks: asg.maxMarks,
        assignmentStatus: asg.status,
        resources: asg.resources,
        submission: ownSub
          ? {
              id: ownSub.id,
              status: ownSub.status,
              submittedAt: ownSub.submittedAt,
              artifactUrl: ownSub.artifactUrl,
              artifactLabel: ownSub.artifactLabel,
              marksAwarded: ownSub.marksAwarded,
              feedback: ownSub.feedback,
              evaluatedAt: ownSub.evaluatedAt,
            }
          : {
              id: `pending_${asg.id}_${student.id}`,
              status: 'Pending',
              submittedAt: null,
              artifactUrl: '',
              artifactLabel: 'Not yet uploaded',
              marksAwarded: null,
              feedback: '',
              evaluatedAt: null,
            },
      };
    });

  return {
    sectionLabel: `${year?.label ?? 'Year III'} · ${section?.name ?? 'Section A'}`,
    assignments,
  };
}

export function submitStudentAssignment(
  user: UserProfile,
  assignmentId: string,
  input: { artifactUrl: string; artifactLabel?: string },
): StudentAssignmentItem {
  const student = resolveStudentForSession(user);
  const assignment = facultyAssignments.find((a) => a.id === assignmentId);
  if (!assignment) {
    throw new StudentPermissionError('Assignment not found.', 404, 'NOT_FOUND');
  }
  if (assignment.sectionId !== student.sectionId) {
    throw new StudentPermissionError(
      'You are not authorized to submit coursework outside your enrolled section.',
      403,
      'SECTION_FORBIDDEN',
    );
  }
  if (assignment.status !== 'Open') {
    throw new StudentPermissionError('This assignment is closed for new submissions.', 400, 'ASSIGNMENT_CLOSED');
  }

  const safeUrl = sanitizeExternalUrl(input.artifactUrl ?? '');
  if (!safeUrl) {
    throw new StudentPermissionError(
      'Enter a valid http:// or https:// submission link (e.g. repository or document URL).',
      400,
      'VALIDATION_ERROR',
    );
  }

  const label =
    input.artifactLabel && input.artifactLabel.trim().length >= 3
      ? input.artifactLabel.trim()
      : `${student.registerNumber}_${assignment.subjectCode}_Submission.pdf`;

  const section = hodSections.find((s) => s.id === student.sectionId);
  const nowIso = new Date().toISOString();
  const isLate = nowIso.slice(0, 10) > assignment.deadline;

  let existingSub = assignment.submissions.find((s) => s.studentId === student.id);
  if (existingSub) {
    if (existingSub.status === 'Evaluated') {
      throw new StudentPermissionError(
        'Evaluated submissions are locked and cannot be overwritten.',
        400,
        'ALREADY_EVALUATED',
      );
    }
    existingSub.artifactUrl = safeUrl;
    existingSub.artifactLabel = label;
    existingSub.submittedAt = nowIso;
    existingSub.status = isLate ? 'Late' : 'Submitted';
  } else {
    existingSub = {
      id: `asub_${crypto.randomBytes(3).toString('hex')}`,
      assignmentId: assignment.id,
      studentId: student.id,
      registerNumber: student.registerNumber,
      studentName: student.fullName,
      sectionName: section?.name ?? 'Section A',
      submittedAt: nowIso,
      artifactUrl: safeUrl,
      artifactLabel: label,
      status: isLate ? 'Late' : 'Submitted',
      marksAwarded: null,
      feedback: '',
      evaluatedAt: null,
    };
    assignment.submissions.unshift(existingSub);
  }

  recordAuditEntry(
    user,
    'Academics',
    'Student Submitted Assignment',
    `${assignment.subjectCode} · ${assignment.title}`,
    `${student.registerNumber} uploaded ${label}.`,
  );

  return getStudentAssignmentsPayload(user).assignments.find((a) => a.id === assignment.id)!;
}

// ---------- 6. Student Profile (Strict Academic Field Lock) ----------
export function getStudentProfilePayload(user: UserProfile): StudentProfilePayload {
  const student = resolveStudentForSession(user);
  const batch = hodBatches.find((b) => b.id === student.batchId);
  const year = hodAcademicYears.find((y) => y.id === student.academicYearId);
  const section = hodSections.find((s) => s.id === student.sectionId);
  const attendance = getStudentAttendancePayload(user);

  return {
    personalInfo: {
      fullName: student.fullName,
      email: student.email,
      phone: student.phone,
      guardianPhone: student.guardianPhone,
      avatarUrl: user.avatarUrl,
      status: student.status,
    },
    academicInfo: {
      registerNumber: student.registerNumber,
      collegeName: SAMPLE_COLLEGE.name,
      departmentName: SAMPLE_DEPARTMENT.name,
      departmentCode: SAMPLE_DEPARTMENT.code,
      batchName: batch?.name ?? 'Batch 2023–2027',
      yearLabel: year?.label ?? 'Year III',
      semesterLabel: year?.semesterLabel ?? 'Semester V',
      sectionName: section?.name ?? 'Section A',
      admissionMode: student.admissionMode,
      enrolledOn: student.enrolledOn,
      cgpa: student.cgpa,
      creditsEarned: student.creditsEarned,
      attendancePct: attendance.overallPct,
    },
    accountInfo: {
      userId: user.id,
      role: user.role,
      designation: user.designation,
      preferences: user.preferences,
      editableFields: ['phone', 'guardianPhone'],
      lockedOfficialFields: ['registerNumber', 'academicYear', 'section', 'batch', 'cgpa', 'creditsEarned'],
    },
  };
}

export function updateStudentContactProfile(
  user: UserProfile,
  body: Record<string, unknown>,
): StudentProfilePayload {
  const attemptedImmutable = findImmutableAcademicAttempt(body);
  if (attemptedImmutable.length > 0) {
    throw new StudentPermissionError(
      `Students cannot modify official academic records (${attemptedImmutable.join(', ')}). Contact HOD administration for official changes.`,
      403,
      'IMMUTABLE_ACADEMIC_FIELD',
    );
  }

  const student = resolveStudentForSession(user);
  if (typeof body.phone === 'string') {
    const trimmed = body.phone.trim();
    if (trimmed.length < 7 || trimmed.length > 24) {
      throw new StudentPermissionError('Enter a valid contact phone number.', 400, 'VALIDATION_ERROR');
    }
    student.phone = trimmed;
  }
  if (typeof body.guardianPhone === 'string') {
    const trimmed = body.guardianPhone.trim();
    if (trimmed.length < 7 || trimmed.length > 24) {
      throw new StudentPermissionError('Enter a valid guardian phone number.', 400, 'VALIDATION_ERROR');
    }
    student.guardianPhone = trimmed;
  }

  const userRecord = findUserById(user.id);
  if (userRecord) {
    userRecord.profile.fullName = student.fullName;
  }

  return getStudentProfilePayload(user);
}

// ---------- 7. Student Dashboard Full Payload ----------
export async function getStudentDashboardFullPayload(
  user: UserProfile,
): Promise<StudentDashboardFullPayload> {
  const student = resolveStudentForSession(user);
  const batch = hodBatches.find((b) => b.id === student.batchId);
  const year = hodAcademicYears.find((y) => y.id === student.academicYearId);
  const section = hodSections.find((s) => s.id === student.sectionId);

  const subjectsPayload = getStudentSubjectsPayload(user);
  const attendancePayload = getStudentAttendancePayload(user);
  const exercisesPayload = await getStudentExercisesPayload(user);
  const assignmentsPayload = getStudentAssignmentsPayload(user);
  const resultsPayload = getStudentResultsPayload(user);

  const upcomingExaminations = exercisesPayload.exercises
    .filter((ex) => ex.status === 'Published')
    .map((ex) => ({
      id: ex.id,
      exerciseCode: ex.exerciseCode,
      title: ex.title,
      subjectCode: ex.subjectCode,
      scheduledFor: ex.scheduledFor,
      durationMinutes: ex.durationMinutes,
      attemptsUsed: ex.attemptsUsed,
      attemptLimit: ex.attemptLimit,
      status: ex.status,
    }));

  const pendingAssignments = assignmentsPayload.assignments
    .filter((a) => a.submission.status === 'Pending')
    .map((a) => ({
      id: a.id,
      title: a.title,
      subjectCode: a.subjectCode,
      deadline: a.deadline,
      maxMarks: a.maxMarks,
      status: a.submission.status,
    }));

  const recentResults = resultsPayload.publishedExams.map((r) => ({
    id: r.exerciseId,
    title: r.title,
    subjectCode: r.subjectCode,
    scoreLabel:
      r.marksObtained !== null ? `${r.marksObtained}/${r.totalMarks}` : 'Visibility Restricted',
    scorePct: r.scorePct,
    executionStatus: r.executionStatus,
    publishedAt: r.publishedAt,
  }));

  const enrolledCourses = subjectsPayload.subjects.map((sub) => {
    const attSum = attendancePayload.subjectSummaries.find((s) => s.subjectId === sub.id);
    const pct = attSum?.attendancePct ?? attendancePayload.overallPct;
    return {
      subjectId: sub.id,
      code: sub.code,
      title: sub.title,
      facultyName: sub.facultyName,
      credits: sub.credits,
      type: sub.type,
      attendancePct: pct,
      attendanceStatus: (pct >= 75 ? 'Good Standing' : 'Watchlist') as
        | 'Good Standing'
        | 'Watchlist',
    };
  });

  const subjectPerformanceChart = enrolledCourses.map((course) => {
    const mark = resultsPayload.subjectMarks.find((m) => m.subjectCode === course.code);
    return {
      subjectCode: course.code,
      attendancePct: course.attendancePct,
      internalScorePct: mark?.percentage ?? 85,
    };
  });

  return {
    activeTerm: ACTIVE_TERM,
    studentIdentity: {
      studentName: student.fullName,
      registerNumber: student.registerNumber,
      departmentName: SAMPLE_DEPARTMENT.name,
      departmentCode: SAMPLE_DEPARTMENT.code,
      batchName: batch?.name ?? 'Batch 2023–2027',
      yearLabel: year?.label ?? 'Year III',
      sectionName: section?.name ?? 'Section A',
      semesterLabel: year?.semesterLabel ?? 'Semester V',
      attendancePct: attendancePayload.overallPct,
      cgpa: student.cgpa,
      creditsEarned: student.creditsEarned,
    },
    kpis: [
      {
        id: 'stu_kpi_subjects',
        label: 'Total Subjects',
        value: String(subjectsPayload.subjects.length),
        context: `${subjectsPayload.totalCredits} Registered Credits · ${year?.semesterLabel ?? 'Sem V'}`,
        statusTone: 'neutral',
      },
      {
        id: 'stu_kpi_attendance',
        label: 'Attendance Percentage',
        value: `${attendancePayload.overallPct.toFixed(1)}%`,
        context:
          attendancePayload.overallPct >= 75
            ? 'Eligible · Threshold 75.0%'
            : 'Below 75.0% Minimum',
        statusTone: attendancePayload.overallPct >= 75 ? 'nominal' : 'warning',
      },
      {
        id: 'stu_kpi_exams',
        label: 'Upcoming Examinations',
        value: String(upcomingExaminations.length),
        context:
          upcomingExaminations.length > 0
            ? `Next: ${upcomingExaminations[0].subjectCode} · ${upcomingExaminations[0].exerciseCode}`
            : 'No active coding windows',
        statusTone: upcomingExaminations.length > 0 ? 'warning' : 'nominal',
      },
      {
        id: 'stu_kpi_assignments',
        label: 'Pending Assignments',
        value: String(pendingAssignments.length),
        context:
          pendingAssignments.length > 0
            ? `Due ${pendingAssignments[0].deadline} · ${pendingAssignments[0].subjectCode}`
            : 'All coursework submitted',
        statusTone: pendingAssignments.length > 0 ? 'warning' : 'nominal',
      },
    ],
    subjectPerformanceChart,
    enrolledCourses,
    upcomingExaminations,
    pendingAssignments,
    recentResults,
  };
}
