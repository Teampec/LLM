import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canFacultyAccessSection,
  canFacultyAccessSubject,
  canFacultyAccessSubjectSection,
  computeAttendanceSummary,
  computeExerciseTotalMarks,
  generateUniqueExerciseCode,
  resolveFacultyPermissions,
  sanitizeExternalUrl,
  validateQuestionInput,
} from './facultyHelpers';
import type { AcademicSection, FacultyRecord, SubjectRecord } from '../shared/hodTypes';

const MOCK_SECTIONS: AcademicSection[] = [
  {
    id: 'sec_3a',
    batchId: 'b1',
    academicYearId: 'yr_3',
    name: 'Section A',
    capacity: 65,
    roomNumber: 'LH-204',
  },
  {
    id: 'sec_2a',
    batchId: 'b2',
    academicYearId: 'yr_2',
    name: 'Section A',
    capacity: 65,
    roomNumber: 'LH-105',
  },
];

const MOCK_SUBJECTS: SubjectRecord[] = [
  {
    id: 'sub_cs302',
    code: 'CS302',
    title: 'Data Structures & Algorithms',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_3',
    semesterNumber: 5,
    assignedSectionIds: ['sec_3a'],
    assignedFacultyIds: ['fac_01'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-14T11:45:00Z',
  },
  {
    id: 'sub_cs201',
    code: 'CS201',
    title: 'Discrete Structures',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_2',
    semesterNumber: 3,
    assignedSectionIds: ['sec_2a'],
    assignedFacultyIds: ['fac_02'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-12T10:00:00Z',
  },
];

const MOCK_FACULTY: FacultyRecord[] = [
  {
    id: 'fac_01',
    facultyId: 'FAC-CSE-014',
    joiningCode: 'JOIN-CSE-49K2A1',
    joiningCodeGeneratedAt: '2025-07-15T09:30:00Z',
    fullName: 'Prof. Marcus Sterling',
    email: 'faculty@cse.edu',
    phone: '+1-555-0142',
    designation: 'Associate Professor',
    specialization: 'Algorithms',
    weeklyHoursTarget: 16,
    status: 'Active',
    assignedSubjectIds: ['sub_cs302'],
    assignedAllocations: [{ academicYearId: 'yr_3', sectionId: 'sec_3a' }],
    joinedOn: '2020-08-12',
    lastLoginAt: null,
  },
];

test('resolveFacultyPermissions strictly isolates assigned subjects and sections', () => {
  const scope = resolveFacultyPermissions(
    'FAC-CSE-014',
    MOCK_FACULTY,
    MOCK_SUBJECTS,
    MOCK_SECTIONS,
  );

  assert.equal(canFacultyAccessSubject(scope, 'sub_cs302'), true);
  assert.equal(canFacultyAccessSubject(scope, 'sub_cs201'), false);
  assert.equal(canFacultyAccessSection(scope, 'sec_3a'), true);
  assert.equal(canFacultyAccessSection(scope, 'sec_2a'), false);
  assert.equal(canFacultyAccessSubjectSection(scope, 'sub_cs302', 'sec_3a'), true);
  assert.equal(canFacultyAccessSubjectSection(scope, 'sub_cs302', 'sec_2a'), false);
});

test('generateUniqueExerciseCode creates non-colliding formatted codes', () => {
  const code = generateUniqueExerciseCode(['EX-CS302-A1B2'], 'CS302', 'A1B2');
  assert.match(code, /^EX-CS302-[A-Z0-9]+$/);
  assert.notEqual(code, 'EX-CS302-A1B2');
});

test('computeAttendanceSummary counts all 5 attendance statuses and computes percentage', () => {
  const summary = computeAttendanceSummary([
    { status: 'Present' },
    { status: 'Late' },
    { status: 'OD' },
    { status: 'Absent' },
    { status: 'Leave' },
  ]);

  assert.equal(summary.total, 5);
  assert.equal(summary.present, 1);
  assert.equal(summary.late, 1);
  assert.equal(summary.od, 1);
  assert.equal(summary.absent, 1);
  assert.equal(summary.leave, 1);
  assert.equal(summary.attendancePct, 60.0);
});

test('validateQuestionInput enforces required fields, memory limit, languages, and test cases', () => {
  const invalidMsg = validateQuestionInput({
    subjectId: 'sub_cs302',
    topic: 'Trees',
    title: 'AVL Balance',
    difficulty: 'Medium',
    problemStatement: 'Too short',
    inputFormat: 'N',
    outputFormat: 'Y',
    constraints: 'N <= 1000',
    sampleTestCases: [{ id: 's1', input: '1', expectedOutput: '1' }],
    hiddenTestCases: [{ id: 'h1', input: '2', expectedOutput: '2' }],
    marks: 20,
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    supportedLanguages: ['Python', 'Java'],
  });
  assert.equal(invalidMsg, 'Problem statement must be at least 10 characters.');

  const invalidLangMsg = validateQuestionInput({
    subjectId: 'sub_cs302',
    topic: 'Trees',
    title: 'AVL Balance Factor',
    difficulty: 'Medium',
    problemStatement: 'Given a binary search tree, compute the balance factor at each node.',
    inputFormat: 'First line contains integer N followed by node values.',
    outputFormat: 'Print balance factor per node.',
    constraints: '1 <= N <= 10^4',
    sampleTestCases: [{ id: 's1', input: '3\n1 2 3', expectedOutput: '0' }],
    hiddenTestCases: [{ id: 'h1', input: '5\n1 2 3 4 5', expectedOutput: '1' }],
    marks: 25,
    timeLimitMs: 2000,
    memoryLimitMb: 256,
    supportedLanguages: [],
  });
  assert.ok(invalidLangMsg !== null);

  const validMsg = validateQuestionInput({
    subjectId: 'sub_cs302',
    topic: 'Trees',
    title: 'AVL Balance Factor',
    difficulty: 'Medium',
    problemStatement: 'Given a binary search tree, compute the balance factor at each node.',
    inputFormat: 'First line contains integer N followed by node values.',
    outputFormat: 'Print balance factor per node.',
    constraints: '1 <= N <= 10^4',
    sampleTestCases: [{ id: 's1', input: '3\n1 2 3', expectedOutput: '0' }],
    hiddenTestCases: [{ id: 'h1', input: '5\n1 2 3 4 5', expectedOutput: '1' }],
    marks: 25,
    timeLimitMs: 2000,
    memoryLimitMb: 256,
    supportedLanguages: ['C', 'C++', 'Java', 'Python', 'JavaScript'],
  });
  assert.equal(validMsg, null);
});

test('sanitizeExternalUrl accepts https URLs and blocks javascript or invalid schemes', () => {
  assert.equal(sanitizeExternalUrl('https://portal.cse.edu/lab1.pdf'), 'https://portal.cse.edu/lab1.pdf');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('not-a-url'), null);
});

test('computeExerciseTotalMarks sums marks of selected questions', () => {
  const total = computeExerciseTotalMarks(
    ['q1', 'q3'],
    [
      { id: 'q1', marks: 20 },
      { id: 'q2', marks: 30 },
      { id: 'q3', marks: 15 },
    ],
  );
  assert.equal(total, 35);
});
