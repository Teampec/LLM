import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Building2,
  Eye,
  EyeOff,
  Hash,
  IdCard,
  Info,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, cmsApi, type DemoAccountSummary } from '../../services/api';
import type { UserRole } from '../../shared/types';
import {
  ROLE_IDENTIFIER_META,
  validateLoginForm,
  type LoginFormErrors,
} from '../../utils/authValidation';
import { ForgotPasswordForm } from './ForgotPasswordForm';

const PORTAL_ROLES: UserRole[] = ['HOD', 'FACULTY', 'STUDENT'];

interface LoginPageProps {
  initialView?: 'login' | 'forgot-password';
  protectedRedirectPath?: string | null;
}

export function LoginPage({
  initialView = 'login',
  protectedRedirectPath = null,
}: LoginPageProps) {
  const { login, authNotice, clearAuthNotice, rememberedHint, navigate } = useAuth();

  const [view, setView] = useState<'login' | 'forgot-password'>(initialView);
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    rememberedHint?.role ?? 'HOD',
  );
  const [identifier, setIdentifier] = useState<string>(
    rememberedHint?.identifier ?? '',
  );
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState<boolean>(Boolean(rememberedHint));
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountSummary[]>([]);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  useEffect(() => {
    let active = true;
    cmsApi
      .getDemoAccounts()
      .then((res) => {
        if (active) setDemoAccounts(res.accounts);
      })
      .catch(() => {
        // Manual sign-in continues working if sample directory is disabled
      });
    return () => {
      active = false;
    };
  }, []);

  const roleMeta = ROLE_IDENTIFIER_META[selectedRole];

  const handleSelectRole = (nextRole: UserRole) => {
    setSelectedRole(nextRole);
    setFieldErrors({});
    setServerError(null);
    if (rememberedHint && rememberedHint.role === nextRole) {
      setIdentifier(rememberedHint.identifier);
      setRememberMe(true);
    } else {
      setIdentifier('');
    }
    setPassword('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);
    clearAuthNotice();

    const errors = validateLoginForm(selectedRole, identifier, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await login({
        role: selectedRole,
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach the authentication service. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (account: DemoAccountSummary) => {
    setSelectedRole(account.role);
    setIdentifier(account.identifier);
    setPassword(account.samplePasswordHint);
    setFieldErrors({});
    setServerError(null);
    clearAuthNotice();
    setSubmitting(true);
    try {
      await login({
        role: account.role,
        identifier: account.identifier,
        password: account.samplePasswordHint,
        rememberMe,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Sign-in failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const IdentifierIcon =
    selectedRole === 'HOD'
      ? BadgeCheck
      : selectedRole === 'FACULTY'
        ? IdCard
        : Hash;

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left Column: Campus Architectural Panel */}
      <div className="relative hidden overflow-hidden bg-slate-900 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        {!imageFailed ? (
          <img
            src="/src/assets/images/university_campus_quad_1796231611275.jpg"
            alt="Northbridge Institute of Technology engineering courtyard"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/30"
        />

        <div className="relative z-10 p-10">
          <div className="inline-flex items-center gap-2.5 text-white">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="font-display text-base font-bold tracking-tight">
              Northbridge Institute of Technology
            </span>
          </div>
        </div>

        <div className="relative z-10 p-10 text-white">
          <p className="text-xs font-medium tracking-wide text-slate-300">
            Academic Administration · Version 1
          </p>
          <h1 className="mt-2 max-w-md font-display text-3xl font-bold leading-tight text-balance">
            College Management System
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-200">
            Role-verified portals for Heads of Department, Faculty, and Students across
            academic terms, attendance registers, coursework, and programming assessments.
          </p>
          <div className="mt-6 border-t border-white/15 pt-5 text-xs text-slate-300">
            Initial Deployment · Department of Computer Science &amp; Engineering (CSE)
          </div>
        </div>
      </div>

      {/* Right Column: Authentication Workspace */}
      <div className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-[480px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-slate-900">CMS V1</p>
              <p className="text-xs text-slate-500">Northbridge Institute of Technology</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            {view === 'forgot-password' ? (
              <ForgotPasswordForm
                initialRole={selectedRole}
                initialIdentifier={identifier}
                onBackToLogin={() => {
                  setView('login');
                  navigate('/login');
                }}
              />
            ) : (
              <>
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                    Sign in to CMS V1
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Select your portal role and authenticate with your assigned university ID.
                  </p>
                </div>

                {/* Role-Specific Segmented Tabs */}
                <div
                  role="tablist"
                  aria-label="Portal role login selector"
                  className="mt-5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
                >
                  {PORTAL_ROLES.map((roleOption) => {
                    const isActive = selectedRole === roleOption;
                    return (
                      <button
                        key={roleOption}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => handleSelectRole(roleOption)}
                        className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {ROLE_IDENTIFIER_META[roleOption].portalTitle}
                      </button>
                    );
                  })}
                </div>

                {/* Session Expiration / Sign-Out / Protected Route Notices */}
                {authNotice && (
                  <div
                    role="status"
                    className={`mt-4 flex items-start justify-between gap-3 rounded-lg border px-3.5 py-3 text-xs ${
                      authNotice.tone === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-blue-200 bg-blue-50 text-blue-900'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {authNotice.tone === 'warning' ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                      )}
                      <span>{authNotice.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={clearAuthNotice}
                      className="shrink-0 font-medium hover:underline"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {!authNotice && protectedRedirectPath && (
                  <div
                    role="status"
                    className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700"
                  >
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                    <span>
                      Authentication required to access{' '}
                      <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-slate-900">
                        {protectedRedirectPath}
                      </code>
                      .
                    </span>
                  </div>
                )}

                {serverError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                    <span>{serverError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="cms-identifier"
                      className="block text-sm font-medium text-slate-800"
                    >
                      {roleMeta.identifierLabel}
                    </label>
                    <div className="relative mt-1.5">
                      <IdentifierIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="cms-identifier"
                        name="identifier"
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          if (fieldErrors.identifier) {
                            setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                          }
                        }}
                        placeholder={roleMeta.identifierPlaceholder}
                        aria-invalid={Boolean(fieldErrors.identifier)}
                        aria-describedby={
                          fieldErrors.identifier ? 'cms-identifier-error' : 'cms-identifier-help'
                        }
                        className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                          fieldErrors.identifier
                            ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                            : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
                        }`}
                      />
                    </div>
                    {fieldErrors.identifier ? (
                      <p id="cms-identifier-error" className="mt-1.5 text-xs text-red-700">
                        {fieldErrors.identifier}
                      </p>
                    ) : (
                      <p id="cms-identifier-help" className="mt-1 text-xs text-slate-500">
                        {roleMeta.helperText}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="cms-password"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setFieldErrors({});
                          setServerError(null);
                          setView('forgot-password');
                          navigate('/forgot-password');
                        }}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative mt-1.5">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="cms-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors.password) {
                            setFieldErrors((prev) => ({ ...prev, password: undefined }));
                          }
                        }}
                        placeholder="Enter your password"
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? 'cms-password-error' : undefined}
                        className={`h-10 w-full rounded-lg border bg-white pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                          fieldErrors.password
                            ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                            : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p id="cms-password-error" className="mt-1.5 text-xs text-red-700">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>

                  {/* Remember Me */}
                  <div className="flex items-center justify-between pt-0.5">
                    <label
                      htmlFor="cms-remember-me"
                      className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none"
                    >
                      <input
                        id="cms-remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                      />
                      <span>Remember my ID on this device</span>
                    </label>
                    <span className="text-[11px] text-slate-500">
                      {rememberMe ? '7-day session' : '8-hour session'}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 flex h-10 w-full items-center justify-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Authenticating...' : roleMeta.submitLabel}
                  </button>
                </form>

                {/* Quick Development Sample Access */}
                {demoAccounts.length > 0 && (
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-800">
                        Development Sample Portals
                      </p>
                      <span className="text-[11px] text-slate-500">
                        In-memory sample dataset
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2">
                      {demoAccounts.map((acc) => (
                        <button
                          key={acc.identifier}
                          type="button"
                          disabled={submitting}
                          onClick={() => handleDemoLogin(acc)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40 disabled:opacity-60"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {ROLE_IDENTIFIER_META[acc.role].portalTitle} · {acc.fullName}
                            </p>
                            <p className="truncate font-mono text-[11px] text-slate-500">
                              {ROLE_IDENTIFIER_META[acc.role].identifierLabel}: {acc.identifier}
                            </p>
                          </div>
                          <span className="ml-3 shrink-0 text-xs font-medium text-blue-700 whitespace-nowrap">
                            Sign In
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">
            Authorization verified server-side · Ready for Spring Security REST endpoints
          </p>
        </div>
      </div>
    </div>
  );
}
