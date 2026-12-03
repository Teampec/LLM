import crypto from 'node:crypto';
import { Router } from 'express';
import { canAccessModule, getAllowedNavForRole } from '../src/shared/navigation';
import type { ModuleKey, UserRole } from '../src/shared/types';
import {
  findUserById,
  findUserByIdentifier,
  issueSessionToken,
  requireAuth,
  requireRole,
  revokeSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth';
import {
  ACTIVE_TERM,
  DEV_SAMPLE_PASSWORDS,
  getHodDashboardData,
  getModuleShellMetadata,
  getNotificationsForUser,
  getStudentDashboardData,
  INITIAL_NOTIFICATIONS,
  SAMPLE_USERS,
  userNotificationReadOverrides,
} from './data';
import { createFacultyRouter } from './facultyRoutes';
import {
  FacultyPermissionError,
  getFacultyDashboardFullPayload,
  getLeaderboardPayload,
} from './facultyStore';
import { createStudentRouter } from './studentRoutes';
import { getStudentDashboardFullPayload, StudentPermissionError } from './studentStore';

const VALID_MODULE_KEYS: ModuleKey[] = [
  'dashboard',
  'student-management',
  'academic-management',
  'subject-management',
  'questions',
  'exercises',
  'programming-exam',
  'attendance',
  'results',
  'assignments',
  'leaderboard',
  'profile',
  'notifications',
  'settings',
];

const VALID_ROLES: UserRole[] = ['HOD', 'FACULTY', 'STUDENT'];

const DATA_SOURCE_NOTICE =
  'Development Sample Dataset (In-Memory Simulation · Planned Production Stack: Spring Boot + MySQL)';

export function createApiRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'cms-v1-api',
      dataSourceNotice: DATA_SOURCE_NOTICE,
    });
  });

  // Public development sample directory (identifiers + roles only, never password hashes)
  // so the Login screen can offer quick portal inspection cleanly.
  router.get('/auth/demo-accounts', (_req, res) => {
    res.json({
      accounts: SAMPLE_USERS.map((u) => ({
        identifier: u.profile.employeeOrRollCode,
        email: u.profile.email,
        fullName: u.profile.fullName,
        role: u.profile.role,
        designation: u.profile.designation,
        departmentCode: u.profile.departmentCode,
        samplePasswordHint: DEV_SAMPLE_PASSWORDS[u.profile.role],
      })),
    });
  });

  router.post('/auth/login', (req, res) => {
    const requestedRole = typeof req.body?.role === 'string' ? req.body.role.trim().toUpperCase() : '';
    const identifier =
      typeof req.body?.identifier === 'string'
        ? req.body.identifier.trim()
        : typeof req.body?.email === 'string'
          ? req.body.email.trim()
          : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rememberMe = Boolean(req.body?.rememberMe);

    if (!VALID_ROLES.includes(requestedRole as UserRole)) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'A valid portal role (HOD, FACULTY, or STUDENT) is required.',
      });
      return;
    }

    if (!identifier || !password) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Role identifier and password are required.',
      });
      return;
    }

    const userRecord = findUserByIdentifier(identifier);
    if (!userRecord || !verifyPassword(password, userRecord)) {
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid identifier or password. Please verify your credentials and try again.',
      });
      return;
    }

    // Server-side authorization check: frontend portal tab does NOT grant access to another role's account.
    if (userRecord.profile.role !== requestedRole) {
      res.status(403).json({
        error: 'ROLE_MISMATCH',
        message: `These credentials are not authorized for the ${requestedRole} portal. Select your assigned role tab to sign in.`,
      });
      return;
    }

    const { token, expiresAt } = issueSessionToken(userRecord.profile, { rememberMe });
    const allowedNavigation = getAllowedNavForRole(userRecord.profile.role);

    res.json({
      token,
      expiresAt,
      rememberMe,
      user: userRecord.profile,
      allowedNavigation,
      activeTerm: ACTIVE_TERM,
      dataSourceNotice: DATA_SOURCE_NOTICE,
    });
  });

  router.post('/auth/forgot-password', (req, res) => {
    const role = typeof req.body?.role === 'string' ? req.body.role.trim().toUpperCase() : '';
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

    if (!VALID_ROLES.includes(role as UserRole) || !identifier || !email) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Portal role, user identifier, and registered institutional email are required.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Enter a valid institutional email address.',
      });
      return;
    }

    const referenceId = `PWD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    res.json({
      accepted: true,
      referenceId,
      message:
        'If the submitted identifier and institutional email match an active CMS V1 account, password reset instructions have been queued for verification by IT Administration.',
    });
  });

  router.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authTokenId) {
      revokeSessionToken(req.authTokenId);
    }
    res.json({ success: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    res.json({
      user,
      expiresAt: req.authExpiresAt ?? null,
      allowedNavigation: getAllowedNavForRole(user.role),
      activeTerm: ACTIVE_TERM,
      dataSourceNotice: DATA_SOURCE_NOTICE,
    });
  });

  // Role-restricted dashboard endpoints (Server-side RBAC enforcement)
  router.get('/dashboard/hod', requireAuth, requireRole(['HOD']), (req, res) => {
    const termId = typeof req.query.termId === 'string' ? req.query.termId : undefined;
    res.json(getHodDashboardData(termId));
  });

  router.get('/dashboard/faculty', requireAuth, requireRole(['FACULTY']), (req: AuthenticatedRequest, res) => {
    res.json(getFacultyDashboardFullPayload(req.authUser!));
  });

  router.get('/dashboard/student', requireAuth, requireRole(['STUDENT']), async (req: AuthenticatedRequest, res) => {
    try {
      res.json(await getStudentDashboardFullPayload(req.authUser!));
    } catch (err) {
      if (err instanceof StudentPermissionError) {
        res.status(err.statusCode).json({ error: err.errorCode, message: err.message });
        return;
      }
      res.json(getStudentDashboardData());
    }
  });

  // Faculty Portal RBAC-Scoped Modules
  router.use('/faculty', createFacultyRouter());

  // Student Portal RBAC-Scoped Modules
  router.use('/student', createStudentRouter());

  // Shared Leaderboard (Faculty receives assigned sections only; HOD/Student view department standings)
  router.get(
    '/leaderboard',
    requireAuth,
    requireRole(['HOD', 'FACULTY', 'STUDENT']),
    (req: AuthenticatedRequest, res) => {
      try {
        const subjectCode = typeof req.query.subjectCode === 'string' ? req.query.subjectCode : undefined;
        const sectionId = typeof req.query.sectionId === 'string' ? req.query.sectionId : undefined;
        const exerciseId = typeof req.query.exerciseId === 'string' ? req.query.exerciseId : undefined;
        res.json(getLeaderboardPayload(req.authUser!, subjectCode, sectionId, exerciseId));
      } catch (err) {
        if (err instanceof FacultyPermissionError) {
          res.status(err.statusCode).json({ error: err.errorCode, message: err.message });
          return;
        }
        res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Unable to load leaderboard.' });
      }
    },
  );

  // Module shell endpoint with server-side role verification
  router.get('/modules/:moduleKey', requireAuth, (req: AuthenticatedRequest, res) => {
    const rawKey = req.params.moduleKey as ModuleKey;
    if (!VALID_MODULE_KEYS.includes(rawKey)) {
      res.status(404).json({
        error: 'MODULE_NOT_FOUND',
        message: 'Requested CMS module does not exist.',
      });
      return;
    }

    const user = req.authUser!;
    if (!canAccessModule(user.role, rawKey)) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: `Your role (${user.role}) is not authorized to access the '${rawKey}' module.`,
      });
      return;
    }

    res.json(getModuleShellMetadata(rawKey, user.role));
  });

  // Notifications
  router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const notifications = getNotificationsForUser(user.id, user.role);
    res.json({ notifications });
  });

  router.patch('/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const notificationId = req.params.id;

    const target = INITIAL_NOTIFICATIONS.find((n) => n.id === notificationId);
    if (!target) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Notification not found.' });
      return;
    }

    if (!target.recipientRoles.includes(user.role)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot modify another portal notification.' });
      return;
    }

    const set = userNotificationReadOverrides.get(user.id) ?? new Set<string>();
    set.add(notificationId);
    userNotificationReadOverrides.set(user.id, set);

    res.json({ notifications: getNotificationsForUser(user.id, user.role) });
  });

  router.post('/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const set = userNotificationReadOverrides.get(user.id) ?? new Set<string>();
    for (const item of INITIAL_NOTIFICATIONS) {
      if (item.recipientRoles.includes(user.role)) {
        set.add(item.id);
      }
    }
    userNotificationReadOverrides.set(user.id, set);

    res.json({ notifications: getNotificationsForUser(user.id, user.role) });
  });

  // Settings profile preferences
  router.patch('/settings/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const record = findUserById(user.id);
    if (!record) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'User profile not found.' });
      return;
    }

    const body = req.body ?? {};
    if (typeof body.fullName === 'string') {
      const trimmed = body.fullName.trim();
      if (trimmed.length < 2 || trimmed.length > 80) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Full name must be between 2 and 80 characters.',
        });
        return;
      }
      record.profile.fullName = trimmed;
    }

    if (body.preferences && typeof body.preferences === 'object') {
      const p = body.preferences as Record<string, unknown>;
      record.profile.preferences = {
        emailDigest: typeof p.emailDigest === 'boolean' ? p.emailDigest : record.profile.preferences.emailDigest,
        examReminders: typeof p.examReminders === 'boolean' ? p.examReminders : record.profile.preferences.examReminders,
        attendanceAlerts:
          typeof p.attendanceAlerts === 'boolean' ? p.attendanceAlerts : record.profile.preferences.attendanceAlerts,
        compactTables: typeof p.compactTables === 'boolean' ? p.compactTables : record.profile.preferences.compactTables,
      };
    }

    res.json({ user: record.profile });
  });

  return router;
}
