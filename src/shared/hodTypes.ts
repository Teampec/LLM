import type { AcademicTerm, Department, KpiMetric, UserRole } from './types';

export type AccountStatus = 'Active' | 'Inactive';

export interface AcademicBatch {
  id: string;
  departmentId: string;
  name: string; // e.g., "Batch 2023–2027"
  code: string; // e.g., "23CSE"
  startYear: number;
  endYear: number;
  status: 'Active' | 'Graduated' | 'Archived';
  createdAt: string;
}

export interface AcademicYearLevel {
  id: string;
  batchId: string;
  yearNumber: number; // 1..4
  label: string; // e.g., "Year III"
  semesterLabel: string; // e.g., "Semester V"
  academicTermLabel: string; // e.g., "2025–2026"
  status: 'Active' | 'Completed' | 'Upcoming';
}

export interface AcademicSection {
  id: string;
  batchId: string;
  academicYearId: string;
  name: string; // e.g., "Section A"
  capacity: number;
  advisorFacultyId?: string;
  roomNumber: string;
}

export interface FacultySectionAllocation {
  academicYearId: string;
  sectionId: string;
}

export interface FacultyRecord {
  id: string;
  facultyId: string; // Permanent immutable ID, e.g., "FAC-CSE-014"
  joiningCode: string; // Unique onboarding code, e.g., "JOIN-CSE-49K2"
  joiningCodeGeneratedAt: string;
  fullName: string;
  email: string;
  phone: string;
  designation:
    | 'Professor'
    | 'Associate Professor'
    | 'Assistant Professor'
    | 'Lab Instructor';
  specialization: string;
  weeklyHoursTarget: number;
  status: AccountStatus;
  assignedSubjectIds: string[];
  assignedAllocations: FacultySectionAllocation[];
  joinedOn: string;
  lastLoginAt: string | null;
}

export interface StudentRecord {
  id: string;
  registerNumber: string; // Permanent immutable ID, e.g., "24CSE1042"
  fullName: string;
  email: string;
  phone: string;
  guardianPhone: string;
  batchId: string;
  academicYearId: string;
  sectionId: string;
  status: AccountStatus;
  attendancePct: number;
  cgpa: number;
  creditsEarned: number;
  admissionMode: 'Direct Entry' | 'Excel Import' | 'Lateral Entry';
  enrolledOn: string;
}

export interface SubjectRecord {
  id: string;
  code: string;
  title: string;
  credits: number;
  type: 'Core' | 'Elective' | 'Lab';
  academicYearId: string;
  semesterNumber: number;
  assignedSectionIds: string[];
  assignedFacultyIds: string[];
  status: 'Active' | 'Archived';
  createdByRole: 'HOD' | 'FACULTY_APPROVED';
  createdAt: string;
}

export type ApprovalCategory =
  | 'Subject Request'
  | 'Attendance Condonation'
  | 'Section Transfer'
  | 'Result Publication';

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface SubjectRequestPayload {
  proposedCode: string;
  proposedTitle: string;
  credits: number;
  type: 'Core' | 'Elective' | 'Lab';
  academicYearId: string;
  semesterNumber: number;
  syllabusSummary: string;
}

export interface ApprovalRequestRecord {
  id: string;
  category: ApprovalCategory;
  title: string;
  description: string;
  submittedById: string;
  submittedByName: string;
  submittedByCode: string;
  submittedAt: string;
  dueLabel: string;
  status: ApprovalStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  subjectPayload?: SubjectRequestPayload;
  createdSubjectId?: string;
}

export interface StudentAttendanceSessionRecord {
  id: string;
  date: string; // YYYY-MM-DD
  batchId: string;
  academicYearId: string;
  sectionId: string;
  subjectId: string;
  facultyId: string;
  topic: string;
  presentCount: number;
  totalStudents: number;
  status: 'Verified' | 'Submitted' | 'Flagged';
}

export interface FacultyAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  facultyId: string;
  facultyCode: string;
  facultyName: string;
  sessionsScheduled: number;
  sessionsConducted: number;
  checkInTime: string;
  status: 'Present' | 'Partial' | 'On Leave';
  remarks: string;
}

export interface AuthSessionLogEntry {
  id: string;
  userId: string;
  userCode: string;
  userName: string;
  role: UserRole;
  eventType: 'Login' | 'Logout' | 'Session Expired';
  timestamp: string;
  clientLabel: string;
  ipAddress: string;
}

export type AuditCategory =
  | 'Faculty'
  | 'Students'
  | 'Academics'
  | 'Subjects'
  | 'Approvals'
  | 'Attendance'
  | 'Auth'
  | 'Results';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  category: AuditCategory;
  action: string;
  target: string;
  details: string;
}

export interface HodOverviewMetrics {
  totalStudents: number;
  activeStudents: number;
  totalFaculty: number;
  activeFaculty: number;
  totalSubjects: number;
  totalBatches: number;
  totalSections: number;
  todaysAttendancePct: number;
  todaysPresentCount: number;
  todaysScheduledCount: number;
  pendingApprovalsCount: number;
}

export interface HodDashboardSummaryPayload {
  department: Department;
  activeTerm: AcademicTerm;
  availableTerms: AcademicTerm[];
  metrics: HodOverviewMetrics;
  kpis: KpiMetric[];
  cohortAttendanceChart: Array<{
    cohort: string;
    attendancePct: number;
    targetPct: number;
    avgScore: number;
  }>;
  sectionEnrollmentChart: Array<{
    sectionLabel: string;
    enrolled: number;
    capacity: number;
  }>;
  facultyWorkload: Array<{
    facultyCode: string;
    name: string;
    designation: string;
    subjectsAssigned: number;
    weeklyHours: number;
    avgClassAttendance: number;
    status: 'Nominal' | 'High Load';
  }>;
  pendingApprovals: ApprovalRequestRecord[];
  recentActivities: AuditLogEntry[];
}

export interface HodAcademicStructurePayload {
  departmentName: string;
  departmentCode: string;
  batches: AcademicBatch[];
  academicYears: AcademicYearLevel[];
  sections: AcademicSection[];
  sectionStudentCounts: Record<string, number>;
  promotionHistory: AuditLogEntry[];
}

export interface HodReportsPayload {
  generatedAt: string;
  studentReports: Array<{
    registerNumber: string;
    fullName: string;
    batchName: string;
    yearLabel: string;
    sectionName: string;
    attendancePct: number;
    cgpa: number;
    standing: 'Good Standing' | 'Watchlist' | 'Inactive';
  }>;
  facultyReports: Array<{
    facultyId: string;
    fullName: string;
    designation: string;
    subjectsCount: number;
    sectionsCount: number;
    weeklyHoursTarget: number;
    sessionsCompletionPct: number;
    avgClassAttendancePct: number;
    status: AccountStatus;
  }>;
  subjectPerformanceReports: Array<{
    code: string;
    title: string;
    type: 'Core' | 'Elective' | 'Lab';
    credits: number;
    sectionsCount: number;
    enrolledStudents: number;
    avgAttendancePct: number;
    meanInternalScorePct: number;
    passRatePct: number;
  }>;
  attendanceReports: Array<{
    sectionLabel: string;
    batchName: string;
    yearLabel: string;
    enrolledCount: number;
    avgAttendancePct: number;
    belowThresholdCount: number;
    sessionsLogged: number;
  }>;
  examinationReports: Array<{
    examCode: string;
    title: string;
    subjectCode: string;
    cohort: string;
    appearedCount: number;
    totalCount: number;
    meanScorePct: number;
    highestScorePct: number;
    passRatePct: number;
    status: 'Published' | 'Evaluation Complete' | 'Scheduled';
  }>;
}

export interface HodStatusOverviewPayload {
  departmentName: string;
  departmentCode: string;
  operationalStats: {
    activeFacultyCount: number;
    inactiveFacultyCount: number;
    activeStudentsCount: number;
    inactiveStudentsCount: number;
    activeSubjectsCount: number;
    pendingApprovalsCount: number;
    auditLogsCount: number;
    sessionEventsCount: number;
  };
  sectionReadiness: Array<{
    sectionId: string;
    batchName: string;
    yearLabel: string;
    sectionName: string;
    studentCount: number;
    capacity: number;
    attendanceCompliancePct: number;
    subjectAllocationStatus: 'Complete' | 'Partial';
    resultSignOffStatus: 'Pending Review' | 'Verified' | 'In Progress';
  }>;
  auditLogs: AuditLogEntry[];
  recentSessions: AuthSessionLogEntry[];
}

export interface StudentImportRowInput {
  fullName: string;
  registerNumber?: string;
  email: string;
  phone?: string;
  guardianPhone?: string;
  batchId?: string;
  batchName?: string;
  academicYearId?: string;
  yearLabel?: string;
  sectionId?: string;
  sectionName?: string;
}

export interface StudentImportResult {
  importedCount: number;
  skippedCount: number;
  importedStudents: StudentRecord[];
  errors: Array<{ rowNumber: number; identifier: string; reason: string }>;
}
