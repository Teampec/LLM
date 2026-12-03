import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type {
  AssignmentResource,
  AssignmentSubmissionItem,
  FacultyAssignmentRecord,
  FacultyAssignedSubjectAllocation,
} from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

const RESOURCE_TYPES: AssignmentResource['type'][] = [
  'PDF Specification',
  'Starter Repository',
  'Dataset',
  'Reference Link',
];

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function FacultyAssignmentsPage() {
  const { token } = useAuth();
  const [assignments, setAssignments] = useState<FacultyAssignmentRecord[]>([]);
  const [allocations, setAllocations] = useState<FacultyAssignedSubjectAllocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Create Assignment Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [allocationKey, setAllocationKey] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('2026-12-14');
  const [maxMarks, setMaxMarks] = useState(25);
  const [resources, setResources] = useState<
    Array<{ label: string; url: string; type: AssignmentResource['type'] }>
  >([
    {
      label: 'Coursework Specification Sheet',
      url: 'https://curriculum.cse.edu/assignments/spec.pdf',
      type: 'PDF Specification',
    },
  ]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Submissions Review Drawer
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [gradingDrafts, setGradingDrafts] = useState<
    Record<string, { marks: string; feedback: string }>
  >({});
  const [savingSubmissionId, setSavingSubmissionId] = useState<string | null>(null);
  const [gradingError, setGradingError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [asgRes, subjRes] = await Promise.all([
        facultyService.getAssignments(token),
        facultyService.getSubjects(token),
      ]);
      setAssignments(asgRes.assignments);
      setAllocations(subjRes.allocations);
      if (subjRes.allocations.length > 0 && !allocationKey) {
        setAllocationKey(subjRes.allocations[0].allocationKey);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [allocationKey, token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeAssignment = useMemo(
    () => assignments.find((a) => a.id === activeAssignmentId) ?? null,
    [activeAssignmentId, assignments],
  );

  const openSubmissionsDrawer = (assignment: FacultyAssignmentRecord) => {
    setActiveAssignmentId(assignment.id);
    setGradingError(null);
    const nextDrafts: Record<string, { marks: string; feedback: string }> = {};
    for (const sub of assignment.submissions) {
      nextDrafts[sub.id] = {
        marks: sub.marksAwarded !== null ? String(sub.marksAwarded) : '',
        feedback: sub.feedback ?? '',
      };
    }
    setGradingDrafts(nextDrafts);
  };

  const handleAddResourceRow = () => {
    setResources((prev) => [
      ...prev,
      { label: '', url: 'https://', type: 'Reference Link' },
    ]);
  };

  const handleRemoveResourceRow = (index: number) => {
    setResources((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreateError(null);

    const alloc = allocations.find((a) => a.allocationKey === allocationKey) ?? allocations[0];
    if (!alloc) {
      setCreateError('No assigned subject and section available.');
      return;
    }

    const cleanedResources = resources
      .filter((r) => r.label.trim() || r.url.trim())
      .map((r) => ({
        label: r.label.trim(),
        url: r.url.trim(),
        type: r.type,
      }));

    for (const res of cleanedResources) {
      if (!res.label || !isValidHttpUrl(res.url)) {
        setCreateError(
          'Every resource attachment must include a descriptive label and a valid http/https URL.',
        );
        return;
      }
    }

    setCreating(true);
    try {
      const res = await facultyService.createAssignment(token, {
        title: title.trim(),
        subjectId: alloc.subjectId,
        sectionId: alloc.sectionId,
        description: description.trim(),
        deadline,
        maxMarks,
        resources: cleanedResources,
      });
      setAssignments((prev) => [res.assignment, ...prev]);
      setShowCreateModal(false);
      setTitle('');
      setDescription('');
      setBanner(
        `Created assignment "${res.assignment.title}" for ${res.assignment.subjectCode} (${res.assignment.sectionLabel}).`,
      );
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : 'Unable to create assignment.');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveGrade = async (sub: AssignmentSubmissionItem) => {
    if (!token || !activeAssignment) return;
    setGradingError(null);
    const draft = gradingDrafts[sub.id];
    const parsedMarks = Number(draft?.marks);

    if (
      draft?.marks.trim() === '' ||
      !Number.isFinite(parsedMarks) ||
      parsedMarks < 0 ||
      parsedMarks > activeAssignment.maxMarks
    ) {
      setGradingError(
        `Enter valid marks between 0 and ${activeAssignment.maxMarks} for ${sub.studentName}.`,
      );
      return;
    }

    setSavingSubmissionId(sub.id);
    try {
      const res = await facultyService.evaluateSubmission(
        token,
        activeAssignment.id,
        sub.id,
        parsedMarks,
        draft.feedback ?? '',
      );
      setAssignments((prev) =>
        prev.map((a) => (a.id === res.assignment.id ? res.assignment : a)),
      );
      setBanner(
        `Evaluated ${sub.studentName} (${sub.registerNumber}): ${parsedMarks}/${activeAssignment.maxMarks} marks.`,
      );
    } catch (err) {
      setGradingError(err instanceof ApiError ? err.message : 'Unable to save evaluation.');
    } finally {
      setSavingSubmissionId(null);
    }
  };

  if (loading && assignments.length === 0) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Coursework &amp; Submission Review · Assigned Sections Only
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Assignments
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Publish coursework deliverables with deadlines and reference links, and grade student submissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setShowCreateModal(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Assignment
        </button>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}

      {assignments.length === 0 ? (
        <EmptyState
          title="No assignments published yet"
          description="Create an assignment for one of your assigned subject-section allocations to begin collecting coursework."
          actionLabel="Create Assignment"
          onAction={() => setShowCreateModal(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {assignments.map((asg) => {
            const evaluatedCount = asg.submissions.filter((s) => s.status === 'Evaluated').length;
            const awaitingReviewCount = asg.submissions.filter(
              (s) => s.status === 'Submitted' || s.status === 'Late',
            ).length;
            const pendingUploadCount = asg.submissions.filter((s) => s.status === 'Pending').length;

            return (
              <article
                key={asg.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-medium text-slate-500">
                        {asg.subjectCode} · {asg.sectionLabel} · Max {asg.maxMarks} marks
                      </p>
                      <h2 className="mt-1 text-base font-semibold text-slate-900">{asg.title}</h2>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        asg.status === 'Open' ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {asg.status}
                    </span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {asg.description}
                  </p>

                  {asg.resources.length > 0 && (
                    <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Attached Resources
                      </p>
                      <ul className="space-y-1">
                        {asg.resources.map((res) => (
                          <li key={res.id}>
                            <a
                              href={isValidHttpUrl(res.url) ? res.url : '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span>
                                {res.label} ({res.type})
                              </span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-600 tabular-nums">
                    <span className="font-semibold text-slate-800">Due {asg.deadline}</span>
                    <span> · </span>
                    <span className="text-emerald-700">{evaluatedCount} evaluated</span>
                    <span> · </span>
                    <span
                      className={
                        awaitingReviewCount > 0 ? 'font-semibold text-amber-700' : 'text-slate-500'
                      }
                    >
                      {awaitingReviewCount} awaiting grading
                    </span>
                    <span> · </span>
                    <span>{pendingUploadCount} not uploaded</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSubmissionsDrawer(asg)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    Review Submissions
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Assignment Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-assignment-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2
                  id="create-assignment-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  Create Coursework Assignment
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Only assigned subjects and sections are available for publication.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateAssignment(e)} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="asg-allocation"
                  className="block text-xs font-medium text-slate-700"
                >
                  Subject &amp; Section
                </label>
                <select
                  id="asg-allocation"
                  value={allocationKey}
                  onChange={(e) => setAllocationKey(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                >
                  {allocations.map((a) => (
                    <option key={a.allocationKey} value={a.allocationKey}>
                      {a.subjectCode} · {a.subjectTitle} — {a.yearLabel} ({a.sectionName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="asg-title" className="block text-xs font-medium text-slate-700">
                  Assignment Title
                </label>
                <input
                  id="asg-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Concurrent Thread Pool & Work-Stealing Queue Benchmark"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="asg-desc" className="block text-xs font-medium text-slate-700">
                  Instructions &amp; Deliverables
                </label>
                <textarea
                  id="asg-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe expected submission format, rubric criteria, and verification requirements."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="asg-deadline"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Submission Deadline
                  </label>
                  <input
                    id="asg-deadline"
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="asg-marks" className="block text-xs font-medium text-slate-700">
                    Maximum Marks (1–100)
                  </label>
                  <input
                    id="asg-marks"
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Resource Attachments
                  </span>
                  <button
                    type="button"
                    onClick={handleAddResourceRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Resource
                  </button>
                </div>

                {resources.map((res, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      aria-label={`Resource ${idx + 1} label`}
                      value={res.label}
                      onChange={(e) =>
                        setResources((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Resource title"
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 sm:col-span-4"
                    />
                    <input
                      type="url"
                      aria-label={`Resource ${idx + 1} URL`}
                      value={res.url}
                      onChange={(e) =>
                        setResources((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, url: e.target.value } : item,
                          ),
                        )
                      }
                      placeholder="https://..."
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 sm:col-span-4"
                    />
                    <select
                      aria-label={`Resource ${idx + 1} type`}
                      value={res.type}
                      onChange={(e) =>
                        setResources((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, type: e.target.value as AssignmentResource['type'] }
                              : item,
                          ),
                        )
                      }
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 sm:col-span-3"
                    >
                      {RESOURCE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={`Remove resource ${idx + 1}`}
                      onClick={() => handleRemoveResourceRow(idx)}
                      className="flex h-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-red-700 sm:col-span-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {createError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {createError}
                </p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="h-9 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {creating ? 'Publishing...' : 'Publish Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submissions Evaluation Drawer */}
      {activeAssignment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-submissions-title"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
        >
          <div className="flex h-full w-full max-w-3xl flex-col bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {activeAssignment.subjectCode} · {activeAssignment.sectionLabel} · Max{' '}
                  {activeAssignment.maxMarks} marks
                </p>
                <h2
                  id="review-submissions-title"
                  className="mt-1 text-lg font-semibold text-slate-900"
                >
                  {activeAssignment.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close submissions panel"
                onClick={() => setActiveAssignmentId(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {gradingError && (
              <div role="alert" className="border-b border-red-200 bg-red-50 px-6 py-3 text-xs font-medium text-red-800">
                {gradingError}
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-6 py-2">
              {activeAssignment.submissions.map((sub) => {
                const draft = gradingDrafts[sub.id] ?? { marks: '', feedback: '' };
                const canLink = sub.artifactUrl && isValidHttpUrl(sub.artifactUrl);

                return (
                  <div key={sub.id} className="py-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {sub.studentName}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            · {sub.registerNumber}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {sub.submittedAt
                            ? `Submitted ${new Date(sub.submittedAt).toLocaleString()}`
                            : 'No file uploaded yet'}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {canLink ? (
                          <a
                            href={sub.artifactUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {sub.artifactLabel}
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">{sub.artifactLabel}</span>
                        )}

                        <span
                          className={`text-xs font-semibold ${
                            sub.status === 'Evaluated'
                              ? 'text-emerald-700'
                              : sub.status === 'Pending'
                                ? 'text-slate-500'
                                : 'text-amber-700'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <label
                          htmlFor={`marks-${sub.id}`}
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Marks (0–{activeAssignment.maxMarks})
                        </label>
                        <input
                          id={`marks-${sub.id}`}
                          type="number"
                          min={0}
                          max={activeAssignment.maxMarks}
                          value={draft.marks}
                          onChange={(e) =>
                            setGradingDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, marks: e.target.value },
                            }))
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900"
                        />
                      </div>

                      <div className="sm:col-span-6">
                        <label
                          htmlFor={`feedback-${sub.id}`}
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Faculty Feedback
                        </label>
                        <input
                          id={`feedback-${sub.id}`}
                          type="text"
                          value={draft.feedback}
                          onChange={(e) =>
                            setGradingDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, feedback: e.target.value },
                            }))
                          }
                          placeholder="Evaluation remarks for student"
                          className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                        />
                      </div>

                      <div className="flex items-end sm:col-span-3">
                        <button
                          type="button"
                          disabled={savingSubmissionId === sub.id}
                          onClick={() => void handleSaveGrade(sub)}
                          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {savingSubmissionId === sub.id ? 'Saving...' : 'Save Grade'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
