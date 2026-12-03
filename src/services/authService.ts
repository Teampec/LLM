import type {
  AcademicTerm,
  AuthSessionResponse,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  NavItem,
  RoleLoginRequest,
  UserProfile,
  UserRole,
} from '../shared/types';
import {
  parseRememberedLoginHint,
  type RememberedLoginHint,
} from '../utils/authValidation';
import { requestJson } from './httpClient';

export interface DemoAccountSummary {
  identifier: string;
  email: string;
  fullName: string;
  role: UserRole;
  designation: string;
  departmentCode: string;
  samplePasswordHint: string;
}

export interface AuthMeResponse {
  user: UserProfile;
  expiresAt: number | null;
  allowedNavigation: NavItem[];
  activeTerm: AcademicTerm;
  dataSourceNotice: string;
}

const REMEMBERED_LOGIN_KEY = 'cms_v1_remembered_login';

/**
 * Authentication service layer designed to map 1:1 with Spring Security REST endpoints.
 * Tokens remain strictly in memory (AuthContext) and are never persisted to Web Storage.
 */
export const authService = {
  /** POST /api/auth/login — Authenticates role-specific ID + password via Spring Security / Express */
  login(payload: RoleLoginRequest): Promise<AuthSessionResponse> {
    return requestJson<AuthSessionResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /** POST /api/auth/logout — Revokes active bearer session on the backend */
  logout(token: string): Promise<{ success: boolean }> {
    return requestJson<{ success: boolean }>(
      '/api/auth/logout',
      { method: 'POST' },
      token,
    );
  },

  /** GET /api/auth/me — Validates active session and retrieves server-authorized role & nav */
  getCurrentSession(token: string): Promise<AuthMeResponse> {
    return requestJson<AuthMeResponse>('/api/auth/me', {}, token);
  },

  /** POST /api/auth/forgot-password — Submits institutional password recovery request */
  requestPasswordReset(payload: ForgotPasswordRequest): Promise<ForgotPasswordResponse> {
    return requestJson<ForgotPasswordResponse>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /** GET /api/auth/demo-accounts — Development sample account hints (never used in production) */
  getDemoAccounts(): Promise<{ accounts: DemoAccountSummary[] }> {
    return requestJson<{ accounts: DemoAccountSummary[] }>('/api/auth/demo-accounts');
  },

  /** Stores only non-secret portal role + identifier hint for "Remember me" UX convenience */
  saveRememberedHint(hint: RememberedLoginHint): void {
    try {
      window.localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify(hint));
    } catch {
      // Ignore storage quota / privacy mode failures
    }
  },

  loadRememberedHint(): RememberedLoginHint | null {
    try {
      return parseRememberedLoginHint(window.localStorage.getItem(REMEMBERED_LOGIN_KEY));
    } catch {
      return null;
    }
  },

  clearRememberedHint(): void {
    try {
      window.localStorage.removeItem(REMEMBERED_LOGIN_KEY);
    } catch {
      // Ignore storage failures
    }
  },
};
