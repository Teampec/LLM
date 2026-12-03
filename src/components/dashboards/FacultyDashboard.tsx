import { useCallback, useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ClipboardCheck, Code2, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { facultyService } from '../../services/facultyService';
import type { FacultyDashboardFullPayload } from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function FacultyDashboard() {
  const { token, user, navigate } = useAuth();
  const [data, setData] = useState<FacultyDashboardFullPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await facultyService.getDashboard(token);
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load Faculty dashboard.',
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadDashboard()} />;
  }

  if (!data) {
    return (
      <EmptyState
        title="No assigned subjects found"
        description="Contact your Head of Department to allocate courses and sections for this semester."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Faculty Portal · {user?.departmentName} ({user?.employeeOrRollCode})
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Faculty Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assigned subjects, sections, upcoming examinations, pending evaluations, and student
            activity for {data.activeTerm.semesterName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/faculty/attendance')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Mark Attendance
          </button>
          <button
            type="button"
            onClick={() => navigate('/faculty/exercises')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Code2 className="h-3.5 w-3.5" />
            Manage Exercises
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary */}
      <section aria-label="Faculty teaching summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.kpis.map((kpi) => (
          <div key={kpi.id} className="rounded-xl border border-slate-200 bg-white p-5">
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

      {/* Attendance Summary Chart + Upcoming Examinations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Attendance &amp; Submission Summary
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {data.attendanceSummary.overallPct.toFixed(1)}% mean attendance ·{' '}
                {data.attendanceSummary.totalSessionsConducted} recent registers logged
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/faculty/attendance')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Open Attendance
            </button>
          </div>

          <div className="mt-5 h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data.attendanceSummary.weeklyTrend}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis domain={[60, 100]} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Line
                  type="monotone"
                  dataKey="attendancePct"
                  name="Attendance %"
                  stroke="#1d4ed8"
                  strokeWidth={2.2}
                  dot={{ r: 3.5 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="submissionRatePct"
                  name="Submission Rate %"
                  stroke="#0f766e"
                  strokeWidth={2.2}
                  dot={{ r: 3.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Upcoming Examinations</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Published and scheduled coding exercises
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/faculty/exercises')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              View All
            </button>
          </div>

          {data.upcomingExaminations.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">No upcoming programming examinations scheduled.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.upcomingExaminations.map((exam) => (
                <li key={exam.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono">
                      {exam.subjectCode} · {exam.exerciseCode}
                    </span>
                    <span
                      className={`font-medium ${
                        exam.status === 'Published' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {exam.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{exam.title}</p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {exam.targetSummary} · {exam.durationMinutes} mins · {exam.scheduledFor}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-700">Assigned Sections</h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {data.assignedSections.map((sec) => (
                <button
                  key={sec.sectionId}
                  type="button"
                  onClick={() => navigate('/faculty/students')}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <p className="text-xs font-semibold text-slate-900">
                    {sec.yearLabel} · {sec.sectionName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    {sec.studentCount} students · Room {sec.roomNumber}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Pending Assignments & Recent Student Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Pending Assignments</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Coursework submissions awaiting grading review
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/faculty/assignments')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Open Assignments
            </button>
          </div>

          <ul className="mt-4 divide-y divide-slate-100">
            {data.pendingAssignments.map((asg) => (
              <li key={asg.id} className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono">{asg.subjectCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{asg.sectionLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Due {asg.dueDate}</span>
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-slate-900">{asg.title}</p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-xs font-semibold text-amber-700">
                    {asg.pendingEvaluationCount} to grade
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {asg.submittedCount}/{asg.totalStudents} uploaded
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Student Activity</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Latest submissions across your assigned cohorts
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/faculty/results')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Review Submissions
            </button>
          </div>

          <ul className="mt-4 divide-y divide-slate-100">
            {data.recentStudentActivity.map((item) => (
              <li key={item.id} className="py-3 first:pt-1 last:pb-1">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    <span className="font-mono text-slate-700">{item.registerNumber}</span> ·{' '}
                    {item.studentName} · {item.sectionLabel}
                  </span>
                  <time dateTime={item.timestamp} className="shrink-0 tabular-nums">
                    {new Date(item.timestamp).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                </div>
                <p className="mt-1 text-sm text-slate-800">{item.description}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Assigned Subjects & Section Allocations Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Assigned Subjects &amp; Sections</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              AY {data.activeTerm.academicYear} · {data.activeTerm.semesterName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/faculty/subjects')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            Manage Subjects &amp; Requests
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Subject</th>
                <th className="px-4 py-3">Section</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3 text-right">Students</th>
                <th className="px-6 py-3 text-right">Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.assignedSubjects.map((alloc) => (
                <tr key={alloc.allocationKey} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3 whitespace-nowrap">
                    <span className="font-mono text-xs font-semibold text-slate-700">
                      {alloc.subjectCode}
                    </span>{' '}
                    <span className="font-medium text-slate-900">{alloc.subjectTitle}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    {alloc.yearLabel} · {alloc.sectionName}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {alloc.scheduleLabel}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                    {alloc.enrolledCount}
                  </td>
                  <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-800">
                    {alloc.avgAttendancePct.toFixed(1)}%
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
