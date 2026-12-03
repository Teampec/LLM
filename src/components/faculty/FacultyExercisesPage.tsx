import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Plus, RefreshCw, Shuffle, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type {
  ExerciseStatus,
  ExerciseTargetMode,
  FacultyAssignedSubjectAllocation,
  FacultyStudentItem,
  ProgrammingExercise,
  ProgrammingQuestion,
  ResultPublicationMode,
} from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function FacultyExercisesPage() {
  const { token, navigate } = useAuth();
  const [exercises, setExercises] = useState<ProgrammingExercise[]>([]);
  const [questions, setQuestions] = useState<ProgrammingQuestion[]>([]);
  const [allocations, setAllocations] = useState<FacultyAssignedSubjectAllocation[]>([]);
  const [students, setStudents] = useState<FacultyStudentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Create Exercise Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [exerciseCode, setExerciseCode] = useState('');
  const [generatingCode, setGeneratingCode] = useState(false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [targetMode, setTargetMode] = useState<ExerciseTargetMode>('Sections');
  const [targetSectionIds, setTargetSectionIds] = useState<string[]>([]);
  const [targetStudentIds, setTargetStudentIds] = useState<string[]>([]);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [attemptLimit, setAttemptLimit] = useState(2);
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);
  const [startTimeInput, setStartTimeInput] = useState('');
  const [endTimeInput, setEndTimeInput] = useState('');
  const [customTotalMarksEnabled, setCustomTotalMarksEnabled] = useState(false);
  const [customTotalMarks, setCustomTotalMarks] = useState(40);
  const [resultPublicationMode, setResultPublicationMode] = useState<ResultPublicationMode>(
    'total_with_breakdown',
  );
  const [publishNow, setPublishNow] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);

  const uniqueSubjects = useMemo(() => {
    const map = new Map<string, { subjectId: string; subjectCode: string; subjectTitle: string }>();
    for (const a of allocations) {
      if (!map.has(a.subjectId)) {
        map.set(a.subjectId, {
          subjectId: a.subjectId,
          subjectCode: a.subjectCode,
          subjectTitle: a.subjectTitle,
        });
      }
    }
    return Array.from(map.values());
  }, [allocations]);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [exRes, qRes, sRes, stuRes] = await Promise.all([
        facultyService.getExercises(token),
        facultyService.getQuestions(token),
        facultyService.getSubjects(token),
        facultyService.getStudents(token),
      ]);
      setExercises(exRes.exercises);
      setQuestions(qRes.questions);
      setAllocations(sRes.allocations);
      setStudents(stuRes.students);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load programming exercises.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const subjectQuestions = useMemo(
    () => questions.filter((q) => q.subjectId === subjectId),
    [questions, subjectId],
  );

  const subjectSections = useMemo(
    () => allocations.filter((a) => a.subjectId === subjectId),
    [allocations, subjectId],
  );

  const filteredStudentsForTarget = useMemo(() => {
    const allowedSectionIds =
      targetMode === 'Sections'
        ? targetSectionIds
        : subjectSections.map((alloc) => alloc.sectionId);
    if (allowedSectionIds.length === 0) return [];
    return students.filter((stu) => allowedSectionIds.includes(stu.sectionId));
  }, [students, subjectSections, targetMode, targetSectionIds]);

  const autoSumMarks = useMemo(
    () =>
      selectedQuestionIds.reduce((sum, qId) => {
        const q = subjectQuestions.find((item) => item.id === qId);
        return sum + (q?.marks ?? 0);
      }, 0),
    [selectedQuestionIds, subjectQuestions],
  );

  const handleGenerateCode = async (targetSubId: string) => {
    if (!token || !targetSubId) return;
    setGeneratingCode(true);
    try {
      const res = await facultyService.generateExerciseCode(token, targetSubId);
      setExerciseCode(res.exerciseCode);
    } catch {
      // keep existing code input if preview fails
    } finally {
      setGeneratingCode(false);
    }
  };

  const openCreateModal = () => {
    const initialSubject = uniqueSubjects[0]?.subjectId ?? '';
    const now = new Date();
    const startDefault = new Date(now.getTime() - 5 * 60 * 1000);
    const endDefault = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    setSubjectId(initialSubject);
    setTitle('');
    setExerciseCode('');
    setSelectedQuestionIds([]);
    setTargetMode('Sections');
    setTargetSectionIds([]);
    setTargetStudentIds([]);
    setDurationMinutes(60);
    setAttemptLimit(2);
    setRandomizeQuestions(true);
    setStartTimeInput(toLocalDateTimeInputValue(startDefault));
    setEndTimeInput(toLocalDateTimeInputValue(endDefault));
    setCustomTotalMarksEnabled(false);
    setCustomTotalMarks(40);
    setResultPublicationMode('total_with_breakdown');
    setPublishNow(true);
    setFormError(null);
    setCreateOpen(true);

    if (initialSubject) {
      void handleGenerateCode(initialSubject);
    }
  };

  const toggleId = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    id: string,
  ) => {
    setList((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setFormError(null);

    const startParsed = new Date(startTimeInput);
    const endParsed = new Date(endTimeInput);
    if (!Number.isFinite(startParsed.getTime()) || !Number.isFinite(endParsed.getTime())) {
      setFormError('Valid examination start and end timestamps are required.');
      return;
    }
    if (endParsed.getTime() <= startParsed.getTime()) {
      setFormError('Examination end time must be strictly after the start time.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await facultyService.createExercise(token, {
        title,
        subjectId,
        questionIds: selectedQuestionIds,
        targetMode,
        targetSectionIds,
        targetStudentIds,
        durationMinutes,
        attemptLimit,
        randomizeQuestions,
        startTime: startParsed.toISOString(),
        endTime: endParsed.toISOString(),
        totalMarks: customTotalMarksEnabled ? customTotalMarks : undefined,
        exerciseCode: exerciseCode.trim() || undefined,
        resultPublicationMode,
        publishNow,
      });
      setBanner(
        `Created exercise ${res.exercise.exerciseCode} (${res.exercise.title}) with status ${res.exercise.status}.`,
      );
      setCreateOpen(false);
      await loadAll();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to create programming exercise.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (ex: ProgrammingExercise, nextStatus: ExerciseStatus) => {
    if (!token) return;
    setStatusUpdatingId(ex.id);
    setError(null);
    try {
      await facultyService.setExerciseStatus(token, ex.id, nextStatus);
      setBanner(`Exercise ${ex.exerciseCode} is now ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update examination status.');
    } finally {
      setStatusUpdatingId(null);
    }
  };

  if (loading && exercises.length === 0) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Programming Examinations · Unique Exercise Codes
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Programming Exercises
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assemble timed coding examinations with start/end windows, attempt limits, randomization, unique access codes, and result publication rules.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Exercise
        </button>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}
      {error && <ErrorState message={error} onRetry={() => void loadAll()} />}

      {exercises.length === 0 ? (
        <EmptyState
          title="No programming exercises created"
          description="Select questions from your bank and generate a unique exercise code for your assigned section."
          actionLabel="Create Exercise"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {exercises.map((ex) => (
            <article key={ex.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-blue-700">{ex.exerciseCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{ex.subjectCode}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        ex.status === 'Published'
                          ? 'text-emerald-700'
                          : ex.status === 'Closed'
                            ? 'text-slate-600'
                            : 'text-amber-700'
                      }`}
                    >
                      {ex.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ex.scheduledFor}</span>
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">{ex.title}</h2>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 tabular-nums">
                    <span>Cohort: {ex.targetSummary}</span>
                    <span>{ex.questionIds.length} Question(s)</span>
                    <span>{ex.totalMarks} Total Marks</span>
                    <span>{ex.durationMinutes} Minutes</span>
                    <span>Max {ex.attemptLimit} Attempt(s)</span>
                    <span>
                      Results:{' '}
                      {ex.resultPublicationMode === 'total_only'
                        ? 'Total marks only'
                        : 'Total marks + test-case performance'}
                    </span>
                    {ex.randomizeQuestions && (
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <Shuffle className="h-3 w-3" />
                        Randomized Order
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {ex.status !== 'Published' && (
                    <button
                      type="button"
                      disabled={statusUpdatingId === ex.id}
                      onClick={() => void handleStatusChange(ex, 'Published')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Publish Exam
                    </button>
                  )}
                  {ex.status === 'Published' && (
                    <button
                      type="button"
                      disabled={statusUpdatingId === ex.id}
                      onClick={() => void handleStatusChange(ex, 'Closed')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Close Exam
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/faculty/results')}
                    className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    View Results
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Exercise Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Programming Exercise"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Create Programming Examination
                </h2>
                <p className="text-xs text-slate-500">
                  Configure schedule window, marks, target sections/students, unique access code, and result visibility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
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

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ex-subject" className="block text-xs font-semibold text-slate-700">
                    Assigned Subject
                  </label>
                  <select
                    id="ex-subject"
                    value={subjectId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSubjectId(nextId);
                      setSelectedQuestionIds([]);
                      setTargetSectionIds([]);
                      setTargetStudentIds([]);
                      void handleGenerateCode(nextId);
                    }}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    {uniqueSubjects.map((s) => (
                      <option key={s.subjectId} value={s.subjectId}>
                        {s.subjectCode} · {s.subjectTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ex-code" className="block text-xs font-semibold text-slate-700">
                    Unique Exercise Code
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="ex-code"
                      type="text"
                      value={exerciseCode}
                      onChange={(e) => setExerciseCode(e.target.value.toUpperCase())}
                      placeholder="EX-CS302-XXXX"
                      className="h-9 flex-1 rounded-lg border border-slate-300 px-3 font-mono text-xs font-semibold uppercase text-slate-900"
                    />
                    <button
                      type="button"
                      disabled={generatingCode || !subjectId}
                      onClick={() => void handleGenerateCode(subjectId)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${generatingCode ? 'animate-spin' : ''}`} />
                      Generate Code
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="ex-title" className="block text-xs font-semibold text-slate-700">
                  Examination Title
                </label>
                <input
                  id="ex-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Graph Shortest Path Lab Assessment"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                />
              </div>

              {/* Start and End Time */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ex-start-time" className="block text-xs font-semibold text-slate-700">
                    Start Time
                  </label>
                  <input
                    id="ex-start-time"
                    type="datetime-local"
                    required
                    value={startTimeInput}
                    onChange={(e) => setStartTimeInput(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="ex-end-time" className="block text-xs font-semibold text-slate-700">
                    End Time
                  </label>
                  <input
                    id="ex-end-time"
                    type="datetime-local"
                    required
                    value={endTimeInput}
                    onChange={(e) => setEndTimeInput(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900"
                  />
                </div>
              </div>

              {/* Select Questions */}
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">
                    Select Programming Questions ({selectedQuestionIds.length} selected)
                  </p>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    Auto-Sum: {autoSumMarks} Marks
                  </span>
                </div>
                {subjectQuestions.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-700">
                    No questions authored for this subject yet. Create questions first.
                  </p>
                ) : (
                  <div className="mt-1.5 max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                    {subjectQuestions.map((q) => (
                      <label
                        key={q.id}
                        className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-slate-50"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={selectedQuestionIds.includes(q.id)}
                            onChange={() =>
                              toggleId(selectedQuestionIds, setSelectedQuestionIds, q.id)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-blue-700"
                          />
                          <span className="font-medium text-slate-900">{q.title}</span>
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {q.difficulty} · {q.marks}m · {q.supportedLanguages.join('/')}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Assignment Target Mode */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">Assign To</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetMode('Sections');
                      setTargetStudentIds([]);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      targetMode === 'Sections'
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Assigned Sections
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetMode('SelectedStudents');
                      setTargetStudentIds([]);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      targetMode === 'SelectedStudents'
                        ? 'border-blue-700 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    Individual Students Only
                  </button>
                </div>

                {targetMode === 'Sections' && (
                  <div className="flex flex-wrap gap-2">
                    {subjectSections.map((alloc) => (
                      <label
                        key={alloc.sectionId}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={targetSectionIds.includes(alloc.sectionId)}
                          onChange={() => {
                            toggleId(targetSectionIds, setTargetSectionIds, alloc.sectionId);
                            setTargetStudentIds([]);
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                        />
                        <span>
                          {alloc.yearLabel} · {alloc.sectionName}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {filteredStudentsForTarget.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {targetMode === 'Sections'
                        ? 'Optional: narrow down to specific students within the selected sections (leave unchecked for entire sections)'
                        : 'Select individual students from assigned sections'}
                    </p>
                    <div className="mt-1.5 max-h-32 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                      {filteredStudentsForTarget.map((stu) => (
                        <label
                          key={stu.id}
                          className="flex cursor-pointer items-center justify-between px-3 py-1.5 text-xs hover:bg-slate-50"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={targetStudentIds.includes(stu.id)}
                              onChange={() =>
                                toggleId(targetStudentIds, setTargetStudentIds, stu.id)
                              }
                              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                            />
                            <span>{stu.fullName}</span>
                          </span>
                          <span className="font-mono text-slate-500">
                            {stu.registerNumber} · {stu.sectionName}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ex-duration" className="block text-xs font-semibold text-slate-700">
                    Duration (Minutes)
                  </label>
                  <input
                    id="ex-duration"
                    type="number"
                    min={1}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ex-attempts" className="block text-xs font-semibold text-slate-700">
                    Attempt Limit
                  </label>
                  <input
                    id="ex-attempts"
                    type="number"
                    min={1}
                    max={10}
                    value={attemptLimit}
                    onChange={(e) => setAttemptLimit(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="ex-marks" className="block text-xs font-semibold text-slate-700">
                      Total Marks
                    </label>
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={customTotalMarksEnabled}
                        onChange={(e) => setCustomTotalMarksEnabled(e.target.checked)}
                        className="h-3 w-3 rounded border-slate-300"
                      />
                      Custom
                    </label>
                  </div>
                  <input
                    id="ex-marks"
                    type="number"
                    min={1}
                    max={500}
                    disabled={!customTotalMarksEnabled}
                    value={customTotalMarksEnabled ? customTotalMarks : autoSumMarks}
                    onChange={(e) => setCustomTotalMarks(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>

              {/* Result Publication Configuration */}
              <div>
                <p className="text-xs font-semibold text-slate-700">Result Publication Policy</p>
                <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
                      resultPublicationMode === 'total_only'
                        ? 'border-blue-700 bg-blue-50/60'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="create-result-mode"
                      checked={resultPublicationMode === 'total_only'}
                      onChange={() => setResultPublicationMode('total_only')}
                      className="mt-0.5 h-3.5 w-3.5 text-blue-700"
                    />
                    <span>
                      <strong className="block text-slate-900">Total marks only</strong>
                      <span className="text-slate-500">
                        Hide per-question test-case counts from students.
                      </span>
                    </span>
                  </label>
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs ${
                      resultPublicationMode === 'total_with_breakdown'
                        ? 'border-blue-700 bg-blue-50/60'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="create-result-mode"
                      checked={resultPublicationMode === 'total_with_breakdown'}
                      onChange={() => setResultPublicationMode('total_with_breakdown')}
                      className="mt-0.5 h-3.5 w-3.5 text-blue-700"
                    />
                    <span>
                      <strong className="block text-slate-900">
                        Total marks plus test-case performance
                      </strong>
                      <span className="text-slate-500">
                        Share passed/total test counts &amp; verdicts after publication.
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={randomizeQuestions}
                    onChange={(e) => setRandomizeQuestions(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>Randomize question order per student</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={publishNow}
                    onChange={(e) => setPublishNow(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <span>Publish examination immediately</span>
                </label>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Examination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
