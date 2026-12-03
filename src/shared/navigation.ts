import type { ModuleKey, NavItem, NotificationItem, UserRole } from './types';

export const ROLE_LABELS: Record<UserRole, string> = {
  HOD: 'Head of Department',
  FACULTY: 'Faculty',
  STUDENT: 'Student',
};

export const ROLE_PORTAL_LABELS: Record<UserRole, string> = {
  HOD: 'HOD Portal',
  FACULTY: 'Faculty Portal',
  STUDENT: 'Student Portal',
};

export const ROLE_DEFAULT_ROUTE: Record<UserRole, string> = {
  HOD: '/hod/dashboard',
  FACULTY: '/faculty/dashboard',
  STUDENT: '/student/dashboard',
};

export const NAV_REGISTRY: NavItem[] = [
  // 1. Dashboards
  {
    id: 'hod-dashboard',
    moduleKey: 'dashboard',
    label: 'Department Dashboard',
    path: '/hod/dashboard',
    section: 'Overview',
    allowedRoles: ['HOD'],
    iconName: 'LayoutDashboard',
    description: 'Department-wide attendance, faculty workload, and academic approvals.',
  },
  {
    id: 'faculty-dashboard',
    moduleKey: 'dashboard',
    label: 'Dashboard',
    path: '/faculty/dashboard',
    section: 'Overview',
    allowedRoles: ['FACULTY'],
    iconName: 'LayoutDashboard',
    description: 'Assigned subjects, sections, upcoming exams, attendance summary, and student activity.',
  },
  {
    id: 'student-dashboard',
    moduleKey: 'dashboard',
    label: 'Dashboard',
    path: '/student/dashboard',
    section: 'Overview',
    allowedRoles: ['STUDENT'],
    iconName: 'LayoutDashboard',
    description: 'Academic identity, attendance summary, upcoming exams, pending assignments, and results.',
  },

  // Faculty Portal Ordered Items (2..6)
  {
    id: 'faculty-students',
    moduleKey: 'student-management',
    label: 'Students',
    path: '/faculty/students',
    section: 'Directory',
    allowedRoles: ['FACULTY'],
    iconName: 'GraduationCap',
    description: 'View, add, edit, and inspect academic records for students in assigned sections.',
  },
  {
    id: 'faculty-subject-management',
    moduleKey: 'subject-management',
    label: 'Subjects',
    path: '/faculty/subjects',
    section: 'Academics',
    allowedRoles: ['FACULTY'],
    iconName: 'BookOpen',
    description: 'Assigned subjects, section allocations, and new subject requests to HOD.',
  },
  {
    id: 'faculty-questions',
    moduleKey: 'questions',
    label: 'Questions',
    path: '/faculty/questions',
    section: 'Assessment',
    allowedRoles: ['FACULTY'],
    iconName: 'FileQuestion',
    description: 'Author programming questions, constraints, sample cases, and hidden test suites.',
  },
  {
    id: 'faculty-exercises',
    moduleKey: 'exercises',
    label: 'Exercises',
    path: '/faculty/exercises',
    section: 'Assessment',
    allowedRoles: ['FACULTY'],
    iconName: 'Code2',
    description: 'Create programming exercises, assign cohorts, and publish or close assessments.',
  },
  {
    id: 'faculty-results',
    moduleKey: 'results',
    label: 'Results',
    path: '/faculty/results',
    section: 'Assessment',
    allowedRoles: ['FACULTY'],
    iconName: 'Award',
    description: 'Review student submissions, configure result visibility, and publish marks.',
  },

  // Student Portal Ordered Items (2..5)
  {
    id: 'student-subjects',
    moduleKey: 'subject-management',
    label: 'Subjects',
    path: '/student/subjects',
    section: 'Academics',
    allowedRoles: ['STUDENT'],
    iconName: 'BookOpen',
    description: 'Enrolled semester subjects, assigned faculty, and course learning materials.',
  },
  {
    id: 'student-exercises',
    moduleKey: 'exercises',
    label: 'Exercises',
    path: '/student/exercises',
    section: 'Assessment',
    allowedRoles: ['STUDENT'],
    iconName: 'Code2',
    description: 'Enter exercise codes, check eligibility, run sample cases, and submit programming exams.',
  },
  {
    id: 'student-attendance',
    moduleKey: 'attendance',
    label: 'Attendance',
    path: '/student/attendance',
    section: 'Academics',
    allowedRoles: ['STUDENT'],
    iconName: 'ClipboardCheck',
    description: 'Official classroom attendance, subject-wise summaries, and eligibility percentage.',
  },
  {
    id: 'student-results',
    moduleKey: 'results',
    label: 'Results',
    path: '/student/results',
    section: 'Assessment',
    allowedRoles: ['STUDENT'],
    iconName: 'Award',
    description: 'Published examination results, subject-wise marks, and semester academic history.',
  },

  // HOD Academics
  {
    id: 'hod-academic-management',
    moduleKey: 'academic-management',
    label: 'Academic Management',
    path: '/hod/academic-management',
    section: 'Academics',
    allowedRoles: ['HOD'],
    iconName: 'CalendarRange',
    description: 'Manage academic years, semesters, student batches, and historical records.',
  },
  {
    id: 'hod-subject-management',
    moduleKey: 'subject-management',
    label: 'Subject Management',
    path: '/hod/subject-management',
    section: 'Academics',
    allowedRoles: ['HOD'],
    iconName: 'BookOpen',
    description: 'Curriculum catalog, credit structure, and faculty subject allocation.',
  },
  {
    id: 'hod-attendance',
    moduleKey: 'attendance',
    label: 'Attendance Oversight',
    path: '/hod/attendance',
    section: 'Academics',
    allowedRoles: ['HOD'],
    iconName: 'ClipboardCheck',
    description: 'Section-level attendance compliance and shortage thresholds.',
  },

  // Community (Ordered item 6 for Student, item 7 for Faculty)
  {
    id: 'shared-leaderboard',
    moduleKey: 'leaderboard',
    label: 'Leaderboard',
    path: '/leaderboard',
    section: 'Community',
    allowedRoles: ['HOD', 'FACULTY', 'STUDENT'],
    iconName: 'Trophy',
    description: 'Department coding challenge rankings and academic merit standings.',
  },

  // Faculty Portal Ordered Items (8..9)
  {
    id: 'faculty-attendance',
    moduleKey: 'attendance',
    label: 'Attendance',
    path: '/faculty/attendance',
    section: 'Academics',
    allowedRoles: ['FACULTY'],
    iconName: 'ClipboardCheck',
    description: 'Mark session attendance, track edits with audit logs, and review summaries.',
  },
  {
    id: 'faculty-assignments',
    moduleKey: 'assignments',
    label: 'Assignments',
    path: '/faculty/assignments',
    section: 'Assessment',
    allowedRoles: ['FACULTY'],
    iconName: 'FileText',
    description: 'Create assignments, attach resources, and evaluate student submissions.',
  },

  // Student Portal Ordered Items (7..8)
  {
    id: 'student-assignments',
    moduleKey: 'assignments',
    label: 'Assignments',
    path: '/student/assignments',
    section: 'Assessment',
    allowedRoles: ['STUDENT'],
    iconName: 'FileText',
    description: 'View active coursework, submit deliverables, and inspect faculty rubric feedback.',
  },
  {
    id: 'student-profile',
    moduleKey: 'profile',
    label: 'Profile',
    path: '/student/profile',
    section: 'System',
    allowedRoles: ['STUDENT'],
    iconName: 'User',
    description: 'Personal contact details, register number, official academic standing, and account info.',
  },

  // Legacy Exam Aliases (hidden in sidebar so Faculty = 10 items, Student = 9 items)
  {
    id: 'faculty-programming-exam',
    moduleKey: 'programming-exam',
    label: 'Programming Exams',
    path: '/faculty/programming-exams',
    section: 'Assessment',
    allowedRoles: ['FACULTY'],
    hiddenInSidebar: true,
    iconName: 'Code2',
    description: 'Author coding assessments, test cases, and timed lab exams.',
  },
  {
    id: 'student-programming-exam',
    moduleKey: 'programming-exam',
    label: 'Exercises',
    path: '/student/programming-exams',
    section: 'Assessment',
    allowedRoles: ['STUDENT'],
    hiddenInSidebar: true,
    iconName: 'Code2',
    description: 'Complete timed programming examinations using exercise codes.',
  },

  {
    id: 'hod-results',
    moduleKey: 'results',
    label: 'Results Governance',
    path: '/hod/results',
    section: 'Assessment',
    allowedRoles: ['HOD'],
    iconName: 'Award',
    description: 'Verify semester grade distributions and publish finalized transcripts.',
  },

  // Notifications (accessible via Bell icon for Faculty & Student without cluttering sidebar item counts)
  {
    id: 'shared-notifications',
    moduleKey: 'notifications',
    label: 'Notifications',
    path: '/notifications',
    section: 'System',
    allowedRoles: ['HOD'],
    iconName: 'Bell',
    description: 'Department circulars, assessment deadlines, and system announcements.',
  },
  {
    id: 'portal-notifications-route',
    moduleKey: 'notifications',
    label: 'Notifications',
    path: '/notifications',
    section: 'System',
    allowedRoles: ['FACULTY', 'STUDENT'],
    hiddenInSidebar: true,
    iconName: 'Bell',
    description: 'Department circulars, assessment deadlines, and system announcements.',
  },

  // System Settings (Item 10 for Faculty, Item 9 for Student)
  {
    id: 'shared-settings',
    moduleKey: 'settings',
    label: 'Settings',
    path: '/settings',
    section: 'System',
    allowedRoles: ['HOD', 'FACULTY', 'STUDENT'],
    iconName: 'Settings',
    description: 'Account profile, notification preferences, and institutional scope.',
  },
];

export function getDefaultRouteForRole(role: UserRole): string {
  return ROLE_DEFAULT_ROUTE[role];
}

export function getAllowedNavForRole(role: UserRole): NavItem[] {
  return NAV_REGISTRY.filter((item) => item.allowedRoles.includes(role));
}

export function normalizePathname(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

export function resolveRoute(pathname: string): NavItem | null {
  const normalized = normalizePathname(pathname);
  return NAV_REGISTRY.find((item) => item.path === normalized) ?? null;
}

export function canAccessPath(role: UserRole, pathname: string): boolean {
  const item = resolveRoute(pathname);
  if (!item) return false;
  return item.allowedRoles.includes(role);
}

export function canAccessModule(role: UserRole, moduleKey: ModuleKey): boolean {
  return NAV_REGISTRY.some(
    (item) => item.moduleKey === moduleKey && item.allowedRoles.includes(role),
  );
}

export function getBreadcrumbs(
  pathname: string,
  role: UserRole,
): Array<{ label: string; path?: string }> {
  const item = resolveRoute(pathname);
  const portalLabel = ROLE_PORTAL_LABELS[role];
  const homePath = ROLE_DEFAULT_ROUTE[role];

  if (!item || !item.allowedRoles.includes(role)) {
    return [
      { label: 'CMS V1', path: homePath },
      { label: portalLabel, path: homePath },
      { label: 'Access Restricted' },
    ];
  }

  if (item.moduleKey === 'dashboard') {
    return [
      { label: 'CMS V1', path: homePath },
      { label: portalLabel },
      { label: 'Dashboard' },
    ];
  }

  return [
    { label: 'CMS V1', path: homePath },
    { label: portalLabel, path: homePath },
    { label: item.label },
  ];
}

export function countUnreadNotifications(notifications: NotificationItem[]): number {
  return notifications.reduce((acc, item) => (item.read ? acc : acc + 1), 0);
}
