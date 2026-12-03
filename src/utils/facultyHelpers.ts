import type {
  AttendanceMarkStatus,
  ProgrammingQuestion,
  QuestionTestCase,
} from '../shared/facultyTypes';
import type { FacultyRecord, AcademicSection, SubjectRecord } from '../shared/hodTypes';
import { isSupportedLanguage } from './examHelpers';

export interface ResolvedFacultyScope {
  facultyRecordId: string;
  facultyCode: string;
  allowedSubjectIds: Set<string>;
  allowedSectionIds: Set<string>;
  allowedSubjectSectionPairs: Set<string>;
}

export function makeSubjectSectionKey(subjectId: string, sectionId: string): string {
  return `${subjectId}__${sectionId}`;
}

export function resolveFacultyPermissions(
  facultyCode: string,
  allFaculty: FacultyRecord[],
  allSubjects: SubjectRecord[],
  allSections: AcademicSection[],
): ResolvedFacultyScope {
  const faculty = allFaculty.find(
    (f) => f.facultyId.toUpperCase() === facultyCode.trim().toUpperCase(),
  );
  if (!faculty) {
    return {
      facultyRecordId: '',
      facultyCode,
      allowedSubjectIds: new Set(),
      allowedSectionIds: new Set(),
      allowedSubjectSectionPairs: new Set(),
    };
  }

  const facultyAllocatedSections = new Set(
    faculty.assignedAllocations.map((alloc) => alloc.sectionId),
  );
  const validSectionIds = new Set(allSections.map((s) => s.id));
  const allowedSubjectIds = new Set<string>();
  const allowedSectionIds = new Set<string>();
  const allowedSubjectSectionPairs = new Set<string>();

  for (const subject of allSubjects) {
    if (subject.status !== 'Active') continue;
    const isAssignedToFaculty =
      faculty.assignedSubjectIds.includes(subject.id) ||
      subject.assignedFacultyIds.includes(faculty.id);

    if (!isAssignedToFaculty) continue;

    allowedSubjectIds.add(subject.id);

    // Intersection of subject's assigned sections and faculty's allocated sections when available,
    // or all valid sections assigned to the subject if allocations weren't narrowed.
    const matchingSections = subject.assignedSectionIds.filter(
      (secId) =>
        validSectionIds.has(secId) &&
        (facultyAllocatedSections.size === 0 || facultyAllocatedSections.has(secId)),
    );

    for (const secId of matchingSections) {
      allowedSectionIds.add(secId);
      allowedSubjectSectionPairs.add(makeSubjectSectionKey(subject.id, secId));
    }
  }

  return {
    facultyRecordId: faculty.id,
    facultyCode: faculty.facultyId,
    allowedSubjectIds,
    allowedSectionIds,
    allowedSubjectSectionPairs,
  };
}

export function canFacultyAccessSubject(
  scope: ResolvedFacultyScope,
  subjectId: string,
): boolean {
  return scope.allowedSubjectIds.has(subjectId);
}

export function canFacultyAccessSection(
  scope: ResolvedFacultyScope,
  sectionId: string,
): boolean {
  return scope.allowedSectionIds.has(sectionId);
}

export function canFacultyAccessSubjectSection(
  scope: ResolvedFacultyScope,
  subjectId: string,
  sectionId: string,
): boolean {
  return scope.allowedSubjectSectionPairs.has(makeSubjectSectionKey(subjectId, sectionId));
}

export function generateUniqueExerciseCode(
  existingCodes: string[],
  subjectCode: string,
  fixedSuffix?: string,
): string {
  const cleanCode =
    subjectCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'CMS';
  const existingSet = new Set(existingCodes.map((c) => c.trim().toUpperCase()));

  if (fixedSuffix) {
    const candidate = `EX-${cleanCode}-${fixedSuffix.trim().toUpperCase()}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = new Uint8Array(2);
    globalThis.crypto.getRandomValues(bytes);
    const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    const candidate = `EX-${cleanCode}-${suffix}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }

  return `EX-${cleanCode}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function computeAttendanceSummary(
  entries: Array<{ status: AttendanceMarkStatus }>,
): {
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

  for (const item of entries) {
    if (item.status === 'Present') present += 1;
    else if (item.status === 'Absent') absent += 1;
    else if (item.status === 'Late') late += 1;
    else if (item.status === 'OD') od += 1;
    else if (item.status === 'Leave') leave += 1;
  }

  const total = entries.length;
  // Present, Late, and approved On-Duty (OD) count toward attended classes
  const attended = present + late + od;
  const attendancePct = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;

  return { total, present, absent, late, od, leave, attendancePct };
}

export interface QuestionValidationInput {
  subjectId: string;
  topic: string;
  title: string;
  difficulty: string;
  problemStatement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  sampleTestCases: QuestionTestCase[];
  hiddenTestCases: QuestionTestCase[];
  marks: number;
  timeLimitMs: number;
  memoryLimitMb: number;
  supportedLanguages: string[];
}

export function validateQuestionInput(input: QuestionValidationInput): string | null {
  if (!input.subjectId.trim()) return 'Assigned subject is required.';
  if (input.title.trim().length < 3) return 'Question title must be at least 3 characters.';
  if (input.topic.trim().length < 2) return 'Topic category is required.';
  if (!['Easy', 'Medium', 'Hard'].includes(input.difficulty)) {
    return 'Select a valid difficulty (Easy, Medium, or Hard).';
  }
  if (input.problemStatement.trim().length < 10) {
    return 'Problem statement must be at least 10 characters.';
  }
  if (!input.inputFormat.trim() || !input.outputFormat.trim()) {
    return 'Input and output format specifications are required.';
  }
  if (!input.constraints.trim()) {
    return 'Constraints specification is required.';
  }
  if (!Array.isArray(input.sampleTestCases) || input.sampleTestCases.length < 1) {
    return 'At least one sample test case is required.';
  }
  if (!Array.isArray(input.hiddenTestCases) || input.hiddenTestCases.length < 1) {
    return 'At least one hidden test case is required.';
  }
  for (const tc of [...input.sampleTestCases, ...input.hiddenTestCases]) {
    if (!tc.input.trim() || !tc.expectedOutput.trim()) {
      return 'All test cases must include both input and expected output.';
    }
  }
  if (!Number.isFinite(input.marks) || input.marks < 1 || input.marks > 100) {
    return 'Marks must be between 1 and 100.';
  }
  if (!Number.isFinite(input.timeLimitMs) || input.timeLimitMs < 200 || input.timeLimitMs > 15000) {
    return 'Time limit must be between 200ms and 15000ms.';
  }
  if (!Number.isFinite(input.memoryLimitMb) || input.memoryLimitMb < 32 || input.memoryLimitMb > 2048) {
    return 'Memory limit must be between 32 MB and 2048 MB.';
  }
  if (
    !Array.isArray(input.supportedLanguages) ||
    input.supportedLanguages.length < 1 ||
    !input.supportedLanguages.every((lang) => isSupportedLanguage(lang))
  ) {
    return 'Select at least one valid supported language (C, C++, Java, Python, or JavaScript).';
  }
  return null;
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function computeExerciseTotalMarks(
  questionIds: string[],
  questions: Pick<ProgrammingQuestion, 'id' | 'marks'>[],
): number {
  const byId = new Map(questions.map((q) => [q.id, q.marks]));
  return questionIds.reduce((sum, id) => sum + (byId.get(id) ?? 0), 0);
}
