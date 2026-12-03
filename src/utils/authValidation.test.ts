import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSessionExpired,
  parseRememberedLoginHint,
  ROLE_IDENTIFIER_META,
  validateForgotPasswordForm,
  validateLoginForm,
} from './authValidation';

test('ROLE_IDENTIFIER_META exposes role-specific field labels for HOD, Faculty, and Student', () => {
  assert.equal(ROLE_IDENTIFIER_META.HOD.identifierLabel, 'HOD ID');
  assert.equal(ROLE_IDENTIFIER_META.FACULTY.identifierLabel, 'Faculty ID');
  assert.equal(ROLE_IDENTIFIER_META.STUDENT.identifierLabel, 'Register Number');
});

test('validateLoginForm enforces role-specific identifier and password checks', () => {
  const emptyHod = validateLoginForm('HOD', '', '');
  assert.equal(emptyHod.identifier, 'HOD ID is required.');
  assert.equal(emptyHod.password, 'Password is required.');

  const invalidStudent = validateLoginForm('STUDENT', '24 CSE!', '123');
  assert.equal(
    invalidStudent.identifier,
    'Register Number may contain only letters, numbers, dots, underscores, or hyphens.',
  );
  assert.equal(invalidStudent.password, 'Password must be at least 6 characters.');

  const validFaculty = validateLoginForm('FACULTY', 'FAC-CSE-014', 'FacultyPortal@2026');
  assert.deepEqual(validFaculty, {});
});

test('validateForgotPasswordForm validates identifier and institutional email', () => {
  const empty = validateForgotPasswordForm('STUDENT', '', 'bad-email');
  assert.equal(empty.identifier, 'Register Number is required.');
  assert.equal(empty.email, 'Enter a valid institutional email address.');

  const valid = validateForgotPasswordForm('HOD', 'HOD-CSE-001', 'hod@cse.edu');
  assert.deepEqual(valid, {});
});

test('isSessionExpired accurately evaluates expiration timestamps', () => {
  assert.equal(isSessionExpired(null, 1000), true);
  assert.equal(isSessionExpired(1000, 1000), true);
  assert.equal(isSessionExpired(1000, 1500), true);
  assert.equal(isSessionExpired(2000, 1500), false);
});

test('parseRememberedLoginHint safely parses valid non-secret hints and rejects corrupt payloads', () => {
  assert.deepEqual(
    parseRememberedLoginHint(JSON.stringify({ role: 'STUDENT', identifier: '24CSE1042' })),
    { role: 'STUDENT', identifier: '24CSE1042' },
  );
  assert.equal(parseRememberedLoginHint('{"role":"ADMIN","identifier":"X"}'), null);
  assert.equal(parseRememberedLoginHint('not-json'), null);
});
