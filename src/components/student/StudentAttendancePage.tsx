import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { AttendanceMarkStatus } from '../../shared/facultyTypes';
import type { StudentAttendancePayload } from '../../shared/studentTypes';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

const STATUS_FILTERS: Array<'ALL' | AttendanceMarkStatus> = [
  'ALL',
  'Present',
  'Absent',
  'Late',
  'OD',
  'Leave',
];

const STATUS_TONE: Record<AttendanceMarkStatus, string> = {
  Present: 'text-emerald-700',
  Absent: 'text-red-700',
  Late: 'text-amber-700',
  OD: 'text-blue-700',
  Leave: 'text-slate-600',
};

export function StudentAttendancePage() {
  const { token } = useAuth();
  const [payload, setPayload] = useState<StudentAttendancePayload | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceMarkStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAttendance = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getAttendance(token);
      setPayload(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load attendance records.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  if (loading && !payload) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadAttendance()} />;
  }

  if (!payload) {
    return (
      <EmptyState
        title="No attendance records found"
        description="Official classroom attendance logs for your registered subjects will appear here."
      />
    );
  }

  const filteredRecords = payload.records.filter((rec) => {
    if (subjectFilter !== 'ALL' && rec.subjectCode !== subjectFilter) return false;
    if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Official Classroom Attendance · Minimum Requirement {payload.minimumRequiredPct.toFixed(1)}%
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            My Attendance Record
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Subject-wise percentages and verified session attendance across Present, Absent, Late, OD, and Leave marks.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-slate-500">Overall Attendance</p>
          <p
            className={`font-mono text-lg font-bold tabular-nums ${
              payload.eligibilityStatus === 'Eligible' ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {payload.overallPct.toFixed(1)}% · {payload.eligibilityStatus}
          </p>
        </div>
      </div>

      {/* 5-Status Summary Cards */}
      <section aria-label="Attendance status counts" className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Present</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-emerald-700">
            {payload.counts.present}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Absent</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-red-700">
            {payload.counts.absent}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Late</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-amber-700">
            {payload.counts.late}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">On-Duty (OD)</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-blue-700">
            {payload.counts.od}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Leave</p>
          <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-700">
            {payload.counts.leave}
          </p>
        </div>
      </section>

      {/* Subject-Wise Attendance Breakdown */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Subject-Wise Attendance</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Present, Late, and approved On-Duty (OD) sessions count toward attendance eligibility.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Subject</th>
                <th className="px-4 py-3">Faculty</th>
                <th className="px-4 py-3 text-right">Sessions</th>
                <th className="px-4 py-3 text-right">Present</th>
                <th className="px-4 py-3 text-right">Absent</th>
                <th className="px-4 py-3 text-right">Late / OD / Leave</th>
                <th className="px-4 py-3 text-right">Attendance %</th>
                <th className="px-6 py-3">Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payload.subjectSummaries.map((sub) => (
                <tr key={sub.subjectId} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3.5">
                    <span className="font-mono text-xs font-semibold text-blue-700">
                      {sub.subjectCode}
                    </span>
                    <p className="font-medium text-slate-900">{sub.subjectTitle}</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                    {sub.facultyName}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                    {sub.totalSessions}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-emerald-700">
                    {sub.presentCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-red-700">
                    {sub.absentCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-600">
                    {sub.lateCount} / {sub.odCount} / {sub.leaveCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {sub.attendancePct.toFixed(1)}%
                  </td>
                  <td className="px-6 py-3.5">
                    <span
                      className={`text-xs font-semibold ${
                        sub.standing === 'Watchlist' ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {sub.standing}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Session-by-Session Classroom Log */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">Official Session Log</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter attendance by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
            >
              <option value="ALL">All Subjects</option>
              {payload.subjectSummaries.map((s) => (
                <option key={s.subjectId} value={s.subjectCode}>
                  {s.subjectCode} · {s.subjectTitle}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter attendance by mark status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AttendanceMarkStatus)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
            >
              {STATUS_FILTERS.map((st) => (
                <option key={st} value={st}>
                  {st === 'ALL' ? 'All Marks' : st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No classroom attendance records match the active subject or status filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Date</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Lecture Topic</th>
                  <th className="px-4 py-3">Marked By</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {rec.date}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-blue-700">
                        {rec.subjectCode}
                      </span>
                      <span className="ml-2 text-slate-700">{rec.subjectTitle}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{rec.topic}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {rec.facultyName}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold ${STATUS_TONE[rec.status]}`}>
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500">{rec.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
