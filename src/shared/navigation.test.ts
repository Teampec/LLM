import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessModule,
  canAccessPath,
  countUnreadNotifications,
  getAllowedNavForRole,
  getBreadcrumbs,
  getDefaultRouteForRole,
  normalizePathname,
  resolveRoute,
} from './navigation';
import type { NotificationItem } from './types';

test('getDefaultRouteForRole maps each portal role to its dedicated dashboard', () => {
  assert.equal(getDefaultRouteForRole('HOD'), '/hod/dashboard');
  assert.equal(getDefaultRouteForRole('FACULTY'), '/faculty/dashboard');
  assert.equal(getDefaultRouteForRole('STUDENT'), '/student/dashboard');
});

test('HOD can access HOD routes and shared routes, but not Faculty or Student private dashboards', () => {
  assert.equal(canAccessPath('HOD', '/hod/dashboard'), true);
  assert.equal(canAccessPath('HOD', '/hod/academic-management'), true);
  assert.equal(canAccessPath('HOD', '/leaderboard'), true);
  assert.equal(canAccessPath('HOD', '/faculty/dashboard'), false);
  assert.equal(canAccessPath('HOD', '/student/dashboard'), false);
  assert.equal(canAccessPath('HOD', '/student/programming-exams'), false);
});

test('Student sidebar exposes exact 9 ordered items and blocks HOD/Faculty routes', () => {
  const studentVisibleLabels = getAllowedNavForRole('STUDENT')
    .filter((item) => !item.hiddenInSidebar)
    .map((item) => item.label);
  assert.deepEqual(studentVisibleLabels, [
    'Dashboard',
    'Subjects',
    'Exercises',
    'Attendance',
    'Results',
    'Leaderboard',
    'Assignments',
    'Profile',
    'Settings',
  ]);

  assert.equal(canAccessPath('STUDENT', '/student/dashboard'), true);
  assert.equal(canAccessPath('STUDENT', '/student/exercises'), true);
  assert.equal(canAccessPath('STUDENT', '/student/programming-exams'), true);
  assert.equal(canAccessPath('STUDENT', '/student/profile'), true);
  assert.equal(canAccessPath('STUDENT', '/hod/dashboard'), false);
  assert.equal(canAccessPath('STUDENT', '/hod/academic-management'), false);
  assert.equal(canAccessPath('STUDENT', '/faculty/results'), false);
  assert.equal(canAccessModule('STUDENT', 'academic-management'), false);
});

test('Faculty has exact 10 ordered sidebar items and access to Faculty modules only', () => {
  const facultyNav = getAllowedNavForRole('FACULTY');
  const facultyVisibleLabels = facultyNav
    .filter((item) => !item.hiddenInSidebar)
    .map((item) => item.label);
  assert.deepEqual(facultyVisibleLabels, [
    'Dashboard',
    'Students',
    'Subjects',
    'Questions',
    'Exercises',
    'Results',
    'Leaderboard',
    'Attendance',
    'Assignments',
    'Settings',
  ]);

  const paths = facultyNav.map((n) => n.path);
  assert.equal(paths.includes('/faculty/dashboard'), true);
  assert.equal(paths.includes('/faculty/attendance'), true);
  assert.equal(paths.includes('/faculty/programming-exams'), true);
  assert.equal(paths.includes('/hod/academic-management'), false);
  assert.equal(paths.includes('/student/results'), false);
});

test('normalizePathname and resolveRoute strip trailing slashes and query strings', () => {
  assert.equal(normalizePathname('/hod/dashboard/'), '/hod/dashboard');
  assert.equal(normalizePathname('/settings?tab=profile'), '/settings');
  assert.equal(resolveRoute('/hod/subject-management/')?.moduleKey, 'subject-management');
  assert.equal(resolveRoute('/non-existent'), null);
});

test('getBreadcrumbs returns role-contextual trail and masks restricted routes', () => {
  const trail = getBreadcrumbs('/faculty/programming-exams', 'FACULTY');
  assert.deepEqual(trail, [
    { label: 'CMS V1', path: '/faculty/dashboard' },
    { label: 'Faculty Portal', path: '/faculty/dashboard' },
    { label: 'Programming Exams' },
  ]);

  const restricted = getBreadcrumbs('/hod/dashboard', 'STUDENT');
  assert.deepEqual(restricted, [
    { label: 'CMS V1', path: '/student/dashboard' },
    { label: 'Student Portal', path: '/student/dashboard' },
    { label: 'Access Restricted' },
  ]);
});

test('countUnreadNotifications tallies only unread items', () => {
  const sample: NotificationItem[] = [
    {
      id: 'n1',
      recipientRoles: ['HOD'],
      title: 'A',
      message: 'B',
      category: 'System',
      severity: 'info',
      createdAt: '2026-12-01T10:00:00Z',
      read: false,
      targetPath: '/notifications',
    },
    {
      id: 'n2',
      recipientRoles: ['HOD'],
      title: 'C',
      message: 'D',
      category: 'Academics',
      severity: 'success',
      createdAt: '2026-12-01T11:00:00Z',
      read: true,
      targetPath: '/notifications',
    },
  ];
  assert.equal(countUnreadNotifications(sample), 1);
});
