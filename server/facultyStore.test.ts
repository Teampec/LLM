import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FacultyPermissionError,
  getFacultyQuestions,
  getFacultyStudentRecordDetail,
  getFacultyStudents,
  saveFacultyAttendanceSession,
} from './facultyStore';
import type { UserProfile } from '../src/shared/types';

const FACULTY_USER: UserProfile = {
  id: 'usr_fac_01',
  email: 'faculty@cse.edu',
  fullName: 'Prof. Marcus Sterling',
  designation: 'Associate Professor',
  role: 'FACULTY',
  collegeId: 'col_nit_01',
  collegeName: 'Northbridge Institute of Technology',
  departmentId: 'dept_cse_01',
  departmentCode: 'CSE',
  departmentName: 'Computer Science & Engineering',
  employeeOrRollCode: 'FAC-CSE-014',
  avatarUrl: '/src/assets/images/avatar_faculty_profile_1796231611864.jpg',
  preferences: {
    emailDigest: true,
    examReminders: true,
    attendanceAlerts: false,
    compactTables: false,
  },
};

test('Faculty student queries strictly return assigned sections and deny unauthorized sections/students', () => {
  const { students, assignedSections } = getFacultyStudents(FACULTY_USER);
  const allowedSectionIds = new Set(assignedSections.map((s) => s.sectionId));

  assert.equal(allowedSectionIds.has('sec_3a'), true);
  assert.equal(allowedSectionIds.has('sec_2a'), false);
  assert.ok(students.length > 0);
  for (const stu of students) {
    assert.equal(allowedSectionIds.has(stu.sectionId), true);
  }

  // Attempting to filter or inspect a student from Year II Section A (stu_06, sec_2a) must fail with 403
  assert.throws(
    () => getFacultyStudents(FACULTY_USER, 'sec_2a'),
    (err: unknown) => err instanceof FacultyPermissionError && err.statusCode === 403,
  );
  assert.throws(
    () => getFacultyStudentRecordDetail(FACULTY_USER, 'stu_06'),
    (err: unknown) => err instanceof FacultyPermissionError && err.statusCode === 403,
  );
});

test('Faculty cannot inspect questions or mark attendance for unassigned subjects', () => {
  assert.throws(
    () => getFacultyQuestions(FACULTY_USER, 'sub_cs402'),
    (err: unknown) => err instanceof FacultyPermissionError && err.statusCode === 403,
  );

  assert.throws(
    () =>
      saveFacultyAttendanceSession(FACULTY_USER, {
        subjectId: 'sub_cs402',
        sectionId: 'sec_4a',
        date: '2026-12-02',
        topic: 'Unauthorized attempt',
        auditReason: 'Test',
        entries: [{ studentId: 'stu_09', status: 'Present' }],
      }),
    (err: unknown) => err instanceof FacultyPermissionError && err.statusCode === 403,
  );
});
