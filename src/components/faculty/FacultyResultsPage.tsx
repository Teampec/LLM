import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type {
  ExerciseSubmissionRecord,
  FacultyExerciseResultSummary,
  ResultPublicationMode,
} from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

export function FacultyResultsPage() {
  const { token } = useAuth();
  const [results, setResults] = useState<FacultyExerciseResultSummary[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [inspectedSubmission, setInspectedSubmission] = useState<ExerciseSubmissionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const loadResults = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await facultyService.getResults(token);
      setResults(res.results);
      if (res.results.length > 0 && !selectedExerciseId) {
        setSelectedExerciseId(res.results[0].exercise.id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load evaluation results.');
    } finally {
      setLoading(false);
    }
  }, [selectedExerciseId, token]);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  const activeSummary = useMemo(
    () => results.find((r) => r.exercise.id === selectedExerciseId) ?? results[0] ?? null,
    [results, selectedExerciseId],
  );

  const activePublicationMode: ResultPublicationMode =
    activeSummary?.exercise.resultPublicationMode ??
    (activeSummary?.visibility.showTestCaseBreakdown ? 'total_with_breakdown' : 'total_only');

  const handlePublicationModeChange = async (mode: ResultPublicationMode) => {
    if (!token || !activeSummary) return;
    setUpdating(true);
    setError(null);
    try {
      const res = await facultyService.updateResultConfig(token, activeSummary.exercise.id, {
        resultPublicationMode: mode,
      });
      setResults((prev) =>
        prev.map((item) => (item.exercise.id === res.result.exercise.id ? res.result : item)),
      );
      setBanner(
        mode === 'total_only'
          ? `Updated ${activeSummary.exercise.exerciseCode} to publish Total Marks Only.`
          : `Updated ${activeSummary.exercise.exerciseCode} to publish Total Marks + Test-Case Performance.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update result publication mode.');
    } finally {
      setUpdating(false);
    }
  };

  const handleLeaderboardToggle = async (nextVal: boolean) => {
    if (!token || !activeSummary) return;
    setUpdating(true);
    setError(null);
    try {
      const res = await facultyService.updateResultConfig(token, activeSummary.exercise.id, {
        visibility: { showRankOnLeaderboard: nextVal },
      });
      setResults((prev) =>
        prev.map((item) => (item.exercise.id === res.result.exercise.id ? res.result : item)),
      );
      setBanner(`Updated leaderboard visibility for ${activeSummary.exercise.exerciseCode}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update visibility settings.');
    } finally {
      setUpdating(false);
    }
  };

  const handlePublishToggle = async (publish: boolean) => {
    if (!token || !activeSummary) return;
    setUpdating(true);
    setError(null);
    try {
      const res = await facultyService.updateResultConfig(token, activeSummary.exercise.id, {
        publishedToStudents: publish,
      });
      setResults((prev) =>
        prev.map((item) => (item.exercise.id === res.result.exercise.id ? res.result : item)),
      );
      setBanner(
        publish
          ? `Published results for ${activeSummary.exercise.exerciseCode} to authorized students.`
          : `Unpublished results for ${activeSummary.exercise.exerciseCode}.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update publication status.');
    } finally {
      setUpdating(false);
    }
  };

  if (loading && results.length === 0) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadResults()} />;
  }

  if (!activeSummary) {
    return (
      <EmptyState
        title="No examination results available"
        description="Results will appear once programming exercises receive student submissions."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Assessment Evaluation · Assigned Cohorts Only
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Results &amp; Publication Policy
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect per-question test-case verdicts, choose whether students see total marks only or full test-case performance, and publish grades.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select programming exercise"
            value={activeSummary.exercise.id}
            onChange={(e) => {
              setSelectedExerciseId(e.target.value);
              setInspectedSubmission(null);
            }}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            {results.map((r) => (
              <option key={r.exercise.id} value={r.exercise.id}>
                {r.exercise.exerciseCode} · {r.exercise.title}
              </option>
            ))}
          </select>

          {activeSummary.publishedToStudents ? (
            <button
              type="button"
              disabled={updating}
              onClick={() => void handlePublishToggle(false)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <EyeOff className="h-3.5 w-3.5" />
              Unpublish Results
            </button>
          ) : (
            <button
              type="button"
              disabled={updating}
              onClick={() => void handlePublishToggle(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Publish Results
            </button>
          )}
        </div>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}

      {/* Publication Mode & Visibility Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <p className="font-mono text-xs text-slate-500">
              {activeSummary.exercise.subjectCode} · {activeSummary.exercise.exerciseCode}
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-slate-900">
              {activeSummary.exercise.title}
            </h2>
          </div>
          <span
            className={`text-xs font-semibold ${
              activeSummary.publishedToStudents ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {activeSummary.publishedToStudents
              ? 'Published to Students'
              : 'Hidden Until Published'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
              activePublicationMode === 'total_only'
                ? 'border-blue-700 bg-blue-50/50'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="result-publication-mode"
              disabled={updating}
              checked={activePublicationMode === 'total_only'}
              onChange={() => void handlePublicationModeChange('total_only')}
              className="mt-0.5 h-4 w-4 border-slate-300 text-blue-700"
            />
            <div>
              <p className="text-xs font-semibold text-slate-900">1. Total Marks Only</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Students see only their overall marks and percentage after publication; per-question test counts remain concealed.
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
              activePublicationMode === 'total_with_breakdown'
                ? 'border-blue-700 bg-blue-50/50'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="result-publication-mode"
              disabled={updating}
              checked={activePublicationMode === 'total_with_breakdown'}
              onChange={() => void handlePublicationModeChange('total_with_breakdown')}
              className="mt-0.5 h-4 w-4 border-slate-300 text-blue-700"
            />
            <div>
              <p className="text-xs font-semibold text-slate-900">
                2. Total Marks + Test-Case Performance
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Expose total marks, passed/total test-case counts, and question verdicts without revealing hidden test inputs.
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 p-3.5 hover:bg-slate-50">
            <input
              type="checkbox"
              disabled={updating}
              checked={activeSummary.visibility.showRankOnLeaderboard}
              onChange={(e) => void handleLeaderboardToggle(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <div>
              <p className="text-xs font-semibold text-slate-900">Include on Leaderboard</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Include evaluated scores in authorized department section standings.
              </p>
            </div>
          </label>
        </div>
      </section>

      {/* Submissions & Evaluation Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Student Submissions &amp; Marks</h2>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {activeSummary.submissions.length} evaluated submission(s) recorded
          </p>
        </div>

        {activeSummary.submissions.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No student submissions recorded for this exercise yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Register No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3 text-right">Attempt</th>
                  <th className="px-4 py-3">Languages</th>
                  <th className="px-4 py-3 text-right">Test Cases</th>
                  <th className="px-4 py-3 text-right">Marks</th>
                  <th className="px-4 py-3">Verdict</th>
                  <th className="px-6 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeSummary.submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {sub.registerNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      <p>{sub.studentName}</p>
                      <p className="text-[11px] font-normal text-slate-500">
                        {sub.autoSubmitted ? 'Auto-Submitted at Deadline' : 'Manual Submit'} ·{' '}
                        {sub.executionMode === 'isolated_service'
                          ? 'Isolated Sandbox'
                          : 'Demonstration Mode'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{sub.sectionName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      #{sub.attemptNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {sub.languagesUsed?.join(', ') || 'Python'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                      {sub.passedTestCases}/{sub.totalTestCases}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {sub.marksObtained}/{sub.totalMarks} ({sub.scorePct.toFixed(1)}%)
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          sub.executionStatus === 'Accepted' ||
                          sub.executionStatus === 'Demonstration Preview'
                            ? 'text-emerald-700'
                            : sub.executionStatus === 'Partial'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {sub.executionStatus}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspectedSubmission(sub)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Per-Submission Inspection Modal */}
      {inspectedSubmission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Inspect Student Submission"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700">
                  {inspectedSubmission.registerNumber} · Attempt #{inspectedSubmission.attemptNumber}
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  {inspectedSubmission.studentName} — Execution Breakdown
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Submitted {inspectedSubmission.submittedAt.slice(0, 19).replace('T', ' ')} UTC ·{' '}
                  {inspectedSubmission.autoSubmitted ? 'Auto-Submitted' : 'Manual Submission'} ·{' '}
                  {inspectedSubmission.serviceConnected
                    ? 'Isolated Sandbox Runner'
                    : 'Demonstration Mode (No External Runner Connected)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedSubmission(null)}
                aria-label="Close submission modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Total Score</p>
                <p className="font-mono text-base font-bold tabular-nums text-slate-900">
                  {inspectedSubmission.marksObtained}/{inspectedSubmission.totalMarks} (
                  {inspectedSubmission.scorePct.toFixed(1)}%)
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Test Cases Passed</p>
                <p className="font-mono text-base font-bold tabular-nums text-slate-900">
                  {inspectedSubmission.passedTestCases}/{inspectedSubmission.totalTestCases}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Overall Status</p>
                <p className="text-sm font-semibold text-slate-900">
                  {inspectedSubmission.executionStatus}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              {(inspectedSubmission.questionResults ?? []).map((qr, idx) => (
                <article
                  key={`${qr.questionId}_${idx}`}
                  className="rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Q{idx + 1}. {qr.questionTitle}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        Language: {qr.language} · Verdict: {qr.verdict} · Cases: {qr.passedTestCases}/
                        {qr.totalTestCases}
                        {qr.executionTimeMs !== null ? ` · ${qr.executionTimeMs} ms` : ''}
                        {qr.memoryUsedKb !== null ? ` · ${qr.memoryUsedKb} KB` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                      {qr.marksAwarded}/{qr.maxMarks} Marks
                    </span>
                  </div>

                  {qr.compileError && (
                    <pre className="mt-3 overflow-x-auto rounded border border-red-200 bg-red-50 p-2.5 font-mono text-xs text-red-800 whitespace-pre-wrap">
                      {qr.compileError}
                    </pre>
                  )}

                  {qr.runtimeError && (
                    <pre className="mt-3 overflow-x-auto rounded border border-amber-200 bg-amber-50 p-2.5 font-mono text-xs text-amber-900 whitespace-pre-wrap">
                      {qr.runtimeError}
                    </pre>
                  )}

                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-blue-700 hover:underline">
                      View Submitted Source Code ({qr.language})
                    </summary>
                    <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100">
                      {qr.sourceCode}
                    </pre>
                  </details>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
