import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Lock, Shield, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { StudentProfilePayload } from '../../shared/studentTypes';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function StudentProfilePage() {
  const { token, navigate } = useAuth();
  const [payload, setPayload] = useState<StudentProfilePayload | null>(null);
  const [phone, setPhone] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getProfile(token);
      setPayload(res);
      setPhone(res.personalInfo.phone);
      setGuardianPhone(res.personalInfo.guardianPhone);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load student profile.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const updated = await studentService.updateContactProfile(token, {
        phone,
        guardianPhone,
      });
      setPayload(updated);
      setPhone(updated.personalInfo.phone);
      setGuardianPhone(updated.personalInfo.guardianPhone);
      setSaveMessage('Emergency and contact phone numbers updated.');
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Unable to update contact numbers.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !payload) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadProfile()} />;
  }

  if (!payload) {
    return (
      <EmptyState
        title="Profile unavailable"
        description="Student institutional profile details could not be retrieved."
      />
    );
  }

  const { personalInfo, academicInfo, accountInfo } = payload;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Student Record · {academicInfo.registerNumber} · {academicInfo.departmentName}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            My Student Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Personal contact details, verified register number, official academic cohort assignment, and portal account info.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          Notification Preferences
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Official Academic Information (Immutable Institutional Record) */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Official Academic Information
                </h2>
                <p className="text-xs text-slate-500">
                  Verified by HOD Administration · Read-only for student accounts
                </p>
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Register Number</dt>
              <dd className="mt-1 font-mono text-sm font-bold text-slate-900">
                {academicInfo.registerNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Institution</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {academicInfo.collegeName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Department</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {academicInfo.departmentName} ({academicInfo.departmentCode})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Academic Batch</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">{academicInfo.batchName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Current Year &amp; Semester</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {academicInfo.yearLabel} · {academicInfo.semesterLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Official Section</dt>
              <dd className="mt-1 text-sm font-semibold text-blue-700">
                {academicInfo.sectionName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Cumulative GPA &amp; Credits</dt>
              <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900">
                {academicInfo.cgpa.toFixed(2)} CGPA · {academicInfo.creditsEarned} Credits Earned
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Admission &amp; Enrollment Date</dt>
              <dd className="mt-1 text-sm text-slate-700">
                {academicInfo.admissionMode} · {academicInfo.enrolledOn}
              </dd>
            </div>
          </dl>

          <p className="mt-5 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Official Register Number, Academic Year, Batch, and Section assignments cannot be modified from the Student Portal. Contact the Department HOD Office for official transfers.
          </p>
        </section>

        {/* Personal Contact & Account Information */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <User className="h-4 w-4 text-blue-700" />
              <h2 className="text-base font-semibold text-slate-900">Personal Information</h2>
            </div>

            <form onSubmit={(e) => void handleSaveContacts(e)} className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Full Name</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {personalInfo.fullName}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Institutional Email</p>
                <p className="mt-0.5 font-mono text-xs text-slate-800">{personalInfo.email}</p>
              </div>
              <div>
                <label
                  htmlFor="stu-phone"
                  className="block text-xs font-medium text-slate-700"
                >
                  Student Contact Phone
                </label>
                <input
                  id="stu-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="stu-guardian-phone"
                  className="block text-xs font-medium text-slate-700"
                >
                  Parent / Guardian Emergency Phone
                </label>
                <input
                  id="stu-guardian-phone"
                  type="text"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900"
                />
              </div>

              {saveError && <p className="text-xs font-medium text-red-600">{saveError}</p>}
              {saveMessage && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {saveMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="h-9 w-full rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? 'Saving Contacts...' : 'Save Contact Numbers'}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Shield className="h-4 w-4 text-slate-700" />
              <h2 className="text-base font-semibold text-slate-900">Account Information</h2>
            </div>

            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Account Status</dt>
                <dd className="font-semibold text-emerald-700">{personalInfo.status}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Portal Role</dt>
                <dd className="font-mono font-semibold text-slate-900">{accountInfo.role}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Directory ID</dt>
                <dd className="font-mono text-slate-700">{accountInfo.userId}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Academic Program</dt>
                <dd className="text-right text-slate-800">{accountInfo.designation}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
