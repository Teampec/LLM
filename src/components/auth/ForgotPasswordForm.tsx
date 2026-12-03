import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, BadgeCheck, CheckCircle2, Mail } from 'lucide-react';
import { authService } from '../../services/authService';
import { ApiError } from '../../services/httpClient';
import type { UserRole } from '../../shared/types';
import {
  ROLE_IDENTIFIER_META,
  validateForgotPasswordForm,
  type ForgotPasswordFormErrors,
} from '../../utils/authValidation';

interface ForgotPasswordFormProps {
  initialRole: UserRole;
  initialIdentifier?: string;
  onBackToLogin: () => void;
}

const PORTAL_ROLES: UserRole[] = ['HOD', 'FACULTY', 'STUDENT'];

export function ForgotPasswordForm({
  initialRole,
  initialIdentifier = '',
  onBackToLogin,
}: ForgotPasswordFormProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<ForgotPasswordFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    referenceId: string;
    message: string;
  } | null>(null);

  const meta = ROLE_IDENTIFIER_META[role];

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setErrors({});
    setServerError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);

    const validation = validateForgotPasswordForm(role, identifier, email);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const response = await authService.requestPasswordReset({
        role,
        identifier: identifier.trim(),
        email: email.trim(),
      });
      setSubmittedResult({
        referenceId: response.referenceId,
        message: response.message,
      });
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : 'Unable to submit password recovery request. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="space-y-5">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-900">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <h3 className="text-sm font-semibold">Password Reset Request Logged</h3>
              <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                {submittedResult.message}
              </p>
              <p className="mt-2 font-mono text-xs font-semibold text-emerald-900">
                Reference ID: {submittedResult.referenceId}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToLogin}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={onBackToLogin}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </button>
        <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900">
          Reset Portal Password
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Select your portal role and verify your institutional identifier and email address.
        </p>
      </div>

      {/* Role Selector */}
      <div
        role="tablist"
        aria-label="Select portal role for password reset"
        className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
      >
        {PORTAL_ROLES.map((itemRole) => {
          const active = role === itemRole;
          return (
            <button
              key={itemRole}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleRoleChange(itemRole)}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {ROLE_IDENTIFIER_META[itemRole].portalTitle}
            </button>
          );
        })}
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="reset-identifier" className="block text-sm font-medium text-slate-800">
            {meta.identifierLabel}
          </label>
          <div className="relative mt-1.5">
            <BadgeCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reset-identifier"
              name="identifier"
              type="text"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (errors.identifier) setErrors((prev) => ({ ...prev, identifier: undefined }));
              }}
              placeholder={meta.identifierPlaceholder}
              aria-invalid={Boolean(errors.identifier)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.identifier
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
              }`}
            />
          </div>
          {errors.identifier && (
            <p className="mt-1.5 text-xs text-red-700">{errors.identifier}</p>
          )}
        </div>

        <div>
          <label htmlFor="reset-email" className="block text-sm font-medium text-slate-800">
            Registered Institutional Email
          </label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reset-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="name@cse.edu"
              aria-invalid={Boolean(errors.email)}
              className={`h-10 w-full rounded-lg border bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.email
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                  : 'border-slate-300 focus:border-blue-700 focus:ring-blue-100'
              }`}
            />
          </div>
          {errors.email && <p className="mt-1.5 text-xs text-red-700">{errors.email}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-10 w-full items-center justify-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Submitting Recovery Request...' : 'Request Password Reset'}
        </button>
      </form>
    </div>
  );
}
