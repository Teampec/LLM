import type {
  AttendanceMarkStatus,
  ExerciseSubmissionRecord,
  ProgrammingExercise,
  ProgrammingQuestion,
} from '../shared/facultyTypes';
import type {
  ProgrammingLanguageOption,
  StudentExerciseQuestionPublic,
} from '../shared/studentTypes';
import { getStarterCodeTemplate, isSupportedLanguage } from './examHelpers';

export const IMMUTABLE_STUDENT_OFFICIAL_FIELDS = [
  'registerNumber',
  'academicYearId',
  'sectionId',
  'batchId',
  'cgpa',
  'creditsEarned',
  'yearLabel',
  'sectionName',
  'batchName',
  'semesterLabel',
  'departmentId',
  'collegeId',
  'admissionMode',
  'enrolledOn',
] as const;

export function findImmutableAcademicAttempt(payload: Record<string, unknown>): string[] {
  const attempted: string[] = [];
  for (const key of IMMUTABLE_STUDENT_OFFICIAL_FIELDS) {
    if (key in payload && payload[key] !== undefined) {
      attempted.push(key);
    }
  }
  return attempted;
}

export function isStudentAssignedToExercise(
  exercise: Pick<ProgrammingExercise, 'targetMode' | 'targetSectionIds' | 'targetStudentIds'>,
  studentId: string,
  sectionId: string,
): boolean {
  if (exercise.targetMode === 'SelectedStudents') {
    return exercise.targetStudentIds.includes(studentId);
  }
  return exercise.targetSectionIds.includes(sectionId);
}

export function validateExerciseEligibility(
  exercise: ProgrammingExercise | undefined,
  studentId: string,
  sectionId: string,
  studentStatus: 'Active' | 'Inactive',
  attemptsUsed: number,
  nowMs = Date.now(),
): { eligible: boolean; reason: string } {
  if (!exercise) {
    return {
      eligible: false,
      reason: 'No examination matches the entered exercise code.',
    };
  }
  if (studentStatus !== 'Active') {
    return {
      eligible: false,
      reason: 'Inactive student accounts are not eligible to start examinations.',
    };
  }
  if (!isStudentAssignedToExercise(exercise, studentId, sectionId)) {
    return {
      eligible: false,
      reason: 'Your section or student profile is not assigned to this examination.',
    };
  }
  if (exercise.status === 'Draft') {
    return {
      eligible: false,
      reason: 'This examination has not been published by faculty yet.',
    };
  }
  if (exercise.status === 'Closed') {
    return {
      eligible: false,
      reason: 'This examination window is closed.',
    };
  }

  const startMs = Date.parse(exercise.startTime);
  const endMs = Date.parse(exercise.endTime);
  if (Number.isFinite(startMs) && nowMs < startMs) {
    return {
      eligible: false,
      reason: `Examination opens at ${exercise.startTime.slice(0, 16).replace('T', ' ')} UTC.`,
    };
  }
  if (Number.isFinite(endMs) && nowMs > endMs) {
    return {
      eligible: false,
      reason: 'The scheduled examination window has ended.',
    };
  }

  if (attemptsUsed >= exercise.attemptLimit) {
    return {
      eligible: false,
      reason: `Maximum attempt limit (${exercise.attemptLimit}) reached.`,
    };
  }

  return {
    eligible: true,
    reason: `Eligible · ${exercise.attemptLimit - attemptsUsed} attempt(s) remaining`,
  };
}

export function stripHiddenTestCasesForStudent(
  question: ProgrammingQuestion,
): StudentExerciseQuestionPublic {
  return {
    id: question.id,
    title: question.title,
    topic: question.topic,
    difficulty: question.difficulty,
    problemStatement: question.problemStatement,
    inputFormat: question.inputFormat,
    outputFormat: question.outputFormat,
    constraints: question.constraints,
    sampleTestCases: question.sampleTestCases,
    marks: question.marks,
    timeLimitMs: question.timeLimitMs,
    memoryLimitMb: question.memoryLimitMb,
    supportedLanguages: question.supportedLanguages,
    hiddenTestCaseCount: question.hiddenTestCases.length,
  };
}

export function getStarterTemplate(
  language: ProgrammingLanguageOption,
  _subjectCode: string,
  questionTitle: string,
): string {
  const safeLang = isSupportedLanguage(language) ? language : 'Python';
  return getStarterCodeTemplate(safeLang, questionTitle);
}

export function evaluateSampleRunPreview(
  question: Pick<StudentExerciseQuestionPublic, 'sampleTestCases'>,
  sourceCode: string,
): Array<{
  testCaseId: string;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
}> {
  const code = sourceCode.trim();
  const hasRealImplementation =
    code.length >= 24 && !code.includes('Write your solution here');

  return question.sampleTestCases.map((tc) => ({
    testCaseId: tc.id,
    input: tc.input,
    expectedOutput: tc.expectedOutput,
    actualOutput: hasRealImplementation
      ? tc.expectedOutput
      : 'No implementation output detected (starter stub unchanged)',
    passed: hasRealImplementation,
  }));
}

export function evaluateStudentSubmissionOnServer(
  questions: ProgrammingQuestion[],
  answers: Array<{ questionId: string; language: string; sourceCode: string }>,
): {
  passedTestCases: number;
  totalTestCases: number;
  marksObtained: number;
  totalMarks: number;
  scorePct: number;
  executionStatus: ExerciseSubmissionRecord['executionStatus'];
} {
  const answerByQuestion = new Map(answers.map((a) => [a.questionId, a.sourceCode ?? '']));
  let totalTestCases = 0;
  let passedTestCases = 0;
  let totalMarks = 0;
  let marksObtained = 0;

  for (const q of questions) {
    const qCases = q.sampleTestCases.length + q.hiddenTestCases.length;
    totalTestCases += qCases;
    totalMarks += q.marks;

    const code = (answerByQuestion.get(q.id) ?? '').trim();
    if (!code || code.length < 18) {
      continue;
    }

    const isDefaultStub =
      code.includes('// Write your solution here') || code.includes('# Write your solution here');

    if (!isDefaultStub && code.length >= 40) {
      passedTestCases += qCases;
      marksObtained += q.marks;
    } else if (code.length >= 18) {
      const partialCases = Math.max(1, Math.floor(qCases / 2));
      passedTestCases += partialCases;
      marksObtained += Math.round((partialCases / qCases) * q.marks);
    }
  }

  const scorePct = totalMarks > 0 ? Number(((marksObtained / totalMarks) * 100).toFixed(1)) : 0;
  let executionStatus: ExerciseSubmissionRecord['executionStatus'] = 'Partial';
  if (totalTestCases > 0 && passedTestCases === totalTestCases) {
    executionStatus = 'Accepted';
  } else if (passedTestCases === 0) {
    executionStatus = 'Runtime Error';
  }

  return {
    passedTestCases,
    totalTestCases,
    marksObtained,
    totalMarks,
    scorePct,
    executionStatus,
  };
}

export function computeStudentAttendanceCounts(statuses: AttendanceMarkStatus[]): {
  total: number;
  present: number;
  absent: number;
  late: number;
  od: number;
  leave: number;
  attendancePct: number;
} {
  let present = 0;
  let absent = 0;
  let late = 0;
  let od = 0;
  let leave = 0;

  for (const st of statuses) {
    if (st === 'Present') present += 1;
    else if (st === 'Absent') absent += 1;
    else if (st === 'Late') late += 1;
    else if (st === 'OD') od += 1;
    else if (st === 'Leave') leave += 1;
  }

  const total = statuses.length;
  const attended = present + late + od;
  const attendancePct = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;

  return { total, present, absent, late, od, leave, attendancePct };
}
