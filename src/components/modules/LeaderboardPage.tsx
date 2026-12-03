import { useCallback, useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type { LeaderboardPayload } from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function LeaderboardPage() {
  const { token, user } = useAuth();
  const [payload, setPayload] = useState<LeaderboardPayload | null>(null);
  const [subjectCode, setSubjectCode] = useState<string>('ALL');
  const [sectionId, setSectionId] = useState<string>('ALL');
  const [exerciseId, setExerciseId] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await facultyService.getLeaderboard(token, {
        subjectCode,
        sectionId,
        exerciseId,
      });
      setPayload(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load leaderboard rankings.');
    } finally {
      setLoading(false);
    }
  }, [exerciseId, sectionId, subjectCode, token]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  if (loading && !payload) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadLeaderboard()} />;
  }

  const standing = payload?.currentUserStanding;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {payload?.scopeLabel ?? 'Coding Standings'} · Evaluated Exercise Performance
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Leaderboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ranked programming examination standings filtered by subject, section, and examination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by subject"
            value={subjectCode}
            onChange={(e) => {
              setSubjectCode(e.target.value);
              setExerciseId('ALL');
            }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Authorized Subjects</option>
            {payload?.availableSubjects.map((sub) => (
              <option key={sub.code} value={sub.code}>
                {sub.code} · {sub.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by section"
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Authorized Sections</option>
            {payload?.availableSections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by examination"
            value={exerciseId}
            onChange={(e) => setExerciseId(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Examinations</option>
            {payload?.availableExercises.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.exerciseCode} · {ex.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Student Personal Standing Strip */}
      {user?.role === 'STUDENT' && standing && (
        <section
          aria-label="Your leaderboard standing"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Your Rank</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-blue-700">
              {standing.hiddenByVisibility
                ? 'Hidden'
                : standing.rank !== null
                  ? `#${standing.rank}`
                  : 'Unranked'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {standing.hiddenByVisibility
                ? 'Faculty disabled leaderboard rank visibility for this exam'
                : 'Based on permitted evaluation records'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Your Score</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
              {standing.hiddenByVisibility
                ? '—'
                : `${standing.totalPoints}/${standing.maxPoints}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">Cumulative marks in current filter</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Accuracy</p>
            <p className="mt-1.5 font-display text-2xl font-bold tabular-nums text-emerald-700">
              {standing.hiddenByVisibility ? '—' : `${standing.accuracyPct.toFixed(1)}%`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Register No. {user.employeeOrRollCode}
            </p>
          </div>
        </section>
      )}

      {!payload || payload.entries.length === 0 ? (
        <EmptyState
          title="No leaderboard entries match these filters"
          description="Try clearing the subject, section, or examination filter to view permitted cohort standings."
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-blue-700" />
              <h2 className="text-base font-semibold text-slate-900">Cohort Rankings</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {payload.entries.length} ranked student(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Rank</th>
                  <th className="px-4 py-3">Register No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3 text-right">Solved</th>
                  <th className="px-4 py-3 text-right">Accuracy</th>
                  <th className="px-4 py-3 text-right">Points</th>
                  <th className="px-6 py-3 text-right">Consistency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payload.entries.map((entry) => {
                  const isSelf =
                    user?.role === 'STUDENT' &&
                    entry.registerNumber.toUpperCase() === user.employeeOrRollCode.toUpperCase();
                  return (
                    <tr
                      key={entry.studentId}
                      className={isSelf ? 'bg-blue-50/60' : 'hover:bg-slate-50/60'}
                    >
                      <td className="px-6 py-3.5 font-mono text-sm font-bold tabular-nums text-slate-900">
                        #{entry.rank}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {entry.registerNumber}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                        {entry.studentName}
                        {isSelf && (
                          <span className="ml-2 text-xs font-semibold text-blue-700">· You</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                        {entry.sectionLabel}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {entry.exercisesSolved}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                        {entry.accuracyPct.toFixed(1)}%
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-blue-700">
                        {entry.totalPoints}/{entry.maxPoints}
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-600">
                        {entry.streakCount}w
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
