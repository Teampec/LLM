/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { LoginPage } from './components/auth/LoginPage';
import { AccessDeniedView } from './components/common/StateViews';
import { FacultyDashboard } from './components/dashboards/FacultyDashboard';
import { HodDashboard } from './components/dashboards/HodDashboard';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { FacultyAssignmentsPage } from './components/faculty/FacultyAssignmentsPage';
import { FacultyAttendancePage } from './components/faculty/FacultyAttendancePage';
import { FacultyExercisesPage } from './components/faculty/FacultyExercisesPage';
import { FacultyQuestionsPage } from './components/faculty/FacultyQuestionsPage';
import { FacultyResultsPage } from './components/faculty/FacultyResultsPage';
import { FacultyStudentsPage } from './components/faculty/FacultyStudentsPage';
import { FacultySubjectsPage } from './components/faculty/FacultySubjectsPage';
import { AppShell } from './components/layout/AppShell';
import { LeaderboardPage } from './components/modules/LeaderboardPage';
import { ModuleShellPage } from './components/modules/ModuleShellPage';
import { NotificationsPage } from './components/modules/NotificationsPage';
import { SettingsPage } from './components/modules/SettingsPage';
import { StudentAssignmentsPage } from './components/student/StudentAssignmentsPage';
import { StudentAttendancePage } from './components/student/StudentAttendancePage';
import { StudentExercisesPage } from './components/student/StudentExercisesPage';
import { StudentProfilePage } from './components/student/StudentProfilePage';
import { StudentResultsPage } from './components/student/StudentResultsPage';
import { StudentSubjectsPage } from './components/student/StudentSubjectsPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  canAccessPath,
  getDefaultRouteForRole,
  resolveRoute,
  ROLE_LABELS,
} from './shared/navigation';

function PortalRouter() {
  const { user, currentPath, navigate } = useAuth();

  useEffect(() => {
    if (!user) return;
    if (currentPath === '/' || currentPath === '/login' || currentPath === '/forgot-password') {
      navigate(getDefaultRouteForRole(user.role));
    }
  }, [currentPath, navigate, user]);

  // Protected route guard: unauthenticated visitors cannot render any portal view.
  if (!user) {
    const isPublicAuthPath =
      currentPath === '/' || currentPath === '/login' || currentPath === '/forgot-password';
    return (
      <LoginPage
        initialView={currentPath === '/forgot-password' ? 'forgot-password' : 'login'}
        protectedRedirectPath={isPublicAuthPath ? null : currentPath}
      />
    );
  }

  const effectivePath =
    currentPath === '/' || currentPath === '/login' || currentPath === '/forgot-password'
      ? getDefaultRouteForRole(user.role)
      : currentPath;

  const routeMeta = resolveRoute(effectivePath);
  const authorized = canAccessPath(user.role, effectivePath);

  const renderPage = () => {
    if (!routeMeta || !authorized) {
      return (
        <AccessDeniedView
          attemptedPath={effectivePath}
          roleLabel={ROLE_LABELS[user.role]}
          onReturnHome={() => navigate(getDefaultRouteForRole(user.role))}
        />
      );
    }

    if (routeMeta.moduleKey === 'dashboard') {
      if (user.role === 'HOD') return <HodDashboard />;
      if (user.role === 'FACULTY') return <FacultyDashboard />;
      return <StudentDashboard />;
    }

    if (user.role === 'FACULTY') {
      if (routeMeta.moduleKey === 'student-management') return <FacultyStudentsPage />;
      if (routeMeta.moduleKey === 'subject-management') return <FacultySubjectsPage />;
      if (routeMeta.moduleKey === 'questions') return <FacultyQuestionsPage />;
      if (routeMeta.moduleKey === 'exercises' || routeMeta.moduleKey === 'programming-exam') {
        return <FacultyExercisesPage />;
      }
      if (routeMeta.moduleKey === 'results') return <FacultyResultsPage />;
      if (routeMeta.moduleKey === 'attendance') return <FacultyAttendancePage />;
      if (routeMeta.moduleKey === 'assignments') return <FacultyAssignmentsPage />;
    }

    if (user.role === 'STUDENT') {
      if (routeMeta.moduleKey === 'subject-management') return <StudentSubjectsPage />;
      if (routeMeta.moduleKey === 'exercises' || routeMeta.moduleKey === 'programming-exam') {
        return <StudentExercisesPage />;
      }
      if (routeMeta.moduleKey === 'attendance') return <StudentAttendancePage />;
      if (routeMeta.moduleKey === 'results') return <StudentResultsPage />;
      if (routeMeta.moduleKey === 'assignments') return <StudentAssignmentsPage />;
      if (routeMeta.moduleKey === 'profile') return <StudentProfilePage />;
    }

    if (routeMeta.moduleKey === 'leaderboard') {
      return <LeaderboardPage />;
    }

    if (routeMeta.moduleKey === 'notifications') {
      return <NotificationsPage />;
    }

    if (routeMeta.moduleKey === 'settings') {
      return <SettingsPage />;
    }

    return <ModuleShellPage moduleKey={routeMeta.moduleKey} />;
  };

  return <AppShell>{renderPage()}</AppShell>;
}

export default function App() {
  return (
    <AuthProvider>
      <PortalRouter />
    </AuthProvider>
  );
}
