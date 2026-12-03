import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type {
  FacultySectionSummary,
  FacultyStudentAcademicRecord,
  FacultyStudentItem,
} from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

export function FacultyStudentsPage() {
  const { token } = useAuth();
  const [students, setStudents] = useState<FacultyStudentItem[]>([]);
  const [sections, setSections] = useState<FacultySectionSummary[]>([]);
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Academic Record Drawer
  const [selectedRecord, setSelectedRecord] = useState<FacultyStudentAcademicRecord | null>(null);
  const [recordLoading, setRecordLoading] = useState(false);

  // Add / Edit Modal
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingStudent, setEditingStudent] = useState<FacultyStudentItem | null>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formRegNo, setFormRegNo] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formGuardianPhone, setFormGuardianPhone] = useState('');
  const [formSectionId, setFormSectionId] = useState('');
  const [formStatus, setFormStatus] = useState<'Active' | 'Inactive'>('Active');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadStudents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await facultyService.getStudents(token, {
        sectionId: sectionFilter,
        search: searchTerm,
      });
      setStudents(res.students);
      setSections(res.assignedSections);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load assigned section students.');
    } finally {
      setLoading(false);
    }
  }, [sectionFilter, searchTerm, token]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const handleOpenRecord = async (studentId: string) => {
    if (!token) return;
    setRecordLoading(true);
    try {
      const detail = await facultyService.getStudentDetail(token, studentId);
      setSelectedRecord(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load student academic record.');
    } finally {
      setRecordLoading(false);
    }
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditingStudent(null);
    setFormFullName('');
    setFormRegNo('');
    setFormEmail('');
    setFormPhone('+1-555-0250');
    setFormGuardianPhone('+1-555-0350');
    setFormSectionId(sections[0]?.sectionId ?? '');
    setFormStatus('Active');
    setFormError(null);
  };

  const openEditModal = (stu: FacultyStudentItem) => {
    setModalMode('edit');
    setEditingStudent(stu);
    setFormFullName(stu.fullName);
    setFormRegNo(stu.registerNumber);
    setFormEmail(stu.email);
    setFormPhone(stu.phone);
    setFormGuardianPhone(stu.guardianPhone);
    setFormSectionId(stu.sectionId);
    setFormStatus(stu.status);
    setFormError(null);
  };

  const handleSubmitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setFormError(null);
    setSubmitting(true);
    try {
      if (modalMode === 'add') {
        const res = await facultyService.addStudent(token, {
          fullName: formFullName,
          email: formEmail,
          phone: formPhone,
          guardianPhone: formGuardianPhone,
          sectionId: formSectionId,
          registerNumber: formRegNo.trim() || undefined,
        });
        setBanner(`Added ${res.student.fullName} (${res.student.registerNumber}) to ${res.student.sectionName}.`);
      } else if (modalMode === 'edit' && editingStudent) {
        const res = await facultyService.updateStudent(token, editingStudent.id, {
          fullName: formFullName,
          email: formEmail,
          phone: formPhone,
          guardianPhone: formGuardianPhone,
          status: formStatus,
        });
        setBanner(`Updated permitted details for ${res.student.fullName} (${res.student.registerNumber}).`);
      }
      setModalMode(null);
      await loadStudents();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save student details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && students.length === 0 && sections.length === 0) {
    return <LoadingSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Faculty Directory · Assigned Sections Only
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Students
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage students within your assigned CSE sections, update permitted contact details, and inspect academic records.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={sections.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Student
        </button>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}
      {error && <ErrorState message={error} onRetry={() => void loadStudents()} />}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Register Number, name, or email..."
            aria-label="Search assigned students"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="faculty-section-filter" className="text-xs font-medium text-slate-600">
            Assigned Section:
          </label>
          <select
            id="faculty-section-filter"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-700 focus:outline-none"
          >
            <option value="ALL">All Assigned Sections ({sections.length})</option>
            {sections.map((sec) => (
              <option key={sec.sectionId} value={sec.sectionId}>
                {sec.yearLabel} · {sec.sectionName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Students Table */}
      {students.length === 0 ? (
        <EmptyState
          title="No matching students found"
          description="Try clearing your search filter or add a student to one of your assigned sections."
          actionLabel="Add Student"
          onAction={openAddModal}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Register No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Section</th>
                  <th className="px-4 py-3 text-right">Attendance</th>
                  <th className="px-4 py-3 text-right">CGPA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu) => (
                  <tr key={stu.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {stu.registerNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{stu.fullName}</p>
                      <p className="text-xs text-slate-500">{stu.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {stu.yearLabel} · {stu.sectionName}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums ${
                        stu.attendancePct < 75 ? 'font-semibold text-red-700' : 'text-slate-800'
                      }`}
                    >
                      {stu.attendancePct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                      {stu.cgpa.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          stu.status === 'Active' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {stu.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleOpenRecord(stu.id)}
                          aria-label={`View academic record for ${stu.fullName}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Record
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(stu)}
                          aria-label={`Edit permitted info for ${stu.fullName}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Individual Academic Record Panel */}
      {(recordLoading || selectedRecord) && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          role="dialog"
          aria-modal="true"
          aria-label="Student Academic Record"
        >
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Individual Student Academic Record
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                  {selectedRecord?.student.fullName ?? 'Loading...'}
                </h2>
                {selectedRecord && (
                  <p className="mt-0.5 font-mono text-xs text-slate-600">
                    {selectedRecord.student.registerNumber} · {selectedRecord.student.yearLabel} ·{' '}
                    {selectedRecord.student.sectionName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close student record"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {recordLoading && !selectedRecord ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading academic metrics...</div>
            ) : (
              selectedRecord && (
                <div className="mt-5 space-y-6">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg border border-slate-200 p-3.5">
                      <p className="text-xs text-slate-500">Overall Attendance</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                        {selectedRecord.student.attendancePct.toFixed(1)}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3.5">
                      <p className="text-xs text-slate-500">Cumulative GPA</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                        {selectedRecord.student.cgpa.toFixed(2)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3.5">
                      <p className="text-xs text-slate-500">Credits Earned</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                        {selectedRecord.student.creditsEarned}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Assigned Subject Standing
                    </h3>
                    <div className="mt-2.5 divide-y divide-slate-100 rounded-lg border border-slate-200">
                      {selectedRecord.subjectWiseMetrics.map((m) => (
                        <div key={m.subjectCode} className="flex items-center justify-between gap-3 px-4 py-3">
                          <div>
                            <p className="text-xs font-mono font-semibold text-slate-700">
                              {m.subjectCode}
                            </p>
                            <p className="text-sm font-medium text-slate-900">{m.subjectTitle}</p>
                          </div>
                          <div className="text-right text-xs tabular-nums text-slate-600">
                            <p>Assignments: {m.assignmentsCompleted}/{m.assignmentsTotal}</p>
                            <p className="mt-0.5 font-medium text-slate-800">
                              Latest Exam:{' '}
                              {m.latestExerciseScorePct !== null ? `${m.latestExerciseScorePct}%` : '—'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Recent Submissions</h3>
                    {selectedRecord.recentSubmissions.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">No submissions recorded yet.</p>
                    ) : (
                      <ul className="mt-2.5 divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {selectedRecord.recentSubmissions.map((sub) => (
                          <li key={sub.id} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div>
                              <p className="text-xs text-slate-500">{sub.kind} · {sub.status}</p>
                              <p className="text-sm font-medium text-slate-900">{sub.title}</p>
                            </div>
                            <div className="text-right font-mono text-xs tabular-nums text-slate-800">
                              {sub.scoreLabel}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={modalMode === 'add' ? 'Add Student to Assigned Section' : 'Edit Permitted Student Information'}
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {modalMode === 'add' ? 'Add Student Within Assigned Section' : 'Edit Permitted Student Info'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitForm} className="mt-4 space-y-4">
              {modalMode === 'add' ? (
                <div>
                  <label htmlFor="stu-section" className="block text-xs font-semibold text-slate-700">
                    Assigned Section
                  </label>
                  <select
                    id="stu-section"
                    value={formSectionId}
                    onChange={(e) => setFormSectionId(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    {sections.map((sec) => (
                      <option key={sec.sectionId} value={sec.sectionId}>
                        {sec.yearLabel} · {sec.sectionName} ({sec.batchName})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  Register Number <span className="font-mono font-semibold text-slate-900">{formRegNo}</span> is permanent and managed by HOD Academic Administration.
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="stu-name" className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="stu-name"
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </div>
                {modalMode === 'add' && (
                  <div>
                    <label htmlFor="stu-reg" className="block text-xs font-semibold text-slate-700">
                      Register Number (Optional)
                    </label>
                    <input
                      id="stu-reg"
                      type="text"
                      value={formRegNo}
                      onChange={(e) => setFormRegNo(e.target.value)}
                      placeholder="Auto-generated if blank"
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 placeholder:font-sans"
                    />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="stu-email" className="block text-xs font-semibold text-slate-700">
                  Institutional Email
                </label>
                <input
                  id="stu-email"
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="stu-phone" className="block text-xs font-semibold text-slate-700">
                    Student Phone
                  </label>
                  <input
                    id="stu-phone"
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="stu-guardian" className="block text-xs font-semibold text-slate-700">
                    Guardian Phone
                  </label>
                  <input
                    id="stu-guardian"
                    type="text"
                    value={formGuardianPhone}
                    onChange={(e) => setFormGuardianPhone(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </div>
              </div>

              {modalMode === 'edit' && (
                <div>
                  <label htmlFor="stu-status" className="block text-xs font-semibold text-slate-700">
                    Enrollment Status
                  </label>
                  <select
                    id="stu-status"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'Active' | 'Inactive')}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : modalMode === 'add' ? 'Add Student' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
