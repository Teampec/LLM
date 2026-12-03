import { useCallback, useEffect, useState } from 'react';
import { Award, History, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { StudentResultsPayload } from '../../shared/studentTypes';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function StudentResultsPage() {
  const { token } = useAuth();
  const [payload, setPayload] = useState<StudentResultsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadResults = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getResults(token);
      setPayload(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load examination results.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  if (loading && !payload) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadResults()} />;
  }

  if (!payload) {
    return (
      <EmptyState
        title="No published results available"
        description="Verified examination marks and transcripts will appear once published by faculty and department administration."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Official Assessment Transcript · Permitted Evaluation Records
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Examination Results
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Published programming examination outcomes, subject-wise internal marks, and archived semester records.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-slate-500">Cumulative Academic Standing</p>
          <p className="font-mono text-lg font-bold tabular-nums text-blue-700">
            CGPA {payload.cgpa.toFixed(2)} · {payload.creditsEarned} Credits
          </p>
        </div>
      </div>

      {/* Published Programming Examination Results */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Published Examination Results
            </h2>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {payload.publishedExams.length} published examination(s)
          </span>
        </div>

        {payload.publishedExams.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No programming examination results have been published to students yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {payload.publishedExams.map((exam) => (
              <div key={exam.exerciseId} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs font-semibold text-blue-700">
                      {exam.exerciseCode} · {exam.subjectCode} · {exam.subjectTitle}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{exam.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Attempt #{exam.attemptNumber} · Status: {exam.executionStatus}
                      {exam.autoSubmitted ? ' · Auto-Submitted at Deadline' : ''} ·{' '}
                      {exam.executionMode === 'isolated_service'
                        ? 'Isolated Sandbox'
                        : 'Demonstration Mode'}{' '}
                      · Published {exam.publishedAt.slice(0, 10)}
                    </p>
                  </div>

                  <div className="text-right">
                    {exam.marksObtained !== null ? (
                      <>
                        <p className="font-mono text-xl font-bold tabular-nums text-emerald-700">
                          {exam.marksObtained}/{exam.totalMarks}
                        </p>
                        <p className="font-mono text-xs tabular-nums text-slate-500">
                          {exam.scorePct?.toFixed(1)}%
                        </p>
                      </>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Lock className="h-3.5 w-3.5" />
                        Numeric score hidden by faculty visibility settings
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Test Case Performance Policy
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-800">
                      {exam.passedTestCases !== null && exam.totalTestCases !== null
                        ? `${exam.passedTestCases} / ${exam.totalTestCases} test cases passed`
                        : 'Total Marks Only mode selected by faculty (test-case breakdown hidden)'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">Faculty Remarks</p>
                    <p className="mt-0.5 text-xs text-slate-700">
                      {exam.facultyRemarks || 'Evaluation completed.'}
                    </p>
                  </div>
                </div>

                {exam.visibility.showTestCaseBreakdown &&
                  exam.questionResults &&
                  exam.questionResults.length > 0 && (
                    <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="px-4 py-2 font-semibold">Question</th>
                            <th className="px-3 py-2 font-semibold">Language</th>
                            <th className="px-3 py-2 font-semibold">Verdict</th>
                            <th className="px-3 py-2 text-right font-semibold">Test Cases</th>
                            <th className="px-4 py-2 text-right font-semibold">Marks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {exam.questionResults.map((qr) => (
                            <tr key={qr.questionId}>
                              <td className="px-4 py-2.5 font-medium text-slate-900">
                                <p>{qr.questionTitle}</p>
                                {qr.compileError && (
                                  <p className="mt-1 font-mono text-[11px] text-red-700">
                                    {qr.compileError}
                                  </p>
                                )}
                                {qr.runtimeError && (
                                  <p className="mt-1 font-mono text-[11px] text-amber-800">
                                    {qr.runtimeError}
                                  </p>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-700">{qr.language}</td>
                              <td className="px-3 py-2.5 font-semibold text-slate-800">
                                {qr.verdict}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                                {qr.passedTestCases !== null && qr.totalTestCases !== null
                                  ? `${qr.passedTestCases}/${qr.totalTestCases}`
                                  : '—'}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                                {qr.marksAwarded !== null
                                  ? `${qr.marksAwarded}/${qr.maxMarks}`
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subject-Wise Marks Summary */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Subject-Wise Marks Summary</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Current semester continuous internal evaluation and lab/assignment components
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Subject</th>
                <th className="px-4 py-3 text-right">Credits</th>
                <th className="px-4 py-3 text-right">Internal</th>
                <th className="px-4 py-3 text-right">Lab / Assignments</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Percentage</th>
                <th className="px-6 py-3 text-right">Indicative Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payload.subjectMarks.map((row) => (
                <tr key={row.subjectCode} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3.5">
                    <span className="font-mono text-xs font-semibold text-blue-700">
                      {row.subjectCode}
                    </span>
                    <p className="font-medium text-slate-900">{row.subjectTitle}</p>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                    {row.credits.toFixed(1)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                    {row.internalMarks}/{row.internalMax}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                    {row.labOrAssignmentMarks}/{row.labOrAssignmentMax}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {row.totalMarks}/{row.totalMax}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                    {row.percentage.toFixed(1)}%
                  </td>
                  <td className="px-6 py-3.5 text-right font-mono font-bold text-blue-700">
                    {row.gradeLetter}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Archived Historical Semester Records */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
          <History className="h-4 w-4 text-slate-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Examination History</h2>
            <p className="text-xs text-slate-500">
              Locked historical semester records preserved across academic years
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Semester</th>
                <th className="px-4 py-3">Academic Year</th>
                <th className="px-4 py-3 text-right">Credits Earned</th>
                <th className="px-4 py-3 text-right">SGPA</th>
                <th className="px-6 py-3 text-right">Archive State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payload.historicalSemesters.map((hist) => (
                <tr key={hist.semesterLabel} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3 font-medium text-slate-900">{hist.semesterLabel}</td>
                  <td className="px-4 py-3 text-slate-600">{hist.academicYear}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                    {hist.creditsEarned}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {hist.sgpa.toFixed(2)}
                  </td>
                  <td className="px-6 py-3 text-right text-xs font-medium text-slate-500">
                    {hist.status}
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
