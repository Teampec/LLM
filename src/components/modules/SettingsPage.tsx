import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/api';
import { ROLE_LABELS } from '../../shared/navigation';
import { ErrorState, SuccessBanner } from '../common/StateViews';

export function SettingsPage() {
  const { user, dataSourceNotice, updateProfileSettings } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [emailDigest, setEmailDigest] = useState(user?.preferences.emailDigest ?? true);
  const [examReminders, setExamReminders] = useState(user?.preferences.examReminders ?? true);
  const [attendanceAlerts, setAttendanceAlerts] = useState(
    user?.preferences.attendanceAlerts ?? true,
  );
  const [compactTables, setCompactTables] = useState(user?.preferences.compactTables ?? false);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!user) return null;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavedMessage(null);
    setErrorMessage(null);

    if (fullName.trim().length < 2) {
      setErrorMessage('Display name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      await updateProfileSettings({
        fullName: fullName.trim(),
        preferences: {
          emailDigest,
          examReminders,
          attendanceAlerts,
          compactTables,
        },
      });
      setSavedMessage('Account and notification preferences saved for this session.');
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Unable to save settings.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">System · Account Configuration</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile identity, portal alert preferences, and inspect institutional scope.
        </p>
      </div>

      {savedMessage && (
        <SuccessBanner message={savedMessage} onDismiss={() => setSavedMessage(null)} />
      )}
      {errorMessage && <ErrorState title="Save failed" message={errorMessage} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 space-y-5"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Profile &amp; Preferences</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Updates synchronize with the active server session.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-name" className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="settings-email" className="block text-xs font-semibold text-slate-700">
                Institutional Email
              </label>
              <input
                id="settings-email"
                type="email"
                value={user.email}
                disabled
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500">
              Notification &amp; Display Controls
            </h3>

            {[
              {
                id: 'pref-digest',
                label: 'Daily academic digest summary',
                checked: emailDigest,
                onChange: setEmailDigest,
              },
              {
                id: 'pref-exams',
                label: 'Programming examination schedule reminders',
                checked: examReminders,
                onChange: setExamReminders,
              },
              {
                id: 'pref-attendance',
                label: 'Attendance threshold alerts (below 75%)',
                checked: attendanceAlerts,
                onChange: setAttendanceAlerts,
              },
              {
                id: 'pref-compact',
                label: 'Prefer compact table row density',
                checked: compactTables,
                onChange: setCompactTables,
              },
            ].map((pref) => (
              <label
                key={pref.id}
                htmlFor={pref.id}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50/70"
              >
                <span className="text-sm text-slate-800">{pref.label}</span>
                <input
                  id={pref.id}
                  type="checkbox"
                  checked={pref.checked}
                  onChange={(e) => pref.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>

        {/* Institutional & Architecture Scope Card */}
        <aside className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Institutional &amp; Role Scope
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Assigned server-side permissions and database tenant identifiers
            </p>
          </div>

          <dl className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Assigned Role</dt>
              <dd className="font-semibold text-slate-900">{ROLE_LABELS[user.role]}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Institution</dt>
              <dd className="text-right font-medium text-slate-900">{user.collegeName}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Department</dt>
              <dd className="text-right font-medium text-slate-900">
                {user.departmentName} ({user.departmentCode})
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Member Identifier</dt>
              <dd className="font-mono text-xs text-slate-800">{user.employeeOrRollCode}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">Multi-Dept Schema</dt>
              <dd className="text-xs font-medium text-emerald-700">Ready (Single Dept Active)</dd>
            </div>
          </dl>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-slate-800">Environment Notice</p>
            <p className="mt-1">{dataSourceNotice}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
