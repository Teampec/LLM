import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvString,
  computeSectionStudentCounts,
  generateJoiningCode,
  generateNextFacultyId,
  generateNextRegisterNumber,
  normalizeSpreadsheetStudentRows,
} from './hodHelpers';

test('generateNextFacultyId increments sequentially per department code', () => {
  assert.equal(generateNextFacultyId([], 'CSE'), 'FAC-CSE-001');
  assert.equal(
    generateNextFacultyId(['FAC-CSE-008', 'FAC-CSE-014', 'FAC-CSE-021'], 'CSE'),
    'FAC-CSE-022',
  );
  assert.equal(generateNextFacultyId(['FAC-ECE-009'], 'CSE'), 'FAC-CSE-001');
});

test('generateJoiningCode formats clean unique department joining code', () => {
  assert.equal(generateJoiningCode('CSE', 'A9F2C1'), 'JOIN-CSE-A9F2C1');
  const randomCode = generateJoiningCode('CSE');
  assert.match(randomCode, /^JOIN-CSE-[A-F0-9]{6}$/);
});

test('generateNextRegisterNumber increments highest existing sequence for a batch prefix', () => {
  assert.equal(generateNextRegisterNumber([], '25CSE'), '25CSE1001');
  assert.equal(
    generateNextRegisterNumber(['24CSE1042', '24CSE1045', '23CSE1099'], '24CSE'),
    '24CSE1046',
  );
});

test('computeSectionStudentCounts computes accurate per-section headcounts', () => {
  const sections = [{ id: 'sec_a' }, { id: 'sec_b' }, { id: 'sec_c' }];
  const students = [
    { sectionId: 'sec_a' },
    { sectionId: 'sec_a' },
    { sectionId: 'sec_b' },
  ];
  assert.deepEqual(computeSectionStudentCounts(sections, students), {
    sec_a: 2,
    sec_b: 1,
    sec_c: 0,
  });
});

test('normalizeSpreadsheetStudentRows validates required fields and normalizes flexible Excel headers', () => {
  const result = normalizeSpreadsheetStudentRows([
    {
      'Full Name': 'Rohan Kulkarni',
      'Register Number': '24cse1090',
      Email: 'Rohan.K@cse.edu',
      Batch: 'Batch 2024–2028',
      Year: 'Year II',
      Section: 'Section A',
    },
    {
      'Full Name': 'A',
      Email: 'bad-email',
    },
  ]);

  assert.equal(result.validRows.length, 1);
  assert.equal(result.validRows[0].registerNumber, '24CSE1090');
  assert.equal(result.validRows[0].email, 'rohan.k@cse.edu');
  assert.equal(result.invalidRows.length, 1);
  assert.equal(result.invalidRows[0].rowNumber, 3);
});

test('buildCsvString escapes quotes and neutralizes formula injection prefixes', () => {
  const csv = buildCsvString(['Name', 'Note'], [['Alice "A"', '=CMD()']]);
  assert.equal(csv, '"Name","Note"\n"Alice ""A""","\'=CMD()"');
});
