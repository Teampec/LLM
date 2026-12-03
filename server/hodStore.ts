import crypto from 'node:crypto';
import type {
  AcademicBatch,
  AcademicSection,
  AcademicYearLevel,
  AccountStatus,
  ApprovalRequestRecord,
  AuditCategory,
  AuditLogEntry,
  AuthSessionLogEntry,
  FacultyAttendanceRecord,
  FacultyRecord,
  FacultySectionAllocation,
  HodAcademicStructurePayload,
  HodDashboardSummaryPayload,
  HodReportsPayload,
  HodStatusOverviewPayload,
  StudentAttendanceSessionRecord,
  StudentImportResult,
  StudentImportRowInput,
  StudentRecord,
  SubjectRecord,
} from '../src/shared/hodTypes';
import type { UserProfile, UserRole } from '../src/shared/types';
import {
  computeSectionStudentCounts,
  generateJoiningCode,
  generateNextFacultyId,
  generateNextRegisterNumber,
} from '../src/utils/hodHelpers';
import { ACADEMIC_TERMS, ACTIVE_TERM, SAMPLE_DEPARTMENT } from './data';

const TODAY_DATE = '2026-12-02';

export const hodBatches: AcademicBatch[] = [
  {
    id: 'batch_2022_2026',
    departmentId: SAMPLE_DEPARTMENT.id,
    name: 'Batch 2022–2026',
    code: '22CSE',
    startYear: 2022,
    endYear: 2026,
    status: 'Active',
    createdAt: '2022-08-01T09:00:00Z',
  },
  {
    id: 'batch_2023_2027',
    departmentId: SAMPLE_DEPARTMENT.id,
    name: 'Batch 2023–2027',
    code: '23CSE',
    startYear: 2023,
    endYear: 2027,
    status: 'Active',
    createdAt: '2023-08-01T09:00:00Z',
  },
  {
    id: 'batch_2024_2028',
    departmentId: SAMPLE_DEPARTMENT.id,
    name: 'Batch 2024–2028',
    code: '24CSE',
    startYear: 2024,
    endYear: 2028,
    status: 'Active',
    createdAt: '2024-08-01T09:00:00Z',
  },
  {
    id: 'batch_2025_2029',
    departmentId: SAMPLE_DEPARTMENT.id,
    name: 'Batch 2025–2029',
    code: '25CSE',
    startYear: 2025,
    endYear: 2029,
    status: 'Active',
    createdAt: '2025-08-01T09:00:00Z',
  },
];

export const hodAcademicYears: AcademicYearLevel[] = [
  {
    id: 'yr_b22_4',
    batchId: 'batch_2022_2026',
    yearNumber: 4,
    label: 'Year IV',
    semesterLabel: 'Semester VII',
    academicTermLabel: '2025–2026',
    status: 'Active',
  },
  {
    id: 'yr_b23_3',
    batchId: 'batch_2023_2027',
    yearNumber: 3,
    label: 'Year III',
    semesterLabel: 'Semester V',
    academicTermLabel: '2025–2026',
    status: 'Active',
  },
  {
    id: 'yr_b24_2',
    batchId: 'batch_2024_2028',
    yearNumber: 2,
    label: 'Year II',
    semesterLabel: 'Semester III',
    academicTermLabel: '2025–2026',
    status: 'Active',
  },
  {
    id: 'yr_b25_1',
    batchId: 'batch_2025_2029',
    yearNumber: 1,
    label: 'Year I',
    semesterLabel: 'Semester I',
    academicTermLabel: '2025–2026',
    status: 'Active',
  },
];

export const hodSections: AcademicSection[] = [
  {
    id: 'sec_4a',
    batchId: 'batch_2022_2026',
    academicYearId: 'yr_b22_4',
    name: 'Section A',
    capacity: 65,
    advisorFacultyId: 'fac_02',
    roomNumber: 'LH-401',
  },
  {
    id: 'sec_3a',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    name: 'Section A',
    capacity: 65,
    advisorFacultyId: 'fac_01',
    roomNumber: 'LH-204',
  },
  {
    id: 'sec_3b',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    name: 'Section B',
    capacity: 65,
    advisorFacultyId: 'fac_03',
    roomNumber: 'LH-208',
  },
  {
    id: 'sec_2a',
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    name: 'Section A',
    capacity: 65,
    advisorFacultyId: 'fac_04',
    roomNumber: 'LH-105',
  },
  {
    id: 'sec_2b',
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    name: 'Section B',
    capacity: 65,
    advisorFacultyId: 'fac_05',
    roomNumber: 'LH-109',
  },
  {
    id: 'sec_1a',
    batchId: 'batch_2025_2029',
    academicYearId: 'yr_b25_1',
    name: 'Section A',
    capacity: 70,
    advisorFacultyId: 'fac_06',
    roomNumber: 'LH-004',
  },
];

export const hodFaculty: FacultyRecord[] = [
  {
    id: 'fac_01',
    facultyId: 'FAC-CSE-014',
    joiningCode: 'JOIN-CSE-49K2A1',
    joiningCodeGeneratedAt: '2025-07-15T09:30:00Z',
    fullName: 'Prof. Marcus Sterling',
    email: 'faculty@cse.edu',
    phone: '+1-555-0142',
    designation: 'Associate Professor',
    specialization: 'Algorithms & Database Systems',
    weeklyHoursTarget: 16,
    status: 'Active',
    assignedSubjectIds: ['sub_cs302', 'sub_cs304', 'sub_cs511'],
    assignedAllocations: [
      { academicYearId: 'yr_b23_3', sectionId: 'sec_3a' },
      { academicYearId: 'yr_b23_3', sectionId: 'sec_3b' },
    ],
    joinedOn: '2020-08-12',
    lastLoginAt: '2026-12-02T08:15:00Z',
  },
  {
    id: 'fac_02',
    facultyId: 'FAC-CSE-008',
    joiningCode: 'JOIN-CSE-83B9M4',
    joiningCodeGeneratedAt: '2025-07-10T11:00:00Z',
    fullName: 'Dr. Priya Nair',
    email: 'priya.nair@cse.edu',
    phone: '+1-555-0148',
    designation: 'Professor',
    specialization: 'Computer Architecture & Distributed Cloud',
    weeklyHoursTarget: 12,
    status: 'Active',
    assignedSubjectIds: ['sub_cs301', 'sub_cs402'],
    assignedAllocations: [
      { academicYearId: 'yr_b23_3', sectionId: 'sec_3a' },
      { academicYearId: 'yr_b22_4', sectionId: 'sec_4a' },
    ],
    joinedOn: '2018-06-04',
    lastLoginAt: '2026-12-02T08:42:00Z',
  },
  {
    id: 'fac_03',
    facultyId: 'FAC-CSE-021',
    joiningCode: 'JOIN-CSE-71P4D8',
    joiningCodeGeneratedAt: '2025-08-01T10:15:00Z',
    fullName: 'Prof. David Alverez',
    email: 'david.alverez@cse.edu',
    phone: '+1-555-0153',
    designation: 'Assistant Professor',
    specialization: 'Operating Systems & Computer Networks',
    weeklyHoursTarget: 20,
    status: 'Active',
    assignedSubjectIds: ['sub_cs201', 'sub_cs511'],
    assignedAllocations: [
      { academicYearId: 'yr_b24_2', sectionId: 'sec_2a' },
      { academicYearId: 'yr_b23_3', sectionId: 'sec_3b' },
    ],
    joinedOn: '2021-07-19',
    lastLoginAt: '2026-12-02T09:04:00Z',
  },
  {
    id: 'fac_04',
    facultyId: 'FAC-CSE-019',
    joiningCode: 'JOIN-CSE-52N6C3',
    joiningCodeGeneratedAt: '2025-07-22T14:20:00Z',
    fullName: 'Dr. Hannah Brooks',
    email: 'hannah.brooks@cse.edu',
    phone: '+1-555-0161',
    designation: 'Assistant Professor',
    specialization: 'Software Engineering & Testing',
    weeklyHoursTarget: 15,
    status: 'Active',
    assignedSubjectIds: ['sub_cs306'],
    assignedAllocations: [
      { academicYearId: 'yr_b23_3', sectionId: 'sec_3a' },
      { academicYearId: 'yr_b24_2', sectionId: 'sec_2a' },
    ],
    joinedOn: '2022-01-10',
    lastLoginAt: '2026-12-01T17:30:00Z',
  },
  {
    id: 'fac_05',
    facultyId: 'FAC-CSE-022',
    joiningCode: 'JOIN-CSE-94V2Q7',
    joiningCodeGeneratedAt: '2025-08-09T09:45:00Z',
    fullName: 'Dr. Arvind Menon',
    email: 'arvind.menon@cse.edu',
    phone: '+1-555-0167',
    designation: 'Associate Professor',
    specialization: 'Discrete Mathematics & Compiler Design',
    weeklyHoursTarget: 14,
    status: 'Active',
    assignedSubjectIds: ['sub_cs201', 'sub_cs402'],
    assignedAllocations: [
      { academicYearId: 'yr_b24_2', sectionId: 'sec_2b' },
      { academicYearId: 'yr_b22_4', sectionId: 'sec_4a' },
    ],
    joinedOn: '2019-09-01',
    lastLoginAt: '2026-12-02T07:55:00Z',
  },
  {
    id: 'fac_06',
    facultyId: 'FAC-CSE-023',
    joiningCode: 'JOIN-CSE-30W5R9',
    joiningCodeGeneratedAt: '2025-08-20T08:30:00Z',
    fullName: 'Prof. Claire Dawson',
    email: 'claire.dawson@cse.edu',
    phone: '+1-555-0174',
    designation: 'Lab Instructor',
    specialization: 'C Programming & Linux Systems Lab',
    weeklyHoursTarget: 18,
    status: 'Inactive',
    assignedSubjectIds: ['sub_cs101'],
    assignedAllocations: [{ academicYearId: 'yr_b25_1', sectionId: 'sec_1a' }],
    joinedOn: '2024-02-15',
    lastLoginAt: '2026-11-18T16:10:00Z',
  },
];

export const hodSubjects: SubjectRecord[] = [
  {
    id: 'sub_cs101',
    code: 'CS101',
    title: 'Problem Solving & C Programming',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_b25_1',
    semesterNumber: 1,
    assignedSectionIds: ['sec_1a'],
    assignedFacultyIds: ['fac_06'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-10T09:00:00Z',
  },
  {
    id: 'sub_cs201',
    code: 'CS201',
    title: 'Discrete Structures & Object-Oriented Systems',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_b24_2',
    semesterNumber: 3,
    assignedSectionIds: ['sec_2a', 'sec_2b'],
    assignedFacultyIds: ['fac_03', 'fac_05'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-12T10:00:00Z',
  },
  {
    id: 'sub_cs301',
    code: 'CS301',
    title: 'Computer Organization & Architecture',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_b23_3',
    semesterNumber: 5,
    assignedSectionIds: ['sec_3a', 'sec_3b'],
    assignedFacultyIds: ['fac_02'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-14T11:30:00Z',
  },
  {
    id: 'sub_cs302',
    code: 'CS302',
    title: 'Data Structures & Algorithms',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_b23_3',
    semesterNumber: 5,
    assignedSectionIds: ['sec_3a', 'sec_3b'],
    assignedFacultyIds: ['fac_01'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-14T11:45:00Z',
  },
  {
    id: 'sub_cs304',
    code: 'CS304',
    title: 'Database Management Systems',
    credits: 4,
    type: 'Core',
    academicYearId: 'yr_b23_3',
    semesterNumber: 5,
    assignedSectionIds: ['sec_3a', 'sec_3b'],
    assignedFacultyIds: ['fac_01'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-15T09:15:00Z',
  },
  {
    id: 'sub_cs306',
    code: 'CS306',
    title: 'Software Engineering Principles',
    credits: 3,
    type: 'Elective',
    academicYearId: 'yr_b23_3',
    semesterNumber: 5,
    assignedSectionIds: ['sec_3a'],
    assignedFacultyIds: ['fac_04'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-15T14:00:00Z',
  },
  {
    id: 'sub_cs511',
    code: 'CS511',
    title: 'Operating Systems & Systems Programming Lab',
    credits: 2,
    type: 'Lab',
    academicYearId: 'yr_b23_3',
    semesterNumber: 5,
    assignedSectionIds: ['sec_3a', 'sec_3b'],
    assignedFacultyIds: ['fac_01', 'fac_03'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-16T09:00:00Z',
  },
  {
    id: 'sub_cs402',
    code: 'CS402',
    title: 'Distributed Systems & Microservices',
    credits: 4,
    type: 'Elective',
    academicYearId: 'yr_b22_4',
    semesterNumber: 7,
    assignedSectionIds: ['sec_4a'],
    assignedFacultyIds: ['fac_02', 'fac_05'],
    status: 'Active',
    createdByRole: 'HOD',
    createdAt: '2025-07-18T10:30:00Z',
  },
];

export const hodStudents: StudentRecord[] = [
  {
    id: 'stu_01',
    registerNumber: '24CSE1042',
    fullName: 'Maya Chen',
    email: 'student@cse.edu',
    phone: '+1-555-0201',
    guardianPhone: '+1-555-0301',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3a',
    status: 'Active',
    attendancePct: 91.2,
    cgpa: 8.94,
    creditsEarned: 92,
    admissionMode: 'Direct Entry',
    enrolledOn: '2023-08-18',
  },
  {
    id: 'stu_02',
    registerNumber: '23CSE1008',
    fullName: 'Liam O’Connor',
    email: 'liam.oconnor@cse.edu',
    phone: '+1-555-0202',
    guardianPhone: '+1-555-0302',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3a',
    status: 'Active',
    attendancePct: 88.5,
    cgpa: 8.42,
    creditsEarned: 92,
    admissionMode: 'Direct Entry',
    enrolledOn: '2023-08-18',
  },
  {
    id: 'stu_03',
    registerNumber: '23CSE1015',
    fullName: 'Ananya Deshmukh',
    email: 'ananya.d@cse.edu',
    phone: '+1-555-0203',
    guardianPhone: '+1-555-0303',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3a',
    status: 'Active',
    attendancePct: 94.0,
    cgpa: 9.28,
    creditsEarned: 92,
    admissionMode: 'Direct Entry',
    enrolledOn: '2023-08-18',
  },
  {
    id: 'stu_04',
    registerNumber: '23CSE1049',
    fullName: 'Noah Patel',
    email: 'noah.patel@cse.edu',
    phone: '+1-555-0204',
    guardianPhone: '+1-555-0304',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3b',
    status: 'Active',
    attendancePct: 71.4,
    cgpa: 7.45,
    creditsEarned: 88,
    admissionMode: 'Direct Entry',
    enrolledOn: '2023-08-19',
  },
  {
    id: 'stu_05',
    registerNumber: '23CSE1054',
    fullName: 'Sofia Rodriguez',
    email: 'sofia.r@cse.edu',
    phone: '+1-555-0205',
    guardianPhone: '+1-555-0305',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3b',
    status: 'Active',
    attendancePct: 86.2,
    cgpa: 8.15,
    creditsEarned: 92,
    admissionMode: 'Lateral Entry',
    enrolledOn: '2024-08-10',
  },
  {
    id: 'stu_06',
    registerNumber: '24CSE1004',
    fullName: 'Ethan Nakamura',
    email: 'ethan.n@cse.edu',
    phone: '+1-555-0206',
    guardianPhone: '+1-555-0306',
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    sectionId: 'sec_2a',
    status: 'Active',
    attendancePct: 90.1,
    cgpa: 8.76,
    creditsEarned: 48,
    admissionMode: 'Direct Entry',
    enrolledOn: '2024-08-14',
  },
  {
    id: 'stu_07',
    registerNumber: '24CSE1019',
    fullName: 'Zara Al-Mansoor',
    email: 'zara.m@cse.edu',
    phone: '+1-555-0207',
    guardianPhone: '+1-555-0307',
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    sectionId: 'sec_2a',
    status: 'Active',
    attendancePct: 84.8,
    cgpa: 8.09,
    creditsEarned: 48,
    admissionMode: 'Excel Import',
    enrolledOn: '2024-08-15',
  },
  {
    id: 'stu_08',
    registerNumber: '24CSE1031',
    fullName: 'Lucas Meyer',
    email: 'lucas.meyer@cse.edu',
    phone: '+1-555-0208',
    guardianPhone: '+1-555-0308',
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    sectionId: 'sec_2b',
    status: 'Active',
    attendancePct: 73.8,
    cgpa: 7.62,
    creditsEarned: 46,
    admissionMode: 'Excel Import',
    enrolledOn: '2024-08-15',
  },
  {
    id: 'stu_09',
    registerNumber: '22CSE1003',
    fullName: 'Chloe Bennett',
    email: 'chloe.b@cse.edu',
    phone: '+1-555-0209',
    guardianPhone: '+1-555-0309',
    batchId: 'batch_2022_2026',
    academicYearId: 'yr_b22_4',
    sectionId: 'sec_4a',
    status: 'Active',
    attendancePct: 93.4,
    cgpa: 9.18,
    creditsEarned: 136,
    admissionMode: 'Direct Entry',
    enrolledOn: '2022-08-16',
  },
  {
    id: 'stu_10',
    registerNumber: '22CSE1027',
    fullName: 'Vikramaditya Rao',
    email: 'vikram.rao@cse.edu',
    phone: '+1-555-0210',
    guardianPhone: '+1-555-0310',
    batchId: 'batch_2022_2026',
    academicYearId: 'yr_b22_4',
    sectionId: 'sec_4a',
    status: 'Active',
    attendancePct: 89.0,
    cgpa: 8.64,
    creditsEarned: 136,
    admissionMode: 'Direct Entry',
    enrolledOn: '2022-08-16',
  },
  {
    id: 'stu_11',
    registerNumber: '25CSE1001',
    fullName: 'Aisha Kapoor',
    email: 'aisha.k@cse.edu',
    phone: '+1-555-0211',
    guardianPhone: '+1-555-0311',
    batchId: 'batch_2025_2029',
    academicYearId: 'yr_b25_1',
    sectionId: 'sec_1a',
    status: 'Active',
    attendancePct: 95.5,
    cgpa: 9.05,
    creditsEarned: 22,
    admissionMode: 'Excel Import',
    enrolledOn: '2025-08-21',
  },
  {
    id: 'stu_12',
    registerNumber: '25CSE1012',
    fullName: 'Daniel Kim',
    email: 'daniel.kim@cse.edu',
    phone: '+1-555-0212',
    guardianPhone: '+1-555-0312',
    batchId: 'batch_2025_2029',
    academicYearId: 'yr_b25_1',
    sectionId: 'sec_1a',
    status: 'Inactive',
    attendancePct: 68.0,
    cgpa: 6.95,
    creditsEarned: 18,
    admissionMode: 'Direct Entry',
    enrolledOn: '2025-08-21',
  },
];

export const hodApprovals: ApprovalRequestRecord[] = [
  {
    id: 'apr_sub_01',
    category: 'Subject Request',
    title: 'CS504 · Cloud Native Infrastructure (Elective)',
    description:
      'Faculty request to introduce a 3-credit elective covering container orchestration, distributed tracing, and observability for Year III Semester V.',
    submittedById: 'fac_02',
    submittedByName: 'Dr. Priya Nair',
    submittedByCode: 'FAC-CSE-008',
    submittedAt: '2026-12-01T11:20:00Z',
    dueLabel: 'Due Dec 05',
    status: 'Pending',
    subjectPayload: {
      proposedCode: 'CS504',
      proposedTitle: 'Cloud Native Infrastructure',
      credits: 3,
      type: 'Elective',
      academicYearId: 'yr_b23_3',
      semesterNumber: 5,
      syllabusSummary:
        'Containers, Kubernetes scheduling, service discovery, and production telemetry.',
    },
  },
  {
    id: 'apr_sub_02',
    category: 'Subject Request',
    title: 'CS412 · Compiler Construction Lab',
    description:
      'Faculty proposal for a 2-credit hands-on lexical and syntax analyzer lab paired with Year IV theory curriculum.',
    submittedById: 'fac_05',
    submittedByName: 'Dr. Arvind Menon',
    submittedByCode: 'FAC-CSE-022',
    submittedAt: '2026-12-01T15:40:00Z',
    dueLabel: 'Due Dec 06',
    status: 'Pending',
    subjectPayload: {
      proposedCode: 'CS412',
      proposedTitle: 'Compiler Construction Lab',
      credits: 2,
      type: 'Lab',
      academicYearId: 'yr_b22_4',
      semesterNumber: 7,
      syllabusSummary:
        'Lexical scanning, recursive-descent parsing, AST optimization, and IR generation.',
    },
  },
  {
    id: 'apr_att_01',
    category: 'Attendance Condonation',
    title: 'Medical Condonation · 23CSE1049 (Noah Patel)',
    description:
      'Certified medical leave documentation for 4 missed CS302 & CS304 sessions between Nov 18 and Nov 21.',
    submittedById: 'fac_03',
    submittedByName: 'Prof. David Alverez',
    submittedByCode: 'FAC-CSE-021',
    submittedAt: '2026-12-02T09:10:00Z',
    dueLabel: 'Due Dec 06',
    status: 'Pending',
  },
  {
    id: 'apr_res_01',
    category: 'Result Publication',
    title: 'CS302 Internal Assessment Sheet · Year III Section A',
    description:
      'Moderation review and sign-off for Mid-Term & Lab Assessment marks covering 64 enrolled students.',
    submittedById: 'fac_01',
    submittedByName: 'Prof. Marcus Sterling',
    submittedByCode: 'FAC-CSE-014',
    submittedAt: '2026-11-30T16:45:00Z',
    dueLabel: 'Due Dec 04',
    status: 'Pending',
  },
  {
    id: 'apr_sec_01',
    category: 'Section Transfer',
    title: 'Section Reassignment Request · 24CSE1031 (Lucas Meyer)',
    description:
      'Advisor-endorsed transfer from Year II Section B to Section A to align elective lab schedule.',
    submittedById: 'fac_05',
    submittedByName: 'Dr. Arvind Menon',
    submittedByCode: 'FAC-CSE-022',
    submittedAt: '2026-11-29T13:15:00Z',
    dueLabel: 'Due Dec 07',
    status: 'Pending',
  },
];

export const hodAttendanceSessions: StudentAttendanceSessionRecord[] = [
  {
    id: 'att_01',
    date: TODAY_DATE,
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3a',
    subjectId: 'sub_cs302',
    facultyId: 'fac_01',
    topic: 'Balanced Search Trees & AVL Rotations',
    presentCount: 58,
    totalStudents: 64,
    status: 'Verified',
  },
  {
    id: 'att_02',
    date: TODAY_DATE,
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3b',
    subjectId: 'sub_cs304',
    facultyId: 'fac_01',
    topic: 'B+ Tree Indexing & Query Costing',
    presentCount: 53,
    totalStudents: 62,
    status: 'Submitted',
  },
  {
    id: 'att_03',
    date: TODAY_DATE,
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    sectionId: 'sec_2a',
    subjectId: 'sub_cs201',
    facultyId: 'fac_03',
    topic: 'Polymorphism & Interface Contracts',
    presentCount: 56,
    totalStudents: 63,
    status: 'Verified',
  },
  {
    id: 'att_04',
    date: TODAY_DATE,
    batchId: 'batch_2022_2026',
    academicYearId: 'yr_b22_4',
    sectionId: 'sec_4a',
    subjectId: 'sub_cs402',
    facultyId: 'fac_02',
    topic: 'Raft Consensus & Leader Election',
    presentCount: 54,
    totalStudents: 58,
    status: 'Verified',
  },
  {
    id: 'att_05',
    date: '2026-12-01',
    batchId: 'batch_2023_2027',
    academicYearId: 'yr_b23_3',
    sectionId: 'sec_3a',
    subjectId: 'sub_cs301',
    facultyId: 'fac_02',
    topic: 'Cache Coherence Protocols',
    presentCount: 60,
    totalStudents: 64,
    status: 'Verified',
  },
  {
    id: 'att_06',
    date: '2026-12-01',
    batchId: 'batch_2024_2028',
    academicYearId: 'yr_b24_2',
    sectionId: 'sec_2b',
    subjectId: 'sub_cs201',
    facultyId: 'fac_05',
    topic: 'Recurrence Relations & Generating Functions',
    presentCount: 47,
    totalStudents: 61,
    status: 'Flagged',
  },
  {
    id: 'att_07',
    date: '2026-11-30',
    batchId: 'batch_2025_2029',
    academicYearId: 'yr_b25_1',
    sectionId: 'sec_1a',
    subjectId: 'sub_cs101',
    facultyId: 'fac_06',
    topic: 'Pointer Arithmetic & Dynamic Arrays',
    presentCount: 61,
    totalStudents: 66,
    status: 'Verified',
  },
];

export const hodFacultyAttendance: FacultyAttendanceRecord[] = [
  {
    id: 'fa_01',
    date: TODAY_DATE,
    facultyId: 'fac_01',
    facultyCode: 'FAC-CSE-014',
    facultyName: 'Prof. Marcus Sterling',
    sessionsScheduled: 3,
    sessionsConducted: 3,
    checkInTime: '08:15 AM',
    status: 'Present',
    remarks: 'All scheduled lectures & lab checkoffs completed',
  },
  {
    id: 'fa_02',
    date: TODAY_DATE,
    facultyId: 'fac_02',
    facultyCode: 'FAC-CSE-008',
    facultyName: 'Dr. Priya Nair',
    sessionsScheduled: 2,
    sessionsConducted: 2,
    checkInTime: '08:40 AM',
    status: 'Present',
    remarks: 'Completed Year IV distributed systems seminar',
  },
  {
    id: 'fa_03',
    date: TODAY_DATE,
    facultyId: 'fac_03',
    facultyCode: 'FAC-CSE-021',
    facultyName: 'Prof. David Alverez',
    sessionsScheduled: 3,
    sessionsConducted: 2,
    checkInTime: '09:02 AM',
    status: 'Partial',
    remarks: 'Afternoon OS Lab rescheduled to Dec 03',
  },
  {
    id: 'fa_04',
    date: TODAY_DATE,
    facultyId: 'fac_04',
    facultyCode: 'FAC-CSE-019',
    facultyName: 'Dr. Hannah Brooks',
    sessionsScheduled: 2,
    sessionsConducted: 2,
    checkInTime: '08:50 AM',
    status: 'Present',
    remarks: 'Submitted CS306 sprint review marks',
  },
  {
    id: 'fa_05',
    date: TODAY_DATE,
    facultyId: 'fac_05',
    facultyCode: 'FAC-CSE-022',
    facultyName: 'Dr. Arvind Menon',
    sessionsScheduled: 2,
    sessionsConducted: 0,
    checkInTime: '—',
    status: 'On Leave',
    remarks: 'Approved academic conference duty leave',
  },
];

export const hodSessionLogs: AuthSessionLogEntry[] = [
  {
    id: 'sess_log_01',
    userId: 'usr_fac_01',
    userCode: 'FAC-CSE-014',
    userName: 'Prof. Marcus Sterling',
    role: 'FACULTY',
    eventType: 'Login',
    timestamp: '2026-12-02T08:15:12Z',
    clientLabel: 'Chrome 131 · Desktop Lab-A',
    ipAddress: '10.24.18.42',
  },
  {
    id: 'sess_log_02',
    userId: 'fac_02',
    userCode: 'FAC-CSE-008',
    userName: 'Dr. Priya Nair',
    role: 'FACULTY',
    eventType: 'Login',
    timestamp: '2026-12-02T08:42:05Z',
    clientLabel: 'Safari 18 · Faculty Office',
    ipAddress: '10.24.12.19',
  },
  {
    id: 'sess_log_03',
    userId: 'usr_stu_01',
    userCode: '24CSE1042',
    userName: 'Maya Chen',
    role: 'STUDENT',
    eventType: 'Login',
    timestamp: '2026-12-02T09:05:33Z',
    clientLabel: 'Firefox 132 · Campus Wi-Fi',
    ipAddress: '10.28.44.110',
  },
  {
    id: 'sess_log_04',
    userId: 'fac_03',
    userCode: 'FAC-CSE-021',
    userName: 'Prof. David Alverez',
    role: 'FACULTY',
    eventType: 'Logout',
    timestamp: '2026-12-01T18:12:40Z',
    clientLabel: 'Chrome 131 · Faculty Office',
    ipAddress: '10.24.14.88',
  },
  {
    id: 'sess_log_05',
    userId: 'fac_04',
    userCode: 'FAC-CSE-019',
    userName: 'Dr. Hannah Brooks',
    role: 'FACULTY',
    eventType: 'Session Expired',
    timestamp: '2026-12-01T17:30:00Z',
    clientLabel: 'Edge 131 · Workstation',
    ipAddress: '10.24.19.77',
  },
];

export const hodAuditLogs: AuditLogEntry[] = [
  {
    id: 'aud_01',
    timestamp: '2026-12-02T09:12:00Z',
    actorId: 'usr_hod_01',
    actorName: 'Dr. Eleanor Vance',
    actorRole: 'HOD',
    category: 'Academics',
    action: 'Verified Academic Term Roster',
    target: 'Batch 2023–2027 · Year III',
    details: 'Confirmed Section A & Section B active enrollment baseline for Semester V.',
  },
  {
    id: 'aud_02',
    timestamp: '2026-12-01T16:40:00Z',
    actorId: 'usr_hod_01',
    actorName: 'Dr. Eleanor Vance',
    actorRole: 'HOD',
    category: 'Subjects',
    action: 'Updated Faculty Subject Mapping',
    target: 'CS511 · Operating Systems Lab',
    details: 'Assigned Prof. Marcus Sterling and Prof. David Alverez across Sections A and B.',
  },
  {
    id: 'aud_03',
    timestamp: '2026-11-30T14:15:00Z',
    actorId: 'usr_hod_01',
    actorName: 'Dr. Eleanor Vance',
    actorRole: 'HOD',
    category: 'Students',
    action: 'Batch Excel Roster Import',
    target: 'Batch 2025–2029 · Section A',
    details: 'Imported and validated initial Year I cohort entries with permanent Register Numbers.',
  },
  {
    id: 'aud_04',
    timestamp: '2026-11-28T10:30:00Z',
    actorId: 'usr_hod_01',
    actorName: 'Dr. Eleanor Vance',
    actorRole: 'HOD',
    category: 'Faculty',
    action: 'Generated Onboarding Joining Code',
    target: 'FAC-CSE-022 · Dr. Arvind Menon',
    details: 'Issued fresh single-use onboarding joining code JOIN-CSE-94V2Q7.',
  },
];

export function recordAuditEntry(
  actor: Pick<UserProfile, 'id' | 'fullName' | 'role'>,
  category: AuditCategory,
  action: string,
  target: string,
  details: string,
): AuditLogEntry {
  const entry: AuditLogEntry = {
    id: `aud_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    category,
    action,
    target,
    details,
  };
  hodAuditLogs.unshift(entry);
  return entry;
}

export function recordAuthSessionEvent(
  user: Pick<UserProfile, 'id' | 'employeeOrRollCode' | 'fullName' | 'role'>,
  eventType: AuthSessionLogEntry['eventType'],
  clientLabel: string = 'Web Portal Session',
  ipAddress: string = '127.0.0.1',
): void {
  hodSessionLogs.unshift({
    id: `sess_${crypto.randomBytes(4).toString('hex')}`,
    userId: user.id,
    userCode: user.employeeOrRollCode,
    userName: user.fullName,
    role: user.role,
    eventType,
    timestamp: new Date().toISOString(),
    clientLabel,
    ipAddress,
  });

  // Also refresh faculty lastLoginAt if matching faculty code
  if (eventType === 'Login' && user.role === 'FACULTY') {
    const matchedFaculty = hodFaculty.find((f) => f.facultyId === user.employeeOrRollCode);
    if (matchedFaculty) {
      matchedFaculty.lastLoginAt = new Date().toISOString();
    }
  }
}

export function getHodDashboardSummary(termId?: string): HodDashboardSummaryPayload {
  const selectedTerm = ACADEMIC_TERMS.find((t) => t.id === termId) ?? ACTIVE_TERM;
  const isArchived = selectedTerm.status === 'Archived';

  const todaysRecords = hodAttendanceSessions.filter((r) => r.date === TODAY_DATE);
  const todaysPresent = todaysRecords.reduce((sum, r) => sum + r.presentCount, 0);
  const todaysTotal = todaysRecords.reduce((sum, r) => sum + r.totalStudents, 0);
  const todaysAttendancePct =
    todaysTotal > 0 ? Number(((todaysPresent / todaysTotal) * 100).toFixed(1)) : 86.9;

  const pendingApprovals = hodApprovals.filter((a) => a.status === 'Pending');
  const activeFacultyCount = hodFaculty.filter((f) => f.status === 'Active').length;
  const activeStudentsCount = hodStudents.filter((s) => s.status === 'Active').length;
  const counts = computeSectionStudentCounts(hodSections, hodStudents);

  return {
    department: SAMPLE_DEPARTMENT,
    activeTerm: selectedTerm,
    availableTerms: ACADEMIC_TERMS,
    metrics: {
      totalStudents: hodStudents.length,
      activeStudents: activeStudentsCount,
      totalFaculty: hodFaculty.length,
      activeFaculty: activeFacultyCount,
      totalSubjects: hodSubjects.filter((s) => s.status === 'Active').length,
      totalBatches: hodBatches.length,
      totalSections: hodSections.length,
      todaysAttendancePct,
      todaysPresentCount: todaysPresent,
      todaysScheduledCount: todaysTotal,
      pendingApprovalsCount: pendingApprovals.length,
    },
    kpis: [
      {
        id: 'kpi_students',
        label: 'Total Students',
        value: String(hodStudents.length),
        context: `${activeStudentsCount} Active · ${hodBatches.length} Batches`,
        statusTone: 'neutral',
      },
      {
        id: 'kpi_faculty',
        label: 'Total Faculty',
        value: String(hodFaculty.length),
        context: `${activeFacultyCount} Active · ${hodSubjects.length} Subjects`,
        statusTone: 'nominal',
      },
      {
        id: 'kpi_attendance',
        label: "Today's Attendance",
        value: `${todaysAttendancePct}%`,
        context: `${todaysPresent}/${todaysTotal} present across ${todaysRecords.length} classes`,
        statusTone: todaysAttendancePct >= 75 ? 'nominal' : 'warning',
      },
      {
        id: 'kpi_approvals',
        label: 'Pending Approvals',
        value: String(isArchived ? 0 : pendingApprovals.length),
        context: isArchived
          ? 'Archived term locked'
          : `${pendingApprovals.filter((a) => a.category === 'Subject Request').length} Subject Requests · ${pendingApprovals.length} Total`,
        statusTone: !isArchived && pendingApprovals.length > 0 ? 'warning' : 'nominal',
      },
    ],
    cohortAttendanceChart: isArchived
      ? [
          { cohort: 'Year I · A', attendancePct: 91, targetPct: 75, avgScore: 81 },
          { cohort: 'Year II · A', attendancePct: 89, targetPct: 75, avgScore: 83 },
          { cohort: 'Year II · B', attendancePct: 86, targetPct: 75, avgScore: 79 },
          { cohort: 'Year III · A', attendancePct: 88, targetPct: 75, avgScore: 84 },
        ]
      : [
          { cohort: 'Year I · A', attendancePct: 92, targetPct: 75, avgScore: 84 },
          { cohort: 'Year II · A', attendancePct: 89, targetPct: 75, avgScore: 82 },
          { cohort: 'Year II · B', attendancePct: 78, targetPct: 75, avgScore: 76 },
          { cohort: 'Year III · A', attendancePct: 91, targetPct: 75, avgScore: 86 },
          { cohort: 'Year III · B', attendancePct: 85, targetPct: 75, avgScore: 79 },
          { cohort: 'Year IV · A', attendancePct: 93, targetPct: 75, avgScore: 88 },
        ],
    sectionEnrollmentChart: hodSections.map((sec) => {
      const yr = hodAcademicYears.find((y) => y.id === sec.academicYearId);
      return {
        sectionLabel: `${yr?.label ?? 'Year'} · ${sec.name.replace('Section ', 'Sec ')}`,
        enrolled: counts[sec.id] ?? 0,
        capacity: sec.capacity,
      };
    }),
    facultyWorkload: hodFaculty.map((fac) => ({
      facultyCode: fac.facultyId,
      name: fac.fullName,
      designation: fac.designation,
      subjectsAssigned: fac.assignedSubjectIds.length,
      weeklyHours: fac.weeklyHoursTarget,
      avgClassAttendance: fac.status === 'Active' ? 88.2 : 0,
      status: fac.weeklyHoursTarget >= 20 ? 'High Load' : 'Nominal',
    })),
    pendingApprovals: isArchived ? [] : pendingApprovals.slice(0, 5),
    recentActivities: hodAuditLogs.slice(0, 8),
  };
}

export function getAcademicStructurePayload(): HodAcademicStructurePayload {
  return {
    departmentName: SAMPLE_DEPARTMENT.name,
    departmentCode: SAMPLE_DEPARTMENT.code,
    batches: hodBatches,
    academicYears: hodAcademicYears,
    sections: hodSections,
    sectionStudentCounts: computeSectionStudentCounts(hodSections, hodStudents),
    promotionHistory: hodAuditLogs
      .filter((a) => a.category === 'Academics')
      .slice(0, 12),
  };
}

export function nextFacultyCode(): string {
  return generateNextFacultyId(
    hodFaculty.map((f) => f.facultyId),
    SAMPLE_DEPARTMENT.code,
  );
}

export function nextJoiningCode(): string {
  return generateJoiningCode(SAMPLE_DEPARTMENT.code);
}

export function nextRegisterNumberForBatch(batchId?: string): string {
  const batch = hodBatches.find((b) => b.id === batchId) ?? hodBatches[2] ?? hodBatches[0];
  return generateNextRegisterNumber(
    hodStudents.map((s) => s.registerNumber),
    batch?.code ?? '24CSE',
  );
}

export function updateFacultyAssignments(
  faculty: FacultyRecord,
  subjectIds: string[],
  allocations: FacultySectionAllocation[],
): void {
  faculty.assignedSubjectIds = Array.from(new Set(subjectIds));
  faculty.assignedAllocations = allocations;

  // Keep inverse subject -> assignedFacultyIds synchronized
  for (const subject of hodSubjects) {
    const hasFaculty = subject.assignedFacultyIds.includes(faculty.id);
    const shouldHave = faculty.assignedSubjectIds.includes(subject.id);
    if (shouldHave && !hasFaculty) {
      subject.assignedFacultyIds.push(faculty.id);
    } else if (!shouldHave && hasFaculty) {
      subject.assignedFacultyIds = subject.assignedFacultyIds.filter((id) => id !== faculty.id);
    }
  }
}

export function importStudentRows(
  rows: StudentImportRowInput[],
  fallbackBatchId: string,
  fallbackYearId: string,
  fallbackSectionId: string,
  actor: Pick<UserProfile, 'id' | 'fullName' | 'role'>,
): StudentImportResult {
  const errors: StudentImportResult['errors'] = [];
  const importedStudents: StudentRecord[] = [];
  const existingRegSet = new Set(hodStudents.map((s) => s.registerNumber.toUpperCase()));
  const existingEmailSet = new Set(hodStudents.map((s) => s.email.toLowerCase()));

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const email = row.email?.trim().toLowerCase() ?? '';
    const fullName = row.fullName?.trim() ?? '';

    if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push({
        rowNumber,
        identifier: row.registerNumber || email || `Row ${rowNumber}`,
        reason: 'Missing valid Full Name or institutional email.',
      });
      return;
    }

    if (existingEmailSet.has(email)) {
      errors.push({
        rowNumber,
        identifier: email,
        reason: 'Email address already exists in student directory.',
      });
      return;
    }

    // Resolve batch/year/section by ID or label match, falling back to HOD selection
    const matchedBatch =
      hodBatches.find((b) => b.id === row.batchId) ??
      hodBatches.find(
        (b) =>
          row.batchName &&
          (b.name.toLowerCase() === row.batchName.toLowerCase() ||
            b.code.toLowerCase() === row.batchName.toLowerCase()),
      ) ??
      hodBatches.find((b) => b.id === fallbackBatchId);

    const targetBatchId = matchedBatch?.id ?? fallbackBatchId;
    const matchedYear =
      hodAcademicYears.find((y) => y.id === row.academicYearId) ??
      hodAcademicYears.find(
        (y) =>
          y.batchId === targetBatchId &&
          row.yearLabel &&
          y.label.toLowerCase() === row.yearLabel.toLowerCase(),
      ) ??
      hodAcademicYears.find((y) => y.id === fallbackYearId) ??
      hodAcademicYears.find((y) => y.batchId === targetBatchId);

    const targetYearId = matchedYear?.id ?? fallbackYearId;
    const matchedSection =
      hodSections.find((s) => s.id === row.sectionId) ??
      hodSections.find(
        (s) =>
          s.academicYearId === targetYearId &&
          row.sectionName &&
          s.name.toLowerCase() === row.sectionName.toLowerCase(),
      ) ??
      hodSections.find((s) => s.id === fallbackSectionId) ??
      hodSections.find((s) => s.academicYearId === targetYearId);

    if (!matchedBatch || !matchedYear || !matchedSection) {
      errors.push({
        rowNumber,
        identifier: row.registerNumber || email,
        reason: 'Target Batch / Year / Section could not be resolved.',
      });
      return;
    }

    let registerNumber = row.registerNumber?.trim().toUpperCase() ?? '';
    if (!registerNumber) {
      registerNumber = generateNextRegisterNumber(Array.from(existingRegSet), matchedBatch.code);
    }

    if (existingRegSet.has(registerNumber)) {
      errors.push({
        rowNumber,
        identifier: registerNumber,
        reason: `Register Number ${registerNumber} is already registered.`,
      });
      return;
    }

    existingRegSet.add(registerNumber);
    existingEmailSet.add(email);

    const student: StudentRecord = {
      id: `stu_${crypto.randomBytes(4).toString('hex')}`,
      registerNumber,
      fullName,
      email,
      phone: row.phone?.trim() || '+1-555-0299',
      guardianPhone: row.guardianPhone?.trim() || '+1-555-0399',
      batchId: matchedBatch.id,
      academicYearId: matchedYear.id,
      sectionId: matchedSection.id,
      status: 'Active',
      attendancePct: 100.0,
      cgpa: 0.0,
      creditsEarned: 0,
      admissionMode: 'Excel Import',
      enrolledOn: TODAY_DATE,
    };

    hodStudents.unshift(student);
    importedStudents.push(student);
  });

  if (importedStudents.length > 0) {
    recordAuditEntry(
      actor,
      'Students',
      'Excel Student Roster Import',
      `${importedStudents.length} Students Imported`,
      `Imported ${importedStudents.length} student accounts (${errors.length} skipped).`,
    );
  }

  return {
    importedCount: importedStudents.length,
    skippedCount: errors.length,
    importedStudents,
    errors,
  };
}

export function getHodReportsPayload(): HodReportsPayload {
  const counts = computeSectionStudentCounts(hodSections, hodStudents);

  return {
    generatedAt: new Date().toISOString(),
    studentReports: hodStudents.map((stu) => {
      const batch = hodBatches.find((b) => b.id === stu.batchId);
      const year = hodAcademicYears.find((y) => y.id === stu.academicYearId);
      const sec = hodSections.find((s) => s.id === stu.sectionId);
      return {
        registerNumber: stu.registerNumber,
        fullName: stu.fullName,
        batchName: batch?.name ?? '—',
        yearLabel: year?.label ?? '—',
        sectionName: sec?.name ?? '—',
        attendancePct: stu.attendancePct,
        cgpa: stu.cgpa,
        standing:
          stu.status === 'Inactive'
            ? 'Inactive'
            : stu.attendancePct < 75
              ? 'Watchlist'
              : 'Good Standing',
      };
    }),
    facultyReports: hodFaculty.map((fac) => {
      const attRecs = hodFacultyAttendance.filter((a) => a.facultyId === fac.id);
      const scheduled = attRecs.reduce((sum, a) => sum + a.sessionsScheduled, 0) || 10;
      const conducted = attRecs.reduce((sum, a) => sum + a.sessionsConducted, 0) || (fac.status === 'Active' ? 10 : 0);
      const completionPct = Math.round((conducted / scheduled) * 100);
      return {
        facultyId: fac.facultyId,
        fullName: fac.fullName,
        designation: fac.designation,
        subjectsCount: fac.assignedSubjectIds.length,
        sectionsCount: fac.assignedAllocations.length,
        weeklyHoursTarget: fac.weeklyHoursTarget,
        sessionsCompletionPct: completionPct,
        avgClassAttendancePct: fac.status === 'Active' ? 88.2 : 0,
        status: fac.status,
      };
    }),
    subjectPerformanceReports: hodSubjects.map((sub, idx) => {
      const enrolled = sub.assignedSectionIds.reduce((sum, sid) => sum + (counts[sid] ?? 0), 0);
      const baseMean = 76 + ((idx * 3) % 14);
      return {
        code: sub.code,
        title: sub.title,
        type: sub.type,
        credits: sub.credits,
        sectionsCount: sub.assignedSectionIds.length,
        enrolledStudents: enrolled || 2,
        avgAttendancePct: Number((84 + ((idx * 2.1) % 10)).toFixed(1)),
        meanInternalScorePct: baseMean,
        passRatePct: Math.min(99, baseMean + 12),
      };
    }),
    attendanceReports: hodSections.map((sec, idx) => {
      const batch = hodBatches.find((b) => b.id === sec.batchId);
      const year = hodAcademicYears.find((y) => y.id === sec.academicYearId);
      const secStudents = hodStudents.filter((s) => s.sectionId === sec.id);
      const avg =
        secStudents.length > 0
          ? Number(
              (
                secStudents.reduce((sum, s) => sum + s.attendancePct, 0) / secStudents.length
              ).toFixed(1),
            )
          : 85.0;
      const below75 = secStudents.filter((s) => s.attendancePct < 75).length;
      const sessionsLogged = hodAttendanceSessions.filter((a) => a.sectionId === sec.id).length || (idx % 2) + 1;

      return {
        sectionLabel: sec.name,
        batchName: batch?.name ?? '—',
        yearLabel: year?.label ?? '—',
        enrolledCount: secStudents.length,
        avgAttendancePct: avg,
        belowThresholdCount: below75,
        sessionsLogged,
      };
    }),
    examinationReports: [
      {
        examCode: 'EXAM-CS302-P2',
        title: 'Data Structures Coding Assessment #2',
        subjectCode: 'CS302',
        cohort: 'Year III · Sections A & B',
        appearedCount: 122,
        totalCount: 126,
        meanScorePct: 81.4,
        highestScorePct: 98.0,
        passRatePct: 93.4,
        status: 'Evaluation Complete',
      },
      {
        examCode: 'EXAM-CS304-M1',
        title: 'Database Systems Mid-Term Examination',
        subjectCode: 'CS304',
        cohort: 'Year III · Sections A & B',
        appearedCount: 124,
        totalCount: 126,
        meanScorePct: 78.6,
        highestScorePct: 95.5,
        passRatePct: 91.1,
        status: 'Published',
      },
      {
        examCode: 'EXAM-CS201-P1',
        title: 'OOP & Discrete Systems Lab Exam #1',
        subjectCode: 'CS201',
        cohort: 'Year II · Sections A & B',
        appearedCount: 118,
        totalCount: 124,
        meanScorePct: 83.2,
        highestScorePct: 99.0,
        passRatePct: 94.9,
        status: 'Published',
      },
      {
        examCode: 'EXAM-CS402-M1',
        title: 'Distributed Consensus Architecture Review',
        subjectCode: 'CS402',
        cohort: 'Year IV · Section A',
        appearedCount: 57,
        totalCount: 58,
        meanScorePct: 86.1,
        highestScorePct: 97.5,
        passRatePct: 96.5,
        status: 'Published',
      },
    ],
  };
}

export function getHodStatusOverview(): HodStatusOverviewPayload {
  const counts = computeSectionStudentCounts(hodSections, hodStudents);
  const activeFacultyCount = hodFaculty.filter((f) => f.status === 'Active').length;
  const activeStudentsCount = hodStudents.filter((s) => s.status === 'Active').length;
  const pendingApprovalsCount = hodApprovals.filter((a) => a.status === 'Pending').length;

  return {
    departmentName: SAMPLE_DEPARTMENT.name,
    departmentCode: SAMPLE_DEPARTMENT.code,
    operationalStats: {
      activeFacultyCount,
      inactiveFacultyCount: hodFaculty.length - activeFacultyCount,
      activeStudentsCount,
      inactiveStudentsCount: hodStudents.length - activeStudentsCount,
      activeSubjectsCount: hodSubjects.filter((s) => s.status === 'Active').length,
      pendingApprovalsCount,
      auditLogsCount: hodAuditLogs.length,
      sessionEventsCount: hodSessionLogs.length,
    },
    sectionReadiness: hodSections.map((sec) => {
      const batch = hodBatches.find((b) => b.id === sec.batchId);
      const year = hodAcademicYears.find((y) => y.id === sec.academicYearId);
      const secStudents = hodStudents.filter((s) => s.sectionId === sec.id);
      const avgAtt =
        secStudents.length > 0
          ? Number(
              (
                secStudents.reduce((s, stu) => s + stu.attendancePct, 0) / secStudents.length
              ).toFixed(1),
            )
          : 88.0;
      const mappedSubjects = hodSubjects.filter((sub) =>
        sub.assignedSectionIds.includes(sec.id),
      ).length;

      return {
        sectionId: sec.id,
        batchName: batch?.name ?? '—',
        yearLabel: year?.label ?? '—',
        sectionName: sec.name,
        studentCount: counts[sec.id] ?? 0,
        capacity: sec.capacity,
        attendanceCompliancePct: avgAtt,
        subjectAllocationStatus: mappedSubjects >= 1 ? 'Complete' : 'Partial',
        resultSignOffStatus:
          year?.yearNumber === 4 ? 'Verified' : year?.yearNumber === 3 ? 'Pending Review' : 'In Progress',
      };
    }),
    auditLogs: hodAuditLogs.slice(0, 40),
    recentSessions: hodSessionLogs.slice(0, 20),
  };
}

export function toggleStatus(status: AccountStatus): AccountStatus {
  return status === 'Active' ? 'Inactive' : 'Active';
}

export function getRoleLabelForLog(role: UserRole): string {
  return role;
}
