import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CalendarRange } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, cmsApi } from '../../services/api';
import type { HodDashboardPayload } from '../../shared/types';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function HodDashboard() {
  const { token, navigate } = useAuth();
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [data, setData] = useState<HodDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(
    async (termId?: string) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await cmsApi.getHodDashboard(token, termId || undefined);
        setData(res);
        if (!termId) setSelectedTermId(res.activeTerm.id);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load HOD department dashboard.',
        );
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadDashboard(selectedTermId || undefined);
  }, [loadDashboard, selectedTermId]);

  if (loading && !data) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadDashboard(selectedTermId)} />;
  }

  if (!data) {
    return (
      <EmptyState
        title="No department metrics available"
        description="Department metrics for Computer Science & Engineering have not been initialized."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Portal Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 xl:flex-row xl:items-end">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            HOD Portal · Department of {data.department.name} ({data.department.code})
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Department Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Governance snapshot across enrolled batches, faculty load, and historical term records.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
            <label htmlFor="hod-term-select" className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
              Academic Record:
            </label>
            <select
              id="hod-term-select"
              value={selectedTermId || data.activeTerm.id}
              onChange={(e) => setSelectedTermId(e.target.value)}
              className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-700 focus:outline-none sm:flex-initial sm:max-w-[260px]"
            >
              {data.availableTerms.map((term) => (
                <option key={term.id} value={term.id}>
                  AY {term.academicYear} · {term.semesterName} ({term.status})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => navigate('/hod/academic-management')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <CalendarRange className="h-3.5 w-3.5" />
            Manage Terms
          </button>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <section aria-label="Department key performance indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((kpi) => (
          <div
            key={kpi.id}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900">
              {kpi.value}
            </p>
            <p
              className={`mt-2 text-xs ${
                kpi.statusTone === 'warning'
                  ? 'font-medium text-amber-700'
                  : kpi.statusTone === 'nominal'
                    ? 'text-emerald-700'
                    : 'text-slate-500'
              }`}
            >
              {kpi.context}
            </p>
          </div>
        ))}
      </section>

      {/* Main Analytics + Governance Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Cohort Attendance & Assessment Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Cohort Attendance &amp; Internal Performance
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {data.activeTerm.academicYear} · {data.activeTerm.semesterName}
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">
              Target Attendance: 75%
            </span>
          </div>

          <div className="mt-5 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.cohortAttendanceChart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="cohort" tick={{ fontSize: 12, fill: '#475569' }} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="attendancePct" name="Attendance %" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgScore" name="Mean Score %" fill="#64748b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Pending Governance Approvals */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pending Governance Actions
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Items awaiting Head of Department verification
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/hod/results')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Results Queue
            </button>
          </div>

          {data.pendingApprovals.length === 0 ? (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-800">No pending approvals</p>
              <p className="mt-1 text-xs text-slate-500">
                Historical archived terms are locked and require no active sign-off.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.pendingApprovals.map((item) => (
                <li key={item.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">
                        {item.category} · {item.dueLabel}
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Submitted by {item.submittedBy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          item.category === 'Subject Management'
                            ? '/hod/subject-management'
                            : item.category === 'Attendance Oversight'
                              ? '/hod/attendance'
                              : '/hod/results',
                        )
                      }
                      aria-label={`Inspect ${item.title}`}
                      className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-blue-700"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Faculty Allocation Summary Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Faculty Allocation &amp; Instructional Load
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Department of Computer Science &amp; Engineering · Placeholder summary
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/hod/subject-management')}
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            Open Subject Management
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Faculty ID</th>
                <th className="px-4 py-3">Instructor</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3 text-right">Subjects</th>
                <th className="px-4 py-3 text-right">Weekly Hours</th>
                <th className="px-4 py-3 text-right">Class Attendance</th>
                <th className="px-6 py-3">Load Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.facultyWorkload.map((row) => (
                <tr key={row.facultyCode} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3 font-mono text-xs text-slate-600 tabular-nums">
                    {row.facultyCode}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{row.designation}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                    {row.subjectsAssigned}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                    {row.weeklyHours}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                    {row.avgClassAttendance.toFixed(1)}%
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`text-xs font-medium ${
                        row.status === 'High Load' ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
