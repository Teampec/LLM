import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisibilityFromPublicationMode,
  computePartialQuestionMarks,
  computeRemainingSeconds,
  computeServerExpiryIso,
  detectDemonstrationDiagnostics,
  getMonacoLanguageId,
  getStarterCodeTemplate,
  scaleExamTotalMarks,
  SUPPORTED_LANGUAGES,
  validateExerciseSchedule,
} from './examHelpers';

test('supports all five required programming languages and Monaco mappings', () => {
  assert.deepEqual(SUPPORTED_LANGUAGES, ['C', 'C++', 'Java', 'Python', 'JavaScript']);
  assert.equal(getMonacoLanguageId('C'), 'c');
  assert.equal(getMonacoLanguageId('C++'), 'cpp');
  assert.equal(getMonacoLanguageId('Java'), 'java');
  assert.equal(getMonacoLanguageId('Python'), 'python');
  assert.equal(getMonacoLanguageId('JavaScript'), 'javascript');

  for (const lang of SUPPORTED_LANGUAGES) {
    const starter = getStarterCodeTemplate(lang, 'Sample Problem');
    assert.ok(starter.includes('Sample Problem'));
  }
});

test('validateExerciseSchedule rejects invalid or inverted start/end times', () => {
  assert.equal(
    validateExerciseSchedule('2026-12-01T09:00:00Z', '2026-12-10T18:00:00Z'),
    null,
  );
  assert.ok(validateExerciseSchedule('2026-12-10T18:00:00Z', '2026-12-01T09:00:00Z') !== null);
  assert.ok(validateExerciseSchedule('invalid', '2026-12-10T18:00:00Z') !== null);
});

test('server expiry caps at exercise endTime and computes remaining seconds safely', () => {
  const startedAt = '2026-12-03T10:00:00.000Z';
  // 60 min duration vs earlier endTime (25 mins after start)
  const capped = computeServerExpiryIso(startedAt, 60, '2026-12-03T10:25:00.000Z');
  assert.equal(capped, '2026-12-03T10:25:00.000Z');

  const remaining = computeRemainingSeconds(capped, Date.parse('2026-12-03T10:20:00.000Z'));
  assert.equal(remaining, 300);
  assert.equal(computeRemainingSeconds(capped, Date.parse('2026-12-03T10:26:00.000Z')), 0);
});

test('partial marks and custom exam scaling calculate accurately', () => {
  assert.equal(computePartialQuestionMarks(2, 4, 25), 12.5);
  assert.equal(computePartialQuestionMarks(4, 4, 25), 25);
  assert.equal(computePartialQuestionMarks(0, 4, 25), 0);
  assert.equal(scaleExamTotalMarks(30, 60, 100), 50);
});

test('publication modes map strictly to visibility policies', () => {
  assert.deepEqual(buildVisibilityFromPublicationMode('total_only', true), {
    showScoreToStudents: true,
    showTestCaseBreakdown: false,
    showRankOnLeaderboard: true,
  });
  assert.deepEqual(buildVisibilityFromPublicationMode('total_with_breakdown', false), {
    showScoreToStudents: true,
    showTestCaseBreakdown: true,
    showRankOnLeaderboard: false,
  });
});

test('demonstration diagnostics flag syntax, runtime, and partial markers without executing code', () => {
  const compile = detectDemonstrationDiagnostics('C++', 'int main() { return 0;');
  assert.equal(compile.verdict, 'Compilation Error');
  assert.ok(compile.compileError);

  const runtime = detectDemonstrationDiagnostics('Python', 'def solve():\n    x = 10 / 0\n    print(x)\n');
  assert.equal(runtime.verdict, 'Runtime Error');
  assert.ok(runtime.runtimeError);

  const preview = detectDemonstrationDiagnostics(
    'JavaScript',
    'function solve(arr) {\n  const total = arr.reduce((a, b) => a + b, 0);\n  return total;\n}\nconsole.log(solve([1, 2, 3]));',
  );
  assert.equal(preview.verdict, 'Demonstration Preview');
  assert.equal(preview.passRatio, 1);
});
