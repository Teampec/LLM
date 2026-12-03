import type { FacultyDashboardFullPayload } from '../shared/facultyTypes';
import type {
  HodDashboardPayload,
  ModuleKey,
  ModuleShellMetadata,
  NotificationItem,
  StudentDashboardPayload,
  UserPreferences,
  UserProfile,
} from '../shared/types';
import { authService } from './authService';
import { ApiError, requestJson } from './httpClient';

export { ApiError };
export type { DemoAccountSummary } from './authService';

export const cmsApi = {
  getDemoAccounts: authService.getDemoAccounts,

  getHodDashboard(token: string, termId?: string): Promise<HodDashboardPayload> {
    const qs = termId ? `?termId=${encodeURIComponent(termId)}` : '';
    return requestJson(`/api/dashboard/hod${qs}`, {}, token);
  },

  getFacultyDashboard(token: string): Promise<FacultyDashboardFullPayload> {
    return requestJson('/api/dashboard/faculty', {}, token);
  },

  getStudentDashboard(token: string): Promise<StudentDashboardPayload> {
    return requestJson('/api/dashboard/student', {}, token);
  },

  getModuleShell(token: string, moduleKey: ModuleKey): Promise<ModuleShellMetadata> {
    return requestJson(`/api/modules/${encodeURIComponent(moduleKey)}`, {}, token);
  },

  getNotifications(token: string): Promise<{ notifications: NotificationItem[] }> {
    return requestJson('/api/notifications', {}, token);
  },

  markNotificationRead(
    token: string,
    id: string,
  ): Promise<{ notifications: NotificationItem[] }> {
    return requestJson(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' },
      token,
    );
  },

  markAllNotificationsRead(token: string): Promise<{ notifications: NotificationItem[] }> {
    return requestJson('/api/notifications/read-all', { method: 'POST' }, token);
  },

  updateProfileSettings(
    token: string,
    updates: { fullName?: string; preferences?: Partial<UserPreferences> },
  ): Promise<{ user: UserProfile }> {
    return requestJson(
      '/api/settings/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
      token,
    );
  },
};
