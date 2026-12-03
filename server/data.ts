import crypto from 'node:crypto';
import type {
  AcademicTerm,
  College,
  Department,
  FacultyDashboardPayload,
  HodDashboardPayload,
  ModuleKey,
  ModuleShellMetadata,
  NotificationItem,
  StudentDashboardPayload,
  UserProfile,
  UserRole,
} from '../src/shared/types';

export interface StoredUserRecord {
  profile: UserProfile;
  passwordSalt: string;
  passwordHash: string;
}

function hashPassword(plainText: string, salt: string): string {
  return crypto.scryptSync(plainText, salt, 64).toString('hex');
}

function createSampleUser(
  profile: UserProfile,
  devSamplePassword: string,
): StoredUserRecord {
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  return {
    profile,
    passwordSalt,
    passwordHash: hashPassword(devSamplePassword, passwordSalt),
  };
}

export const SAMPLE_COLLEGE: College = {
  id: 'col_nit_01',
  code: 'NIT',
  name: 'Northbridge Institute of Technology',
};

export const SAMPLE_DEPARTMENT: Department = {
  id: 'dept_cse_01',
  collegeId: SAMPLE_COLLEGE.id,
  code: 'CSE',
  name: 'Computer Science & Engineering',
  isActive: true,
};

export const ACADEMIC_TERMS: AcademicTerm[] = [
  {
    id: 'term_2025_odd',
    academicYear: '2025–2026',
    semesterName: 'Semester V · Odd Term',
    semesterNumber: 5,
    status: 'Active',
  },
  {
    id: 'term_2024_even',
    academicYear: '2024–2025',
    semesterName: 'Semester IV · Even Term',
    semesterNumber: 4,
    status: 'Archived',
  },
  {
    id: 'term_2024_odd',
    academicYear: '2024–2025',
    semesterName: 'Semester III · Odd Term',
    semesterNumber: 3,
    status: 'Archived',
  },
];

export const ACTIVE_TERM = ACADEMIC_TERMS[0];

// Development sample credentials for evaluating the three CMS V1 portals.
// Passwords are salted and hashed with scrypt on server initialization.
export const DEV_SAMPLE_PASSWORDS: Record<UserRole, string> = {
  HOD: 'HodPortal@2026',
  FACULTY: 'FacultyPortal@2026',
  STUDENT: 'StudentPortal@2026',
};

export const SAMPLE_USERS: StoredUserRecord[] = [
  createSampleUser(
    {
      id: 'usr_hod_01',
      email: 'hod@cse.edu',
      fullName: 'Dr. Eleanor Vance',
      designation: 'Professor & Head of Department',
      role: 'HOD',
      collegeId: SAMPLE_COLLEGE.id,
      collegeName: SAMPLE_COLLEGE.name,
      departmentId: SAMPLE_DEPARTMENT.id,
      departmentCode: SAMPLE_DEPARTMENT.code,
      departmentName: SAMPLE_DEPARTMENT.name,
      employeeOrRollCode: 'HOD-CSE-001',
      avatarUrl: '/src/assets/images/avatar_hod_profile_1796231611860.jpg',
      preferences: {
        emailDigest: true,
        examReminders: true,
        attendanceAlerts: true,
        compactTables: false,
      },
    },
    DEV_SAMPLE_PASSWORDS.HOD,
  ),
  createSampleUser(
    {
      id: 'usr_fac_01',
      email: 'faculty@cse.edu',
      fullName: 'Prof. Marcus Sterling',
      designation: 'Associate Professor',
      role: 'FACULTY',
      collegeId: SAMPLE_COLLEGE.id,
      collegeName: SAMPLE_COLLEGE.name,
      departmentId: SAMPLE_DEPARTMENT.id,
      departmentCode: SAMPLE_DEPARTMENT.code,
      departmentName: SAMPLE_DEPARTMENT.name,
      employeeOrRollCode: 'FAC-CSE-014',
      avatarUrl: '/src/assets/images/avatar_faculty_profile_1796231611864.jpg',
      preferences: {
        emailDigest: true,
        examReminders: true,
        attendanceAlerts: false,
        compactTables: false,
      },
    },
    DEV_SAMPLE_PASSWORDS.FACULTY,
  ),
  createSampleUser(
    {
      id: 'usr_stu_01',
      email: 'student@cse.edu',
      fullName: 'Maya Chen',
      designation: 'B.Tech Computer Science · Batch 2027',
      role: 'STUDENT',
      collegeId: SAMPLE_COLLEGE.id,
      collegeName: SAMPLE_COLLEGE.name,
      departmentId: SAMPLE_DEPARTMENT.id,
      departmentCode: SAMPLE_DEPARTMENT.code,
      departmentName: SAMPLE_DEPARTMENT.name,
      employeeOrRollCode: '24CSE1042',
      avatarUrl: '/src/assets/images/avatar_student_profile_1796231611982.jpg',
      semesterLabel: 'Semester V · Section A',
      preferences: {
        emailDigest: false,
        examReminders: true,
        attendanceAlerts: true,
        compactTables: false,
      },
    },
    DEV_SAMPLE_PASSWORDS.STUDENT,
  ),
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif_01',
    recipientRoles: ['HOD', 'FACULTY'],
    title: 'Mid-Semester Attendance Audit Window Open',
    message: 'Submit Section A and Section B attendance lock reports for Semester V before Friday 5:00 PM.',
    category: 'Attendance',
    severity: 'warning',
    createdAt: '2026-12-02T08:30:00Z',
    read: false,
    targetPath: '/hod/attendance',
  },
  {
    id: 'notif_02',
    recipientRoles: ['HOD'],
    title: 'Semester IV Historical Archive Verified',
    message: 'Academic Year 2024–2025 transcripts for 238 graduating CSE cohorts are locked in read-only archive.',
    category: 'Academics',
    severity: 'success',
    createdAt: '2026-12-01T16:15:00Z',
    read: false,
    targetPath: '/hod/academic-management',
  },
  {
    id: 'notif_03',
    recipientRoles: ['FACULTY'],
    title: 'CS302 Lab Exam Test Suite Scheduled',
    message: 'Data Structures & Algorithms Lab Assessment is scheduled for Dec 04 in Lab Block C.',
    category: 'Examinations',
    severity: 'info',
    createdAt: '2026-12-02T07:45:00Z',
    read: false,
    targetPath: '/faculty/programming-exams',
  },
  {
    id: 'notif_04',
    recipientRoles: ['FACULTY', 'STUDENT'],
    title: 'DBMS Normalization Assignment Deadline',
    message: 'CS304 Assignment 03 submissions close on Dec 06 at 11:59 PM.',
    category: 'Academics',
    severity: 'warning',
    createdAt: '2026-12-01T14:20:00Z',
    read: false,
    targetPath: '/student/assignments',
  },
  {
    id: 'notif_05',
    recipientRoles: ['STUDENT'],
    title: 'Programming Assessment Environment Ready',
    message: 'CS302 Timed Coding Assessment #2 sandbox is scheduled for Dec 04 · 10:00 AM.',
    category: 'Examinations',
    severity: 'info',
    createdAt: '2026-12-02T06:50:00Z',
    read: false,
    targetPath: '/student/programming-exams',
  },
  {
    id: 'notif_06',
    recipientRoles: ['HOD', 'FACULTY', 'STUDENT'],
    title: 'Department Coding Leaderboard Updated',
    message: 'November algorithm contest standings for CSE Semester III–VII have been published.',
    category: 'Results',
    severity: 'success',
    createdAt: '2026-11-30T18:00:00Z',
    read: true,
    targetPath: '/leaderboard',
  },
];

// Per-user read state map so marking notifications read in one session does not mutate other roles.
export const userNotificationReadOverrides = new Map<string, Set<string>>();

export function getNotificationsForUser(userId: string, role: UserRole): NotificationItem[] {
  const overrides = userNotificationReadOverrides.get(userId);
  return INITIAL_NOTIFICATIONS.filter((n) => n.recipientRoles.includes(role)).map((item) => ({
    ...item,
    read: overrides?.has(item.id) ? true : item.read,
  }));
}

export function getHodDashboardData(termId?: string): HodDashboardPayload {
  const selectedTerm = ACADEMIC_TERMS.find((t) => t.id === termId) ?? ACTIVE_TERM;
  const isArchived = selectedTerm.status === 'Archived';

  return {
    department: SAMPLE_DEPARTMENT,
    activeTerm: selectedTerm,
    availableTerms: ACADEMIC_TERMS,
    kpis: [
      {
        id: 'kpi_students',
        label: 'Enrolled CSE Students',
        value: isArchived ? '468' : '486',
        context: `${selectedTerm.academicYear} · 4 Active Batches`,
        statusTone: 'neutral',
      },
      {
        id: 'kpi_faculty',
        label: 'Department Faculty',
        value: '24',
        context: '18 Full-Time · 6 Lab Instructors',
        statusTone: 'nominal',
      },
      {
        id: 'kpi_attendance',
        label: 'Department Avg Attendance',
        value: isArchived ? '88.4%' : '86.9%',
        context: 'Threshold 75.0% · Above target',
        statusTone: 'nominal',
      },
      {
        id: 'kpi_approvals',
        label: 'Pending Governance Actions',
        value: isArchived ? '0' : '5',
        context: isArchived ? 'Term archived & locked' : '3 Result Sign-offs · 2 Course Maps',
        statusTone: isArchived ? 'nominal' : 'warning',
      },
    ],
    cohortAttendanceChart: isArchived
      ? [
          { cohort: 'Sem II · A', attendancePct: 91, targetPct: 75, avgScore: 81 },
          { cohort: 'Sem II · B', attendancePct: 87, targetPct: 75, avgScore: 78 },
          { cohort: 'Sem IV · A', attendancePct: 89, targetPct: 75, avgScore: 83 },
          { cohort: 'Sem IV · B', attendancePct: 86, targetPct: 75, avgScore: 79 },
          { cohort: 'Sem VI · A', attendancePct: 88, targetPct: 75, avgScore: 84 },
        ]
      : [
          { cohort: 'Sem III · A', attendancePct: 89, targetPct: 75, avgScore: 80 },
          { cohort: 'Sem III · B', attendancePct: 85, targetPct: 75, avgScore: 76 },
          { cohort: 'Sem V · A', attendancePct: 88, targetPct: 75, avgScore: 82 },
          { cohort: 'Sem V · B', attendancePct: 83, targetPct: 75, avgScore: 77 },
          { cohort: 'Sem VII · A', attendancePct: 90, targetPct: 75, avgScore: 86 },
        ],
    facultyWorkload: [
      {
        facultyCode: 'FAC-CSE-014',
        name: 'Prof. Marcus Sterling',
        designation: 'Associate Professor',
        subjectsAssigned: 3,
        weeklyHours: 16,
        avgClassAttendance: 88.2,
        status: 'Nominal',
      },
      {
        facultyCode: 'FAC-CSE-008',
        name: 'Dr. Priya Nair',
        designation: 'Professor',
        subjectsAssigned: 2,
        weeklyHours: 12,
        avgClassAttendance: 91.0,
        status: 'Nominal',
      },
      {
        facultyCode: 'FAC-CSE-021',
        name: 'Prof. David Alverez',
        designation: 'Assistant Professor',
        subjectsAssigned: 4,
        weeklyHours: 21,
        avgClassAttendance: 82.4,
        status: 'High Load',
      },
      {
        facultyCode: 'FAC-CSE-019',
        name: 'Dr. Hannah Brooks',
        designation: 'Assistant Professor',
        subjectsAssigned: 3,
        weeklyHours: 15,
        avgClassAttendance: 86.7,
        status: 'Nominal',
      },
    ],
    pendingApprovals: isArchived
      ? []
      : [
          {
            id: 'apr_01',
            title: 'CS302 Internal Assessment Sheet · Sem V-A',
            submittedBy: 'Prof. Marcus Sterling',
            category: 'Results Governance',
            dueLabel: 'Due Dec 04',
          },
          {
            id: 'apr_02',
            title: 'CS504 Cloud Systems Elective Syllabus Revision',
            submittedBy: 'Dr. Priya Nair',
            category: 'Subject Management',
            dueLabel: 'Due Dec 05',
          },
          {
            id: 'apr_03',
            title: 'Section V-B Attendance Condonation Review (4 Students)',
            submittedBy: 'Prof. David Alverez',
            category: 'Attendance Oversight',
            dueLabel: 'Due Dec 06',
          },
        ],
  };
}

export function getFacultyDashboardData(): FacultyDashboardPayload {
  return {
    activeTerm: ACTIVE_TERM,
    kpis: [
      {
        id: 'fac_kpi_subjects',
        label: 'Assigned Subjects',
        value: '3',
        context: '184 Total Enrolled Students',
        statusTone: 'neutral',
      },
      {
        id: 'fac_kpi_attendance',
        label: 'Mean Section Attendance',
        value: '88.2%',
        context: 'Across CS302, CS304, CS511',
        statusTone: 'nominal',
      },
      {
        id: 'fac_kpi_pending',
        label: 'Pending Evaluations',
        value: '28',
        context: '19 Coding Exams · 9 Lab Reports',
        statusTone: 'warning',
      },
      {
        id: 'fac_kpi_lectures',
        label: 'Weekly Contact Hours',
        value: '16 hrs',
        context: 'Next: CS302 Lecture · 11:00 AM',
        statusTone: 'neutral',
      },
    ],
    weeklyEngagementChart: [
      { week: 'Week 06', attendancePct: 86, submissionRatePct: 91 },
      { week: 'Week 07', attendancePct: 89, submissionRatePct: 94 },
      { week: 'Week 08', attendancePct: 85, submissionRatePct: 88 },
      { week: 'Week 09', attendancePct: 90, submissionRatePct: 95 },
      { week: 'Week 10', attendancePct: 88, submissionRatePct: 92 },
    ],
    assignedSubjects: [
      {
        code: 'CS302',
        title: 'Data Structures & Algorithms',
        semester: 'Sem V · Section A',
        enrolledCount: 64,
        avgAttendancePct: 90.4,
        nextSession: 'Today · 11:00 AM · LH-204',
      },
      {
        code: 'CS304',
        title: 'Database Management Systems',
        semester: 'Sem V · Section B',
        enrolledCount: 62,
        avgAttendancePct: 85.8,
        nextSession: 'Today · 02:15 PM · LH-208',
      },
      {
        code: 'CS511',
        title: 'Operating Systems Lab',
        semester: 'Sem V · Batch A1',
        enrolledCount: 58,
        avgAttendancePct: 88.5,
        nextSession: 'Tomorrow · 09:30 AM · Lab-02',
      },
    ],
    evaluationQueue: [
      {
        id: 'eval_01',
        itemTitle: 'Graph Traversal Timed Coding Quiz',
        courseCode: 'CS302',
        pendingCount: 19,
        deadlineLabel: 'Grade by Dec 05',
      },
      {
        id: 'eval_02',
        itemTitle: 'SQL Indexing & Query Plan Assignment',
        courseCode: 'CS304',
        pendingCount: 9,
        deadlineLabel: 'Grade by Dec 07',
      },
    ],
  };
}

export function getStudentDashboardData(): StudentDashboardPayload {
  return {
    activeTerm: ACTIVE_TERM,
    kpis: [
      {
        id: 'stu_kpi_cgpa',
        label: 'Cumulative GPA',
        value: '8.94',
        context: 'Semester IV Locked · Top 12% Cohort',
        statusTone: 'nominal',
      },
      {
        id: 'stu_kpi_attendance',
        label: 'Overall Attendance',
        value: '91.2%',
        context: 'Minimum Required 75.0%',
        statusTone: 'nominal',
      },
      {
        id: 'stu_kpi_exams',
        label: 'Upcoming Coding Exams',
        value: '2',
        context: 'Next: CS302 Lab · Dec 04, 10:00 AM',
        statusTone: 'warning',
      },
      {
        id: 'stu_kpi_credits',
        label: 'Registered Credits',
        value: '22.0',
        context: '5 Core Courses · 2 Labs',
        statusTone: 'neutral',
      },
    ],
    subjectPerformanceChart: [
      { subjectCode: 'CS301', attendancePct: 94, internalScorePct: 88 },
      { subjectCode: 'CS302', attendancePct: 92, internalScorePct: 91 },
      { subjectCode: 'CS304', attendancePct: 86, internalScorePct: 84 },
      { subjectCode: 'CS306', attendancePct: 95, internalScorePct: 89 },
      { subjectCode: 'CS308', attendancePct: 89, internalScorePct: 86 },
    ],
    enrolledCourses: [
      {
        code: 'CS302',
        title: 'Data Structures & Algorithms',
        facultyName: 'Prof. Marcus Sterling',
        credits: 4,
        attendancePct: 92.0,
        attendanceStatus: 'Good Standing',
      },
      {
        code: 'CS304',
        title: 'Database Management Systems',
        facultyName: 'Prof. Marcus Sterling',
        credits: 4,
        attendancePct: 86.0,
        attendanceStatus: 'Good Standing',
      },
      {
        code: 'CS301',
        title: 'Computer Organization & Architecture',
        facultyName: 'Dr. Priya Nair',
        credits: 4,
        attendancePct: 94.0,
        attendanceStatus: 'Good Standing',
      },
      {
        code: 'CS306',
        title: 'Software Engineering Principles',
        facultyName: 'Dr. Hannah Brooks',
        credits: 3,
        attendancePct: 76.5,
        attendanceStatus: 'Watchlist',
      },
    ],
    upcomingSchedule: [
      {
        id: 'sched_01',
        title: 'Timed Coding Assessment #2 (Trees & Heaps)',
        courseCode: 'CS302',
        type: 'Programming Exam',
        dueLabel: 'Dec 04 · 10:00 AM',
      },
      {
        id: 'sched_02',
        title: 'BCNF & Transaction Isolation Lab Report',
        courseCode: 'CS304',
        type: 'Assignment',
        dueLabel: 'Dec 06 · 11:59 PM',
      },
      {
        id: 'sched_03',
        title: 'Process Scheduling Simulator Checkoff',
        courseCode: 'CS511',
        type: 'Lab Review',
        dueLabel: 'Dec 09 · 02:00 PM',
      },
    ],
  };
}

export function getModuleShellMetadata(
  moduleKey: ModuleKey,
  role: UserRole,
): ModuleShellMetadata {
  const catalog: Partial<
    Record<ModuleKey, Omit<ModuleShellMetadata, 'moduleKey' | 'portalLabel' | 'readinessStatus'>>
  > = {
    dashboard: {
      title: 'Portal Overview',
      subtitle: 'Role-specific operational summary and metrics.',
      plannedEndpoints: ['GET /api/dashboard/hod', 'GET /api/dashboard/faculty', 'GET /api/dashboard/student'],
      plannedCapabilities: ['KPI Metrics', 'Cohort Analytics', 'Pending Actions'],
      schemaTables: ['departments', 'semesters', 'enrollments'],
    },
    'student-management': {
      title: 'Student Directory',
      subtitle: 'Manage and inspect students within assigned department sections.',
      plannedEndpoints: ['GET /api/faculty/students', 'POST /api/faculty/students'],
      plannedCapabilities: ['Assigned Section Filtering', 'Student Academic Record Inspection'],
      schemaTables: ['students', 'sections', 'enrollments'],
    },
    questions: {
      title: 'Question Bank',
      subtitle: 'Author programming problems, sample cases, and hidden test cases.',
      plannedEndpoints: ['GET /api/faculty/questions', 'POST /api/faculty/questions'],
      plannedCapabilities: ['Topic & Difficulty Tagging', 'Sample & Hidden Test Suites'],
      schemaTables: ['programming_questions', 'question_test_cases'],
    },
    exercises: {
      title: 'Programming Exercises',
      subtitle: 'Create and publish timed programming examinations.',
      plannedEndpoints: ['GET /api/faculty/exercises', 'POST /api/faculty/exercises'],
      plannedCapabilities: ['Unique Exercise Codes', 'Section & Student Targeting'],
      schemaTables: ['programming_exercises', 'exercise_questions'],
    },
    'academic-management': {
      title: 'Academic Management',
      subtitle: 'Configure academic years, active semesters, student sections, and historical record archives.',
      plannedEndpoints: [
        'GET /api/hod/academic-years',
        'POST /api/hod/academic-years',
        'POST /api/hod/semesters/{id}/archive',
      ],
      plannedCapabilities: [
        'Academic year lifecycle & term rollover',
        'Batch & section capacity management',
        'Immutable historical semester archive retention',
      ],
      schemaTables: ['colleges', 'departments', 'academic_years', 'semesters'],
    },
    'subject-management': {
      title: role === 'HOD' ? 'Subject Management' : 'My Assigned Subjects',
      subtitle:
        role === 'HOD'
          ? 'Define CSE curriculum courses, credit structures, and assign faculty instructors.'
          : 'Inspect assigned courses, credit hours, syllabus units, and enrolled student rosters.',
      plannedEndpoints: [
        'GET /api/subjects?semesterId=...',
        'POST /api/hod/subjects',
        'PUT /api/hod/subjects/{id}/assign-faculty',
      ],
      plannedCapabilities: [
        'Semester-wise course catalog & credit mapping',
        'Faculty workload balancing & section assignment',
        'Multi-department course code namespace isolation',
      ],
      schemaTables: ['subjects', 'faculty_subject_assignments', 'semesters'],
    },
    'programming-exam': {
      title: 'Programming Examination',
      subtitle:
        role === 'FACULTY'
          ? 'Author timed coding exams, configure deterministic test cases, and review submissions.'
          : 'Complete timed programming examinations using the integrated Monaco code editor.',
      plannedEndpoints: [
        'GET /api/exams/programming',
        'POST /api/faculty/exams/programming',
        'POST /api/student/exams/{id}/submit',
      ],
      plannedCapabilities: [
        'Monaco Editor workspace with syntax & language templates (Java, Python, C++)',
        'Deterministic test-case runner & execution history (V1, no AI agents)',
        'Strict submission window enforcement & attempt audit logs',
      ],
      schemaTables: ['programming_exams', 'exam_test_cases', 'exam_submissions'],
    },
    attendance: {
      title: 'Attendance Management',
      subtitle:
        role === 'HOD'
          ? 'Department-wide attendance compliance monitoring and condonation review.'
          : role === 'FACULTY'
            ? 'Daily lecture and lab attendance marking with instant shortage alerts.'
            : 'Track subject-by-subject attendance percentages and eligibility thresholds.',
      plannedEndpoints: [
        'GET /api/attendance/summary',
        'POST /api/faculty/attendance/sessions',
        'GET /api/student/attendance/history',
      ],
      plannedCapabilities: [
        'Session-wise attendance register by course & section',
        'Automated 75% threshold warning calculation',
        'Historical term attendance preservation',
      ],
      schemaTables: ['attendance_sessions', 'attendance_records', 'enrollments'],
    },
    results: {
      title: 'Results Management',
      subtitle:
        role === 'HOD'
          ? 'Review grade distributions and approve semester result publication.'
          : role === 'FACULTY'
            ? 'Enter internal marks, lab evaluations, and submit finalized grade sheets.'
            : 'View semester SGPA/CGPA transcripts and subject-wise grade breakdowns.',
      plannedEndpoints: [
        'GET /api/results/transcripts',
        'POST /api/faculty/results/marks',
        'POST /api/hod/results/{semesterId}/publish',
      ],
      plannedCapabilities: [
        'Weighted internal + exam grade computation',
        'HOD verification workflow before student publication',
        'Read-only historical transcript archival across semesters',
      ],
      schemaTables: ['assessments', 'student_marks', 'semester_results'],
    },
    assignments: {
      title: 'Assignment Management',
      subtitle:
        role === 'FACULTY'
          ? 'Create structured coursework briefs, manage deadlines, and grade student submissions.'
          : 'Review pending coursework, submit deliverables, and inspect faculty rubric remarks.',
      plannedEndpoints: [
        'GET /api/assignments',
        'POST /api/faculty/assignments',
        'POST /api/student/assignments/{id}/submit',
      ],
      plannedCapabilities: [
        'Course-scoped assignment publishing & deadline tracking',
        'Submission status audit (Pending, Submitted, Late, Graded)',
        'Structured rubric scoring & feedback notes',
      ],
      schemaTables: ['assignments', 'assignment_submissions'],
    },
    leaderboard: {
      title: 'Department Leaderboard',
      subtitle: 'Recognize top coding examination performers and consistent academic achievers in CSE.',
      plannedEndpoints: ['GET /api/leaderboard?semesterId=...&scope=coding'],
      plannedCapabilities: [
        'Verified programming exam score rankings',
        'Batch & semester filter controls',
        'Privacy-aware display for cohort standings',
      ],
      schemaTables: ['leaderboard_snapshots', 'exam_submissions'],
    },
    notifications: {
      title: 'Notifications',
      subtitle: 'Central inbox for department announcements, exam schedules, and attendance alerts.',
      plannedEndpoints: [
        'GET /api/notifications',
        'PATCH /api/notifications/{id}/read',
        'POST /api/notifications/read-all',
      ],
      plannedCapabilities: ['Role-scoped alerts', 'Unread state tracking', 'Direct module routing'],
      schemaTables: ['notifications'],
    },
    settings: {
      title: 'Settings',
      subtitle: 'Manage account profile preferences, alert channels, and institutional context.',
      plannedEndpoints: ['GET /api/auth/me', 'PATCH /api/settings/profile'],
      plannedCapabilities: ['Notification preferences', 'Table density preferences', 'Institutional scope view'],
      schemaTables: ['users', 'user_preferences'],
    },
  };

  const portalMap: Record<UserRole, string> = {
    HOD: 'HOD Portal',
    FACULTY: 'Faculty Portal',
    STUDENT: 'Student Portal',
  };

  return {
    moduleKey,
    portalLabel: portalMap[role],
    readinessStatus: 'Shell Ready · Phase 2 Target',
    ...(catalog[moduleKey] ?? catalog.dashboard!),
  };
}
