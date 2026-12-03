import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, ClipboardCheck, Code2, Plus, Send, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type { FacultySubjectsPayload } from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

export function FacultySubjectsPage() {
  const { token, user, navigate } = useAuth();
  const [data, setData] = useState<FacultySubjectsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [requestOpen, setRequestOpen] = useState(false);
  const [proposedCode, setProposedCode] = useState('');
  const [proposedTitle, setProposedTitle] = useState('');
  const [credits, setCredits] = useState(3);
  const [subjectType, setSubjectType] = useState<'Core' | 'Elective' | 'Lab'>('Elective');
  const [academicYearId, setAcademicYearId] = useState('');
  const [semesterNumber, setSemesterNumber] = useState(5);
  const [syllabusSummary, setSyllabusSummary] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadSubjects = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await facultyService.getSubjects(token);
      setData(res);
      if (res.academicYears.length > 0 && !academicYearId) {
        setAcademicYearId(res.academicYears[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load assigned subjects.');
    } finally {
      setLoading(false);
    }
  }, [academicYearId, token]);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  const handleRequestSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setRequestError(null);
    setSubmitting(true);
    try {
      const res = await facultyService.requestNewSubject(token, {
        proposedCode,
        proposedTitle,
        credits,
        type: subjectType,
        academicYearId,
        semesterNumber,
        syllabusSummary,
      });
      setBanner(
        `Submitted subject request ${res.request.proposedCode} (${res.request.proposedTitle}) for HOD approval.`,
      );
      setRequestOpen(false);
      setProposedCode('');
      setProposedTitle('');
      setSyllabusSummary('');
      await loadSubjects();
    } catch (err) {
      setRequestError(err instanceof ApiError ? err.message : 'Unable to submit subject request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadSubjects()} />;
  }

  if (!data) {
    return (
      <EmptyState
        title="No subject data available"
        description="Assigned courses will appear once allocated by your Head of Department."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Academics · {user?.employeeOrRollCode}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Assigned Subjects &amp; Sections
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View each assigned course paired with its authorized section, or request a new subject for HOD approval.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setRequestError(null);
            setRequestOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Request New Subject
        </button>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}

      {/* Assigned Subject-Section Allocation Cards */}
      {data.allocations.length === 0 ? (
        <EmptyState
          title="No active subject allocations"
          description="Submit a subject request to the HOD or contact Department Administration."
          actionLabel="Request New Subject"
          onAction={() => setRequestOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.allocations.map((alloc) => (
            <article
              key={alloc.allocationKey}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-blue-700">{alloc.subjectCode}</span>
                  <span>
                    {alloc.type} · {alloc.credits} Credits
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                  {alloc.subjectTitle}
                </h2>
                <p className="mt-1 text-sm font-medium text-slate-700">
                  {alloc.yearLabel} · {alloc.sectionName}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {alloc.scheduleLabel} · Room {alloc.roomNumber}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5 text-xs tabular-nums">
                  <div>
                    <p className="text-slate-500">Enrolled Students</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                      {alloc.enrolledCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Avg Attendance</p>
                    <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-700">
                      {alloc.avgAttendancePct.toFixed(1)}%
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/faculty/attendance')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Attendance
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/faculty/questions')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Questions
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Subject Requests Submitted to HOD */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-slate-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">New Subject Requests</h2>
              <p className="text-xs text-slate-500">
                Proposed subjects require HOD approval before becoming official curriculum assignments.
              </p>
            </div>
          </div>
        </div>

        {data.subjectRequests.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-500">
            No subject requests submitted yet. Use &ldquo;Request New Subject&rdquo; to propose a course to the HOD.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Proposed Code</th>
                  <th className="px-4 py-3">Subject Title</th>
                  <th className="px-4 py-3">Target Cohort</th>
                  <th className="px-4 py-3 text-right">Credits</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-6 py-3">HOD Approval Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.subjectRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {req.proposedCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{req.proposedTitle}</p>
                      <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{req.syllabusSummary}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {req.yearLabel} · Sem {req.semesterNumber}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                      {req.credits}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{req.type}</td>
                    <td className="px-6 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          req.status === 'Approved'
                            ? 'text-emerald-700'
                            : req.status === 'Rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {req.status === 'Pending' ? 'Pending HOD Approval' : req.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Request New Subject Modal */}
      {requestOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Request New Subject"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Request New Subject
                </h2>
                <p className="text-xs text-slate-500">
                  Routed to the Head of Department approval queue before activation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {requestError && (
              <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {requestError}
              </div>
            )}

            <form onSubmit={handleRequestSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="req-code" className="block text-xs font-semibold text-slate-700">
                    Proposed Code
                  </label>
                  <input
                    id="req-code"
                    type="text"
                    required
                    value={proposedCode}
                    onChange={(e) => setProposedCode(e.target.value.toUpperCase())}
                    placeholder="e.g. CS519"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="req-type" className="block text-xs font-semibold text-slate-700">
                    Subject Category
                  </label>
                  <select
                    id="req-type"
                    value={subjectType}
                    onChange={(e) => setSubjectType(e.target.value as 'Core' | 'Elective' | 'Lab')}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="Core">Core</option>
                    <option value="Elective">Elective</option>
                    <option value="Lab">Lab</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="req-title" className="block text-xs font-semibold text-slate-700">
                  Subject Title
                </label>
                <input
                  id="req-title"
                  type="text"
                  required
                  value={proposedTitle}
                  onChange={(e) => setProposedTitle(e.target.value)}
                  placeholder="e.g. Concurrent Programming in Java"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="req-year" className="block text-xs font-semibold text-slate-700">
                    Target Year
                  </label>
                  <select
                    id="req-year"
                    value={academicYearId}
                    onChange={(e) => setAcademicYearId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    {data.academicYears.map((yr) => (
                      <option key={yr.id} value={yr.id}>
                        {yr.label} ({yr.semesterLabel})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="req-sem" className="block text-xs font-semibold text-slate-700">
                    Semester
                  </label>
                  <input
                    id="req-sem"
                    type="number"
                    min={1}
                    max={8}
                    value={semesterNumber}
                    onChange={(e) => setSemesterNumber(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="req-credits" className="block text-xs font-semibold text-slate-700">
                    Credits
                  </label>
                  <input
                    id="req-credits"
                    type="number"
                    min={1}
                    max={6}
                    value={credits}
                    onChange={(e) => setCredits(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="req-syllabus" className="block text-xs font-semibold text-slate-700">
                  Syllabus Scope &amp; Justification
                </label>
                <textarea
                  id="req-syllabus"
                  rows={3}
                  required
                  value={syllabusSummary}
                  onChange={(e) => setSyllabusSummary(e.target.value)}
                  placeholder="Outline core topics, lab outcomes, and prerequisite alignment..."
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setRequestOpen(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Submitting...' : 'Submit for HOD Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
