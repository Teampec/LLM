export type UserRole = 'HOD' | 'FACULTY' | 'STUDENT';

export type NavSection =
  | 'Overview'
  | 'Directory'
  | 'Academics'
  | 'Assessment'
  | 'Insights'
  | 'Community'
  | 'System';

export type ModuleKey =
  | 'dashboard'
  | 'faculty-management'
  | 'student-management'
  | 'academic-management'
  | 'subject-management'
  | 'questions'
  | 'exercises'
  | 'approvals'
  | 'programming-exam'
  | 'attendance'
  | 'status'
  | 'reports'
  | 'results'
  | 'assignments'
  | 'leaderboard'
  | 'profile'
  | 'notifications'
  | 'settings';

export interface College {
  id: string;
  code: string;
  name: string;
}

export interface Department {
  id: string;
  collegeId: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface AcademicTerm {
  id: string;
  academicYear: string;
  semesterName: string;
  semesterNumber: number;
  status: 'Active' | 'Archived';
}

export interface UserPreferences {
  emailDigest: boolean;
  examReminders: boolean;
  attendanceAlerts: boolean;
  compactTables: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  designation: string;
  role: UserRole;
  collegeId: string;
  collegeName: string;
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  employeeOrRollCode: string;
  avatarUrl: string;
  semesterLabel?: string;
  preferences: UserPreferences;
}

export interface NavItem {
  id: string;
  moduleKey: ModuleKey;
  label: string;
  path: string;
  section: NavSection;
  allowedRoles: UserRole[];
  hiddenInSidebar?: boolean;
  iconName:
    | 'LayoutDashboard'
    | 'Users'
    | 'GraduationCap'
    | 'CalendarRange'
    | 'BookOpen'
    | 'CheckSquare'
    | 'Code2'
    | 'FileQuestion'
    | 'ClipboardCheck'
    | 'Activity'
    | 'BarChart3'
    | 'Award'
    | 'FileText'
    | 'Trophy'
    | 'User'
    | 'Bell'
    | 'Settings';
  description: string;
}

export interface NotificationItem {
  id: string;
  recipientRoles: UserRole[];
  title: string;
  message: string;
  category: 'Academics' | 'Examinations' | 'Attendance' | 'Results' | 'System';
  severity: 'info' | 'warning' | 'success';
  createdAt: string;
  read: boolean;
  targetPath: string;
}

export interface RoleLoginRequest {
  role: UserRole;
  identifier: string;
  password: string;
  rememberMe?: boolean;
}

export interface ForgotPasswordRequest {
  role: UserRole;
  identifier: string;
  email: string;
}

export interface ForgotPasswordResponse {
  accepted: boolean;
  message: string;
  referenceId: string;
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: number;
  rememberMe: boolean;
  user: UserProfile;
  allowedNavigation: NavItem[];
  activeTerm: AcademicTerm;
  dataSourceNotice: string;
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  context: string;
  statusTone: 'nominal' | 'warning' | 'neutral';
}

export interface HodDashboardPayload {
  department: Department;
  activeTerm: AcademicTerm;
  availableTerms: AcademicTerm[];
  kpis: KpiMetric[];
  cohortAttendanceChart: Array<{
    cohort: string;
    attendancePct: number;
    targetPct: number;
    avgScore: number;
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
  pendingApprovals: Array<{
    id: string;
    title: string;
    submittedBy: string;
    category: string;
    dueLabel: string;
  }>;
}

export interface FacultyDashboardPayload {
  activeTerm: AcademicTerm;
  kpis: KpiMetric[];
  weeklyEngagementChart: Array<{
    week: string;
    attendancePct: number;
    submissionRatePct: number;
  }>;
  assignedSubjects: Array<{
    code: string;
    title: string;
    semester: string;
    enrolledCount: number;
    avgAttendancePct: number;
    nextSession: string;
  }>;
  evaluationQueue: Array<{
    id: string;
    itemTitle: string;
    courseCode: string;
    pendingCount: number;
    deadlineLabel: string;
  }>;
}

export interface StudentDashboardPayload {
  activeTerm: AcademicTerm;
  kpis: KpiMetric[];
  subjectPerformanceChart: Array<{
    subjectCode: string;
    attendancePct: number;
    internalScorePct: number;
  }>;
  enrolledCourses: Array<{
    code: string;
    title: string;
    facultyName: string;
    credits: number;
    attendancePct: number;
    attendanceStatus: 'Good Standing' | 'Watchlist';
  }>;
  upcomingSchedule: Array<{
    id: string;
    title: string;
    courseCode: string;
    type: 'Programming Exam' | 'Assignment' | 'Lab Review';
    dueLabel: string;
  }>;
}

export interface ModuleShellMetadata {
  moduleKey: ModuleKey;
  title: string;
  subtitle: string;
  portalLabel: string;
  plannedEndpoints: string[];
  plannedCapabilities: string[];
  schemaTables: string[];
  readinessStatus: 'Shell Ready · Phase 2 Target';
}
