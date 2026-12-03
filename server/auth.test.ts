import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findUserByEmail,
  findUserByIdentifier,
  issueSessionToken,
  revokeSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth';
import { DEV_SAMPLE_PASSWORDS } from './data';

test('findUserByIdentifier resolves role-specific IDs (HOD ID, Faculty ID, Register Number)', () => {
  const hod = findUserByIdentifier('HOD-CSE-001');
  const faculty = findUserByIdentifier('fac-cse-014');
  const student = findUserByIdentifier('24CSE1042');

  assert.equal(hod?.profile.role, 'HOD');
  assert.equal(faculty?.profile.role, 'FACULTY');
  assert.equal(student?.profile.role, 'STUDENT');
  assert.equal(findUserByIdentifier('UNKNOWN-999'), undefined);
});

test('verifyPassword validates scrypt-hashed sample credentials and rejects wrong passwords', () => {
  const hod = findUserByEmail('hod@cse.edu');
  assert.ok(hod, 'HOD sample user must exist');
  assert.equal(verifyPassword(DEV_SAMPLE_PASSWORDS.HOD, hod), true);
  assert.equal(verifyPassword('WrongPassword123', hod), false);
});

test('issueSessionToken and verifySessionToken enforce integrity, expiry, and revocation', () => {
  const faculty = findUserByEmail('faculty@cse.edu');
  assert.ok(faculty);

  const { token, expiresAt } = issueSessionToken(faculty.profile, { rememberMe: true });
  assert.ok(expiresAt > Date.now());

  const decoded = verifySessionToken(token);
  assert.ok(decoded);
  assert.equal(decoded.sub, faculty.profile.id);
  assert.equal(decoded.role, 'FACULTY');
  assert.equal(decoded.rememberMe, true);

  // Expired token must fail verification
  const expired = issueSessionToken(faculty.profile, { ttlMs: -1000 });
  assert.equal(verifySessionToken(expired.token), null);

  // Tampered signature must fail
  const tampered = `${token.slice(0, -4)}zzzz`;
  assert.equal(verifySessionToken(tampered), null);

  // Revoked token must fail
  revokeSessionToken(decoded.jti);
  assert.equal(verifySessionToken(token), null);
});
