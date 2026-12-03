import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cmsApi } from '../services/api';
import { authService } from '../services/authService';
import { registerUnauthorizedHandler } from '../services/httpClient';
import {
  canAccessPath,
  getDefaultRouteForRole,
  normalizePathname,
} from '../shared/navigation';
import type {
  AcademicTerm,
  NavItem,
  NotificationItem,
  RoleLoginRequest,
  UserPreferences,
  UserProfile,
} from '../shared/types';
import { isSessionExpired, type RememberedLoginHint } from '../utils/authValidation';

export interface AuthNotice {
  tone: 'info' | 'warning';
  message: string;
}

interface AuthContextValue {
  token: string | null;
  expiresAt: number | null;
  user: UserProfile | null;
  allowedNavigation: NavItem[];
  activeTerm: AcademicTerm | null;
  dataSourceNotice: string;
  notifications: NotificationItem[];
  notificationsLoading: boolean;
  currentPath: string;
  authNotice: AuthNotice | null;
  rememberedHint: RememberedLoginHint | null;
  clearAuthNotice: () => void;
  navigate: (path: string) => void;
  login: (payload: RoleLoginRequest) => Promise<void>;
  logout: (reason?: 'manual' | 'expired') => Promise<void>;
  simulateSessionExpiration: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateProfileSettings: (updates: {
    fullName?: string;
    preferences?: Partial<UserPreferences>;
  }) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Bearer token is held strictly in React memory (never localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [allowedNavigation, setAllowedNavigation] = useState<NavItem[]>([]);
  const [activeTerm, setActiveTerm] = useState<AcademicTerm | null>(null);
  const [dataSourceNotice, setDataSourceNotice] = useState<string>('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const [rememberedHint, setRememberedHint] = useState<RememberedLoginHint | null>(() =>
    authService.loadRememberedHint(),
  );
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePathname(window.location.pathname),
  );

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((targetPath: string) => {
    const normalized = normalizePathname(targetPath);
    if (normalizePathname(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
  }, []);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const clearSessionState = useCallback(
    (notice: AuthNotice | null) => {
      setToken(null);
      setExpiresAt(null);
      setUser(null);
      setAllowedNavigation([]);
      setActiveTerm(null);
      setNotifications([]);
      setAuthNotice(notice);
      navigate('/login');
    },
    [navigate],
  );

  // Register global 401 session-expiration handler on HTTP client
  useEffect(() => {
    registerUnauthorizedHandler((_code, message) => {
      clearSessionState({
        tone: 'warning',
        message: message || 'Your session has expired. Please sign in again.',
      });
    });
    return () => registerUnauthorizedHandler(null);
  }, [clearSessionState]);

  // Automatic client-side expiration timer matching server token expiry
  useEffect(() => {
    if (!token || !expiresAt) return;
    if (isSessionExpired(expiresAt)) {
      clearSessionState({
        tone: 'warning',
        message: 'Your session has expired. Please sign in again to continue.',
      });
      return;
    }

    const msRemaining = Math.min(expiresAt - Date.now(), 2_147_483_647);
    const timer = window.setTimeout(() => {
      clearSessionState({
        tone: 'warning',
        message: 'Your session has expired. Please sign in again to continue.',
      });
    }, msRemaining);

    return () => window.clearTimeout(timer);
  }, [clearSessionState, expiresAt, token]);

  const fetchNotificationsForToken = useCallback(async (authToken: string) => {
    setNotificationsLoading(true);
    try {
      const res = await cmsApi.getNotifications(authToken);
      setNotifications(res.notifications);
    } catch {
      // Keep existing notifications if refresh fails transiently
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const login = useCallback(
    async (payload: RoleLoginRequest) => {
      const session = await authService.login(payload);

      if (payload.rememberMe) {
        const hint: RememberedLoginHint = {
          role: session.user.role,
          identifier: session.user.employeeOrRollCode,
        };
        authService.saveRememberedHint(hint);
        setRememberedHint(hint);
      } else {
        authService.clearRememberedHint();
        setRememberedHint(null);
      }

      setAuthNotice(null);
      setToken(session.token);
      setExpiresAt(session.expiresAt);
      setUser(session.user);
      setAllowedNavigation(session.allowedNavigation);
      setActiveTerm(session.activeTerm);
      setDataSourceNotice(session.dataSourceNotice);

      // Respect deep-linked path only if server-authorized role allows it; otherwise go to portal home.
      const requested = normalizePathname(window.location.pathname);
      const targetRoute =
        requested !== '/' &&
        requested !== '/login' &&
        requested !== '/forgot-password' &&
        canAccessPath(session.user.role, requested)
          ? requested
          : getDefaultRouteForRole(session.user.role);

      navigate(targetRoute);
      await fetchNotificationsForToken(session.token);
    },
    [fetchNotificationsForToken, navigate],
  );

  const logout = useCallback(
    async (reason: 'manual' | 'expired' = 'manual') => {
      if (token) {
        try {
          await authService.logout(token);
        } catch {
          // Proceed with client session clear even if server session already expired
        }
      }

      clearSessionState(
        reason === 'expired'
          ? {
              tone: 'warning',
              message: 'Your session has expired. Please sign in again to continue.',
            }
          : {
              tone: 'info',
              message: 'You have been signed out securely.',
            },
      );
    },
    [clearSessionState, token],
  );

  const simulateSessionExpiration = useCallback(() => {
    setExpiresAt(Date.now() - 1000);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!token) return;
    await fetchNotificationsForToken(token);
  }, [fetchNotificationsForToken, token]);

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (!token) return;
      const res = await cmsApi.markNotificationRead(token, id);
      setNotifications(res.notifications);
    },
    [token],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!token) return;
    const res = await cmsApi.markAllNotificationsRead(token);
    setNotifications(res.notifications);
  }, [token]);

  const updateProfileSettings = useCallback(
    async (updates: { fullName?: string; preferences?: Partial<UserPreferences> }) => {
      if (!token) {
        throw new Error('Authentication required.');
      }
      const res = await cmsApi.updateProfileSettings(token, updates);
      setUser(res.user);
      return res.user;
    },
    [token],
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        expiresAt,
        user,
        allowedNavigation,
        activeTerm,
        dataSourceNotice,
        notifications,
        notificationsLoading,
        currentPath,
        authNotice,
        rememberedHint,
        clearAuthNotice,
        navigate,
        login,
        logout,
        simulateSessionExpiration,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        updateProfileSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
