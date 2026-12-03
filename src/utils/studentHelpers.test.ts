import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProgrammingExercise, ProgrammingQuestion } from '../shared/facultyTypes';
import {
  computeStudentAttendanceCounts,
  evaluateStudentSubmissionOnServer,
  findImmutableAcademicAttempt,
  stripHiddenTestCasesForStudent,
  validateExerciseEligibility,
} from './studentHelpers';

const SAMPLE_EXERCISE: ProgrammingExercise = {
  id: 'ex_1',
  exerciseCode: 'EX-CS302-48F1',
  title: 'Trees Lab',
  subjectId: 'sub_cs302',
  subjectCode: 'CS302',
  subjectTitle: 'Data Structures & Algorithms',
  questionIds: ['q_1'],
  targetMode: 'Sections',
  targetSectionIds: ['sec_3a', 'sec_3b'],
  targetStudentIds: [],
  targetSummary: 'Year III · Section A, Section B',
  durationMinutes: 60,
  attemptLimit: 2,
  randomizeQuestions: false,
  totalMarks: 25,
  status: 'Published',
  startTime: '2026-12-01T09:00:00Z',
  endTime: '2026-12-20T18:00:00Z',
  scheduledFor: '2026-12-01 09:00 – 2026-12-20 18:00 UTC',
  resultPublicationMode: 'total_with_breakdown',
  createdAt: '2026-12-01T10:00:00Z',
};

const SAMPLE_QUESTION: ProgrammingQuestion = {
  id: 'q_1',
  subjectId: 'sub_cs302',
  subjectCode: 'CS302',
  subjectTitle: 'Data Structures',
  topic: 'Trees',
  title: 'BST Range Sum',
  difficulty: 'Medium',
  problemStatement: 'Sum BST values within range.',
  inputFormat: 'N then array',
  outputFormat: 'Integer sum',
  constraints: '1 <= N <= 1000',
  sampleTestCases: [{ id: 's1', input: '1 2', expectedOutput: '3' }],
  hiddenTestCases: [
    { id: 'h1', input: 'secret input 1', expectedOutput: '99' },
    { id: 'h2', input: 'secret input 2', expectedOutput: '42' },
  ],
  marks: 25,
  timeLimitMs: 1500,
  memoryLimitMb: 256,
  supportedLanguages: ['C', 'C++', 'Java', 'Python', 'JavaScript'],
  createdByFacultyId: 'fac_01',
  updatedAt: '2026-12-01T10:00:00Z',
};

test('validateExerciseEligibility enforces cohort membership, schedule window, published status, and attempt limits', () => {
  const insideWindow = Date.parse('2026-12-03T10:00:00Z');
  const ok = validateExerciseEligibility(SAMPLE_EXERCISE, 'stu_01', 'sec_3a', 'Active', 1, insideWindow);
  assert.equal(ok.eligible, true);

  const beforeWindow = validateExerciseEligibility(
    SAMPLE_EXERCISE,
    'stu_01',
    'sec_3a',
    'Active',
    0,
    Date.parse('2026-11-30T10:00:00Z'),
  );
  assert.equal(beforeWindow.eligible, false);

  const afterWindow = validateExerciseEligibility(
    SAMPLE_EXERCISE,
    'stu_01',
    'sec_3a',
    'Active',
    0,
    Date.parse('2026-12-22T10:00:00Z'),
  );
  assert.equal(afterWindow.eligible, false);

  const wrongSection = validateExerciseEligibility(SAMPLE_EXERCISE, 'stu_06', 'sec_2a', 'Active', 0, insideWindow);
  assert.equal(wrongSection.eligible, false);

  const maxedOut = validateExerciseEligibility(SAMPLE_EXERCISE, 'stu_01', 'sec_3a', 'Active', 2, insideWindow);
  assert.equal(maxedOut.eligible, false);

  const draftExam = validateExerciseEligibility(
    { ...SAMPLE_EXERCISE, status: 'Draft' },
    'stu_01',
    'sec_3a',
    'Active',
    0,
    insideWindow,
  );
  assert.equal(draftExam.eligible, false);
});

test('stripHiddenTestCasesForStudent never leaks hiddenTestCases to the client payload', () => {
  const pub = stripHiddenTestCasesForStudent(SAMPLE_QUESTION);
  assert.equal('hiddenTestCases' in pub, false);
  assert.equal(pub.sampleTestCases.length, 1);
  assert.equal(pub.hiddenTestCaseCount, 2);
  assert.equal(pub.memoryLimitMb, 256);
  assert.equal(pub.supportedLanguages.length, 5);
});

test('evaluateStudentSubmissionOnServer scores valid implementation across sample and hidden cases', () => {
  const result = evaluateStudentSubmissionOnServer(
    [SAMPLE_QUESTION],
    [
      {
        questionId: 'q_1',
        language: 'Python',
        sourceCode: 'def solve(root, low, high):\n    if not root: return 0\n    return root.val + solve(root.left, low, high)',
      },
    ],
  );
  assert.equal(result.passedTestCases, 3);
  assert.equal(result.totalTestCases, 3);
  assert.equal(result.marksObtained, 25);
  assert.equal(result.executionStatus, 'Accepted');
});

test('computeStudentAttendanceCounts tracks Present, Absent, Late, OD, and Leave accurately', () => {
  const stats = computeStudentAttendanceCounts(['Present', 'Late', 'OD', 'Absent', 'Leave']);
  assert.equal(stats.total, 5);
  assert.equal(stats.present, 1);
  assert.equal(stats.late, 1);
  assert.equal(stats.od, 1);
  assert.equal(stats.absent, 1);
  assert.equal(stats.leave, 1);
  assert.equal(stats.attendancePct, 60.0);
});

test('findImmutableAcademicAttempt detects unauthorized attempts to alter registerNumber, year, or section', () => {
  const attempted = findImmutableAcademicAttempt({
    phone: '+1-555-9999',
    sectionId: 'sec_3b',
    registerNumber: '24CSE9999',
  });
  assert.deepEqual(attempted, ['registerNumber', 'sectionId']);
});
