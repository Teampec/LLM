import type { UserRole } from '../shared/types';

export interface RoleIdentifierMeta {
  role: UserRole;
  portalTitle: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  helperText: string;
  submitLabel: string;
}

export const ROLE_IDENTIFIER_META: Record<UserRole, RoleIdentifierMeta> = {
  HOD: {
    role: 'HOD',
    portalTitle: 'HOD',
    identifierLabel: 'HOD ID',
    identifierPlaceholder: 'e.g. HOD-CSE-001',
    helperText: 'Enter your assigned Head of Department ID.',
    submitLabel: 'Login to HOD Portal',
  },
  FACULTY: {
    role: 'FACULTY',
    portalTitle: 'Faculty',
    identifierLabel: 'Faculty ID',
    identifierPlaceholder: 'e.g. FAC-CSE-014',
    helperText: 'Enter your department Faculty ID.',
    submitLabel: 'Login to Faculty Portal',
  },
  STUDENT: {
    role: 'STUDENT',
    portalTitle: 'Student',
    identifierLabel: 'Register Number',
    identifierPlaceholder: 'e.g. 24CSE1042',
    helperText: 'Enter your university Register Number.',
    submitLabel: 'Login to Student Portal',
  },
};

export interface LoginFormErrors {
  identifier?: string;
  password?: string;
}

export interface ForgotPasswordFormErrors {
  identifier?: string;
  email?: string;
}

export function validateLoginForm(
  role: UserRole,
  identifier: string,
  password: string,
): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const meta = ROLE_IDENTIFIER_META[role];
  const trimmedId = identifier.trim();

  if (!trimmedId) {
    errors.identifier = `${meta.identifierLabel} is required.`;
  } else if (trimmedId.length < 4) {
    errors.identifier = `${meta.identifierLabel} must be at least 4 characters.`;
  } else if (!/^[A-Za-z0-9._-]+$/.test(trimmedId)) {
    errors.identifier = `${meta.identifierLabel} may contain only letters, numbers, dots, underscores, or hyphens.`;
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return errors;
}

export function validateForgotPasswordForm(
  role: UserRole,
  identifier: string,
  email: string,
): ForgotPasswordFormErrors {
  const errors: ForgotPasswordFormErrors = {};
  const meta = ROLE_IDENTIFIER_META[role];
  const trimmedId = identifier.trim();
  const trimmedEmail = email.trim();

  if (!trimmedId) {
    errors.identifier = `${meta.identifierLabel} is required.`;
  } else if (!/^[A-Za-z0-9._-]+$/.test(trimmedId)) {
    errors.identifier = `Enter a valid ${meta.identifierLabel}.`;
  }

  if (!trimmedEmail) {
    errors.email = 'Registered institutional email is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid institutional email address.';
  }

  return errors;
}

export function isSessionExpired(expiresAt: number | null, nowMs: number = Date.now()): boolean {
  if (!expiresAt || !Number.isFinite(expiresAt)) return true;
  return nowMs >= expiresAt;
}

export interface RememberedLoginHint {
  role: UserRole;
  identifier: string;
}

export function parseRememberedLoginHint(raw: string | null): RememberedLoginHint | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RememberedLoginHint>;
    if (
      (parsed.role === 'HOD' || parsed.role === 'FACULTY' || parsed.role === 'STUDENT') &&
      typeof parsed.identifier === 'string' &&
      parsed.identifier.trim().length > 0
    ) {
      return {
        role: parsed.role,
        identifier: parsed.identifier.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}
