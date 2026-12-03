import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { StudentAssignmentItem, StudentAssignmentsPayload } from '../../shared/studentTypes';
import { sanitizeExternalUrl } from '../../utils/facultyHelpers';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function StudentAssignmentsPage() {
  const { token } = useAuth();
  const [payload, setPayload] = useState<StudentAssignmentsPayload | null>(null);
  const [activeSubmitId, setActiveSubmitId] = useState<string | null>(null);
  const [artifactUrl, setArtifactUrl] = useState('');
  const [artifactLabel, setArtifactLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const loadAssignments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getAssignments(token);
      setPayload(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const openSubmitForm = (item: StudentAssignmentItem) => {
    setActiveSubmitId(item.id);
    setArtifactUrl(item.submission.artifactUrl || '');
    setArtifactLabel(
      item.submission.artifactLabel && item.submission.artifactLabel !== 'Not yet uploaded'
        ? item.submission.artifactLabel
        : `${item.subjectCode}_Deliverable.pdf`,
    );
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const handleSubmitDeliverable = async (assignmentId: string) => {
    if (!token) return;
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    try {
      const res = await studentService.submitAssignment(token, assignmentId, {
        artifactUrl,
        artifactLabel,
      });
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              assignments: prev.assignments.map((a) =>
                a.id === res.assignment.id ? res.assignment : a,
              ),
            }
          : prev,
      );
      setActiveSubmitId(null);
      setSubmitSuccess(`Deliverable recorded for ${res.assignment.subjectCode} · ${res.assignment.title}.`);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Unable to submit assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !payload) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadAssignments()} />;
  }

  if (!payload || payload.assignments.length === 0) {
    return (
      <EmptyState
        title="No assignments issued yet"
        description="Coursework briefs and submission deadlines for your section will appear here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          Coursework Deliverables · {payload.sectionLabel}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
          Assignments
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review active coursework briefs, submit project or report links before deadlines, and inspect faculty evaluations.
        </p>
      </div>

      {submitSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          {submitSuccess}
        </div>
      )}

      <div className="space-y-5">
        {payload.assignments.map((asg) => {
          const isEditing = activeSubmitId === asg.id;
          const canSubmit =
            asg.assignmentStatus === 'Open' && asg.submission.status !== 'Evaluated';
          const subHref = sanitizeExternalUrl(asg.submission.artifactUrl);

          return (
            <article
              key={asg.id}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold text-blue-700">
                    {asg.subjectCode} · {asg.subjectTitle} · {asg.facultyName}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">{asg.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{asg.description}</p>
                </div>

                <div className="text-right">
                  <p className="text-xs font-medium text-slate-500">
                    Deadline:{' '}
                    <span className="font-mono font-semibold text-slate-900">{asg.deadline}</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                    Max Marks: {asg.maxMarks}
                  </p>
                  <p
                    className={`mt-1 text-xs font-semibold ${
                      asg.submission.status === 'Evaluated'
                        ? 'text-emerald-700'
                        : asg.submission.status === 'Submitted'
                          ? 'text-blue-700'
                          : asg.submission.status === 'Late'
                            ? 'text-amber-700'
                            : 'text-amber-700'
                    }`}
                  >
                    Status: {asg.submission.status}
                  </p>
                </div>
              </div>

              {/* Attached Course Resources */}
              {asg.resources.length > 0 && (
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-xs font-semibold text-slate-700">Reference Resources</p>
                  <div className="mt-2 flex flex-wrap gap-2.5">
                    {asg.resources.map((res) => {
                      const safeRes = sanitizeExternalUrl(res.url);
                      return safeRes ? (
                        <a
                          key={res.id}
                          href={safeRes}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50/50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {res.label}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null;
                    })}
                  </div>
                </div>
              )}

              {/* Submission & Evaluation Summary */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <div className="space-y-1 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-800">Your Deliverable:</span>{' '}
                    {subHref ? (
                      <a
                        href={subHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-blue-700 hover:underline"
                      >
                        {asg.submission.artifactLabel}
                      </a>
                    ) : (
                      asg.submission.artifactLabel
                    )}
                    {asg.submission.submittedAt && (
                      <span className="ml-2 text-slate-400">
                        (Submitted {asg.submission.submittedAt.slice(0, 10)})
                      </span>
                    )}
                  </p>
                  {asg.submission.status === 'Evaluated' && (
                    <p className="text-emerald-800">
                      <span className="font-semibold">
                        Evaluated Score: {asg.submission.marksAwarded}/{asg.maxMarks}
                      </span>{' '}
                      · Feedback: {asg.submission.feedback || 'Evaluated by faculty.'}
                    </p>
                  )}
                </div>

                {canSubmit && !isEditing && (
                  <button
                    type="button"
                    onClick={() => openSubmitForm(asg)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {asg.submission.status === 'Pending' ? 'Submit Assignment' : 'Update Submission'}
                  </button>
                )}
              </div>

              {/* Deliverable Submission Form */}
              {isEditing && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSubmitDeliverable(asg.id);
                  }}
                  className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3"
                >
                  <p className="text-xs font-semibold text-slate-900">
                    Submit Coursework Deliverable
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={`label-${asg.id}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        File / Deliverable Label
                      </label>
                      <input
                        id={`label-${asg.id}`}
                        type="text"
                        required
                        value={artifactLabel}
                        onChange={(e) => setArtifactLabel(e.target.value)}
                        placeholder="e.g. 24CSE1042_Graph_Report.pdf"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`url-${asg.id}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Document or Repository URL (https://)
                      </label>
                      <input
                        id={`url-${asg.id}`}
                        type="url"
                        required
                        value={artifactUrl}
                        onChange={(e) => setArtifactUrl(e.target.value)}
                        placeholder="https://submissions.cse.edu/24CSE1042/report.pdf"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                  {submitError && <p className="text-xs font-medium text-red-600">{submitError}</p>}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveSubmitId(null)}
                      className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-8 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      {submitting ? 'Submitting...' : 'Confirm Submission'}
                    </button>
                  </div>
                </form>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
