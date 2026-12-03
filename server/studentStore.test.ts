import test from 'node:test';
import assert from 'node:assert/strict';
import type { UserProfile } from '../src/shared/types';
import { createFacultyExercise, getLeaderboardPayload } from './facultyStore';
import {
  activeExamSessions,
  autosaveStudentExerciseCode,
  getStudentAssignmentsPayload,
  getStudentAttendancePayload,
  getStudentDashboardFullPayload,
  getStudentExercisesPayload,
  getStudentResultsPayload,
  getStudentSubjectsPayload,
  runStudentSampleTests,
  startStudentExerciseSession,
  StudentPermissionError,
  submitStudentAssignment,
  submitStudentExerciseAttempt,
  updateStudentContactProfile,
  validateStudentExerciseCode,
} from './studentStore';

const FACULTY_USER: UserProfile = {
  id: 'usr_fac_01',
  email: 'faculty@cse.edu',
  fullName: 'Prof. Marcus Sterling',
  designation: 'Associate Professor of CSE',
  role: 'FACULTY',
  collegeId: 'col_nit_01',
  collegeName: 'Northbridge Institute of Technology',
  departmentId: 'dept_cse_01',
  departmentCode: 'CSE',
  departmentName: 'Computer Science & Engineering',
  employeeOrRollCode: 'FAC-CSE-014',
  avatarUrl: '/src/assets/images/avatar_faculty_profile_1796231602576.jpg',
  semesterLabel: 'Allocated · Semester V',
  preferences: {
    emailDigest: true,
    examReminders: true,
    attendanceAlerts: true,
    compactTables: false,
  },
};

const STUDENT_USER: UserProfile = {
  id: 'usr_stu_01',
  email: 'student@cse.edu',
  fullName: 'Maya Chen',
  designation: 'B.Tech Computer Science · Batch 2027',
  role: 'STUDENT',
  collegeId: 'col_nit_01',
  collegeName: 'Northbridge Institute of Technology',
  departmentId: 'dept_cse_01',
  departmentCode: 'CSE',
  departmentName: 'Computer Science & Engineering',
  employeeOrRollCode: '24CSE1042',
  avatarUrl: '/src/assets/images/avatar_student_profile_1796231611982.jpg',
  semesterLabel: 'Semester V · Section A',
  preferences: {
    emailDigest: false,
    examReminders: true,
    attendanceAlerts: true,
    compactTables: false,
  },
};

test('Student dashboard and subjects strictly reflect enrolled Year III Section A data', async () => {
  const dash = await getStudentDashboardFullPayload(STUDENT_USER);
  assert.equal(dash.studentIdentity.registerNumber, '24CSE1042');
  assert.equal(dash.studentIdentity.sectionName, 'Section A');
  assert.equal(dash.studentIdentity.yearLabel, 'Year III');
  assert.ok(dash.enrolledCourses.length >= 4);

  const subjects = getStudentSubjectsPayload(STUDENT_USER);
  assert.equal(subjects.subjects.some((s) => s.code === 'CS302'), true);
  assert.equal(subjects.subjects.some((s) => s.code === 'CS402'), false);
});

test('Student exercise session strips hiddenTestCases, enforces code eligibility, supports autosave & isolated sample run', async () => {
  const valid = await validateStudentExerciseCode(STUDENT_USER, 'EX-CS302-48F1');
  assert.equal(valid.eligible, true);
  assert.ok(valid.instructions.length > 0);
  assert.equal(valid.executionService.connected, false);
  assert.equal(valid.executionService.mode, 'demonstration');

  const draft = await validateStudentExerciseCode(STUDENT_USER, 'EX-CS511-9B14');
  assert.equal(draft.eligible, false);

  const session = await startStudentExerciseSession(STUDENT_USER, 'ex_cs302_02');
  assert.ok(session.sessionId.startsWith('exsess_'));
  assert.ok(session.remainingSeconds > 0);
  assert.ok(session.questions.length > 0);
  for (const q of session.questions) {
    assert.equal('hiddenTestCases' in q, false);
    assert.ok(q.hiddenTestCaseCount >= 1);
    assert.ok(q.memoryLimitMb >= 64);
    assert.ok(q.supportedLanguages.length >= 2);
  }

  const firstQuestion = session.questions[0];
  const chosenLang = firstQuestion.supportedLanguages[0];
  const savedCode =
    chosenLang === 'Python'
      ? 'def solve(values):\n    return sum(values)\nprint(solve([1, 2, 3, 4]))'
      : '// sample implementation\nfunction solve(values) { return values.reduce((a, b) => a + b, 0); }\nconsole.log(solve([1, 2, 3]));';
  const autosaveRes = autosaveStudentExerciseCode(STUDENT_USER, 'ex_cs302_02', session.sessionId, {
    questionId: firstQuestion.id,
    language: chosenLang,
    sourceCode: savedCode,
  });
  assert.ok(autosaveRes.savedAt.length > 10);

  // Resuming the same session preserves autosaved code & server timer
  const resumed = await startStudentExerciseSession(STUDENT_USER, 'ex_cs302_02');
  assert.equal(resumed.resumed, true);
  assert.equal(resumed.sessionId, session.sessionId);
  assert.equal(resumed.savedAnswers[firstQuestion.id].sourceCode, savedCode);

  // Sample run evaluates only sample cases and reports Demonstration Mode honestly
  const runResult = await runStudentSampleTests(STUDENT_USER, 'ex_cs302_02', session.sessionId, {
    questionId: firstQuestion.id,
    language: chosenLang,
    sourceCode: savedCode,
  });
  assert.equal(runResult.executionMode, 'demonstration');
  assert.equal(runResult.serviceConnected, false);
  assert.equal(runResult.cases.length, firstQuestion.sampleTestCases.length);
  assert.equal(runResult.verdict, 'Demonstration Preview');

  // Compile error diagnostic detection preview in demonstration mode
  const compileErrRun = await runStudentSampleTests(STUDENT_USER, 'ex_cs302_02', session.sessionId, {
    questionId: firstQuestion.id,
    language: chosenLang,
    sourceCode: 'COMPILE_ERROR syntax fault',
  });
  assert.equal(compileErrRun.verdict, 'Compilation Error');
  assert.ok(compileErrRun.compileError && compileErrRun.compileError.length > 0);

  // Submit and verify duplicate submission is blocked with 409
  const submitRes = await submitStudentExerciseAttempt(
    STUDENT_USER,
    'ex_cs302_02',
    session.questions.map((q) => ({
      questionId: q.id,
      language: q.supportedLanguages[0],
      sourceCode: `// final solution for ${q.title}\nreturn 0;`,
    })),
    { sessionId: session.sessionId },
  );
  assert.equal(submitRes.submission.sessionId, session.sessionId);
  assert.equal(submitRes.submission.autoSubmitted, false);
  assert.equal(submitRes.exercise.submissionHistory.length >= 1, true);

  await assert.rejects(
    () =>
      submitStudentExerciseAttempt(
        STUDENT_USER,
        'ex_cs302_02',
        [
          {
            questionId: firstQuestion.id,
            language: chosenLang,
            sourceCode: savedCode,
          },
        ],
        { sessionId: session.sessionId },
      ),
    (err: unknown) => err instanceof StudentPermissionError && err.statusCode === 409,
  );
});

test('Expired in-progress examination session auto-submits when student exercises are loaded', async () => {
  const freshExam = createFacultyExercise(FACULTY_USER, {
    title: 'Auto-Submit Timer Verification Exam',
    subjectId: 'sub_cs302',
    questionIds: ['q_cs302_01'],
    targetMode: 'Sections',
    targetSectionIds: ['sec_3a'],
    targetStudentIds: [],
    durationMinutes: 30,
    attemptLimit: 2,
    randomizeQuestions: false,
    startTime: new Date(Date.now() - 60000).toISOString(),
    endTime: new Date(Date.now() + 3600000).toISOString(),
    resultPublicationMode: 'total_with_breakdown',
    publishNow: true,
  });

  const session2 = await startStudentExerciseSession(STUDENT_USER, freshExam.id);
  const stored = activeExamSessions.get(session2.sessionId)!;
  stored.expiresAt = new Date(Date.now() - 5000).toISOString();

  const payload = await getStudentExercisesPayload(STUDENT_USER);
  const ex = payload.exercises.find((e) => e.id === freshExam.id)!;
  assert.equal(ex.hasActiveSession, false);
  assert.equal(ex.latestSubmission?.sessionId, session2.sessionId);
  assert.equal(ex.latestSubmission?.autoSubmitted, true);
});

test('Student results strictly exclude unpublished exams and respect test-case breakdown visibility', () => {
  const results = getStudentResultsPayload(STUDENT_USER);
  const codes = results.publishedExams.map((e) => e.exerciseCode);
  assert.equal(codes.includes('EX-CS304-7C2D'), true);
  assert.equal(codes.includes('EX-CS302-48F1'), false);

  const cs304 = results.publishedExams.find((e) => e.exerciseCode === 'EX-CS304-7C2D')!;
  assert.equal(cs304.marksObtained, 19);
  assert.equal(cs304.passedTestCases, null);
  assert.equal(cs304.questionResults, undefined);
});

test('Student attendance exposes all 5 status counts for signed-in student only', () => {
  const att = getStudentAttendancePayload(STUDENT_USER);
  assert.ok(att.counts.present >= 1);
  assert.ok(att.counts.absent >= 1);
  assert.ok(att.counts.late >= 1);
  assert.ok(att.counts.od >= 1);
  assert.ok(att.counts.leave >= 1);
  assert.ok(att.subjectSummaries.length >= 4);
});

test('Student cannot assign outside section or modify immutable registerNumber/year/section fields', () => {
  assert.throws(
    () =>
      submitStudentAssignment(STUDENT_USER, 'asg_cs302_04', {
        artifactUrl: 'https://submissions.cse.edu/test.pdf',
      }),
    (err: unknown) => err instanceof StudentPermissionError && err.statusCode === 403,
  );

  assert.throws(
    () =>
      updateStudentContactProfile(STUDENT_USER, {
        registerNumber: '24CSE9999',
        sectionId: 'sec_3b',
      }),
    (err: unknown) => err instanceof StudentPermissionError && err.statusCode === 403,
  );

  const list = getStudentAssignmentsPayload(STUDENT_USER);
  assert.equal(list.assignments.some((a) => a.id === 'asg_cs302_04'), false);
  assert.equal(list.assignments.some((a) => a.id === 'asg_cs302_05'), true);
});

test('Leaderboard filters by examination and includes current student standing', () => {
  const board = getLeaderboardPayload(STUDENT_USER, undefined, undefined, 'ex_cs304_01');
  assert.ok(board.availableExercises.length >= 1);
  assert.ok(board.currentUserStanding !== null);
  assert.equal(board.currentUserStanding?.rank, 2);
});
