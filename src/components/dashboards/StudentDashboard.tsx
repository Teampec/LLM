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
import { Award, Code2, FileText, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { StudentDashboardFullPayload } from '../../shared/studentTypes';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function StudentDashboard() {
  const { token, navigate } = useAuth();
  const [data, setData] = useState<StudentDashboardFullPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getDashboard(token);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load Student dashboard.');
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
        title="No enrolled courses found"
        description="Your semester course registrations will appear here once finalized by your department."
      />
    );
  }

  const { studentIdentity } = data;

  return (
    <div className="space-y-6">
      {/* Portal Header with Official Student Academic Identity */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Student Portal · {studentIdentity.registerNumber} · {studentIdentity.departmentName} (
            {studentIdentity.departmentCode})
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            {studentIdentity.studentName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {studentIdentity.batchName} · {studentIdentity.yearLabel} ·{' '}
            {studentIdentity.sectionName} · {studentIdentity.semesterLabel} (
            {data.activeTerm.academicYear})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/leaderboard')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Trophy className="h-3.5 w-3.5" />
            Leaderboard
          </button>
          <button
            type="button"
            onClick={() => navigate('/student/exercises')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Code2 className="h-3.5 w-3.5" />
            Enter Exercise Code
          </button>
        </div>
      </div>

      {/* Institutional Academic Record Strip */}
      <section
        aria-label="Official academic summary"
        className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3 lg:grid-cols-6"
      >
        <div>
          <p className="text-[11px] font-medium text-slate-500">Register Number</p>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
            {studentIdentity.registerNumber}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Department</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{studentIdentity.departmentCode}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Academic Batch</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{studentIdentity.batchName}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Current Year</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{studentIdentity.yearLabel}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Section</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{studentIdentity.sectionName}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Cumulative GPA</p>
          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-blue-700">
            {studentIdentity.cgpa.toFixed(2)} · {studentIdentity.creditsEarned} Cr
          </p>
        </div>
      </section>

      {/* 4-Column KPI Row: Total Subjects, Attendance %, Upcoming Exams, Pending Assignments */}
      <section
        aria-label="Student academic indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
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

      {/* Chart + Action Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Subject Attendance &amp; Internal Performance
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Current semester breakdown across your registered {studentIdentity.departmentCode} subjects
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/student/subjects')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              View Subjects
            </button>
          </div>

          <div className="mt-5 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.subjectPerformanceChart}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="subjectCode"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar
                  dataKey="attendancePct"
                  name="Attendance %"
                  fill="#1d4ed8"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="internalScorePct"
                  name="Internal Score %"
                  fill="#64748b"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="space-y-6 lg:col-span-5">
          {/* Upcoming Examinations */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Upcoming Examinations</h2>
              <button
                type="button"
                onClick={() => navigate('/student/exercises')}
                className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                Open Exercises
              </button>
            </div>
            {data.upcomingExaminations.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No upcoming published coding examinations.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.upcomingExaminations.map((exam) => (
                  <li key={exam.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-blue-700">
                        {exam.exerciseCode} · {exam.subjectCode}
                      </span>
                      <span className="text-slate-500 tabular-nums">{exam.scheduledFor}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-slate-900">{exam.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      {exam.durationMinutes} mins · Attempts: {exam.attemptsUsed}/{exam.attemptLimit}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Pending Assignments */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-slate-500" />
                <h2 className="text-sm font-semibold text-slate-900">Pending Assignments</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/student/assignments')}
                className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                View All
              </button>
            </div>
            {data.pendingAssignments.length === 0 ? (
              <p className="mt-3 text-xs text-emerald-700 font-medium">
                All active assignments have been submitted.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.pendingAssignments.map((asg) => (
                  <li key={asg.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-700">{asg.subjectCode}</span>
                      <span className="font-medium text-amber-700 tabular-nums">Due {asg.deadline}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-slate-900">{asg.title}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Results */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Award className="h-4 w-4 text-blue-700" />
                <h2 className="text-sm font-semibold text-slate-900">Recent Published Results</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/student/results')}
                className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                Full Results
              </button>
            </div>
            {data.recentResults.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No examination results have been published yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.recentResults.map((res) => (
                  <li key={res.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{res.title}</p>
                      <p className="text-xs text-slate-500">
                        {res.subjectCode} · {res.executionStatus}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-emerald-700">
                      {res.scoreLabel}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Enrolled Courses Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Enrolled Subjects</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Minimum 75.0% classroom attendance required per subject for examination eligibility
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/student/attendance')}
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            Attendance Register
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Code</th>
                <th className="px-4 py-3">Subject Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Faculty</th>
                <th className="px-4 py-3 text-right">Credits</th>
                <th className="px-4 py-3 text-right">Attendance</th>
                <th className="px-6 py-3">Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.enrolledCourses.map((course) => (
                <tr key={course.subjectId} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-800">
                    {course.code}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {course.title}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{course.type}</td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                    {course.facultyName}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                    {course.credits.toFixed(1)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                    {course.attendancePct.toFixed(1)}%
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`text-xs font-medium ${
                        course.attendanceStatus === 'Watchlist'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {course.attendanceStatus}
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
