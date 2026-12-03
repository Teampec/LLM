import crypto from 'node:crypto';
import type {
  AcademicSection,
  StudentImportRowInput,
  StudentRecord,
} from '../shared/hodTypes';

export function generateNextFacultyId(
  existingFacultyIds: string[],
  departmentCode: string = 'CSE',
): string {
  const dept = departmentCode.trim().toUpperCase() || 'CSE';
  const prefix = `FAC-${dept}-`;
  let maxSeq = 0;

  for (const id of existingFacultyIds) {
    const upper = id.trim().toUpperCase();
    if (upper.startsWith(prefix)) {
      const numericPart = Number.parseInt(upper.slice(prefix.length), 10);
      if (Number.isFinite(numericPart) && numericPart > maxSeq) {
        maxSeq = numericPart;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function generateJoiningCode(
  departmentCode: string = 'CSE',
  entropyBytes?: string,
): string {
  const dept = departmentCode.trim().toUpperCase() || 'CSE';
  const raw =
    entropyBytes && entropyBytes.trim().length >= 6
      ? entropyBytes.trim().toUpperCase()
      : crypto.randomBytes(3).toString('hex').toUpperCase();
  return `JOIN-${dept}-${raw.slice(0, 6)}`;
}

export function generateNextRegisterNumber(
  existingRegisterNumbers: string[],
  batchCode: string = '24CSE',
): string {
  const prefix = batchCode.trim().toUpperCase() || '24CSE';
  let maxSeq = 1000;

  for (const reg of existingRegisterNumbers) {
    const upper = reg.trim().toUpperCase();
    if (upper.startsWith(prefix)) {
      const suffix = Number.parseInt(upper.slice(prefix.length), 10);
      if (Number.isFinite(suffix) && suffix > maxSeq) {
        maxSeq = suffix;
      }
    }
  }

  return `${prefix}${maxSeq + 1}`;
}

export function computeSectionStudentCounts(
  sections: Pick<AcademicSection, 'id'>[],
  students: Pick<StudentRecord, 'sectionId'>[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const section of sections) {
    counts[section.id] = 0;
  }
  for (const student of students) {
    if (student.sectionId) {
      counts[student.sectionId] = (counts[student.sectionId] ?? 0) + 1;
    }
  }
  return counts;
}

export interface ParsedExcelStudentResult {
  validRows: StudentImportRowInput[];
  invalidRows: Array<{ rowNumber: number; identifier: string; reason: string }>;
}

function pickColumnValue(raw: Record<string, unknown>, candidates: string[]): string {
  const normalizedMap = new Map<string, unknown>();
  for (const [key, value] of Object.entries(raw)) {
    normalizedMap.set(key.trim().toLowerCase().replace(/[\s_-]+/g, ''), value);
  }
  for (const candidate of candidates) {
    const val = normalizedMap.get(candidate.toLowerCase().replace(/[\s_-]+/g, ''));
    if (val !== undefined && val !== null) {
      const str = String(val).trim();
      if (str.length > 0) return str;
    }
  }
  return '';
}

export function normalizeSpreadsheetStudentRows(
  rawRows: Array<Record<string, unknown>>,
): ParsedExcelStudentResult {
  const validRows: StudentImportRowInput[] = [];
  const invalidRows: Array<{ rowNumber: number; identifier: string; reason: string }> = [];

  rawRows.forEach((raw, index) => {
    const rowNumber = index + 2; // Excel row 1 is header
    const fullName = pickColumnValue(raw, ['Full Name', 'fullName', 'Student Name', 'Name']);
    const registerNumber = pickColumnValue(raw, [
      'Register Number',
      'registerNumber',
      'Reg No',
      'RegNo',
      'Roll Number',
    ]);
    const email = pickColumnValue(raw, ['Email', 'Institutional Email', 'Email ID']);
    const phone = pickColumnValue(raw, ['Phone', 'Mobile', 'Phone Number']);
    const guardianPhone = pickColumnValue(raw, ['Guardian Phone', 'Parent Phone', 'Emergency Contact']);
    const batchName = pickColumnValue(raw, ['Batch', 'Academic Batch', 'Batch Name']);
    const yearLabel = pickColumnValue(raw, ['Academic Year', 'Year', 'Year of Study']);
    const sectionName = pickColumnValue(raw, ['Section', 'Section Name']);

    const identifierLabel = registerNumber || email || fullName || `Row ${rowNumber}`;

    if (!fullName || fullName.length < 2) {
      invalidRows.push({
        rowNumber,
        identifier: identifierLabel,
        reason: 'Full Name is required (minimum 2 characters).',
      });
      return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      invalidRows.push({
        rowNumber,
        identifier: identifierLabel,
        reason: 'A valid institutional email address is required.',
      });
      return;
    }

    if (registerNumber && !/^[A-Za-z0-9_-]{4,24}$/.test(registerNumber)) {
      invalidRows.push({
        rowNumber,
        identifier: identifierLabel,
        reason: 'Register Number must be 4-24 alphanumeric characters.',
      });
      return;
    }

    validRows.push({
      fullName,
      registerNumber: registerNumber ? registerNumber.toUpperCase() : undefined,
      email: email.toLowerCase(),
      phone: phone || '+1-555-0199',
      guardianPhone: guardianPhone || '+1-555-0100',
      batchName: batchName || undefined,
      yearLabel: yearLabel || undefined,
      sectionName: sectionName || undefined,
    });
  });

  return { validRows, invalidRows };
}

export function formatCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula prefixes (=, +, -, @) before quoting CSV export cells
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvString(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): string {
  const headerLine = headers.map((h) => formatCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => formatCsvCell(cell)).join(','));
  return [headerLine, ...bodyLines].join('\n');
}
