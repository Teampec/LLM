import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type {
  FacultyAssignedSubjectAllocation,
  ProgrammingQuestion,
  QuestionDifficulty,
  QuestionTestCase,
  SupportedProgrammingLanguage,
} from '../../shared/facultyTypes';
import { SUPPORTED_LANGUAGES } from '../../utils/examHelpers';
import { validateQuestionInput } from '../../utils/facultyHelpers';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

function makeEmptyTestCase(prefix: string): QuestionTestCase {
  return {
    id: `${prefix}_${Math.random().toString(36).slice(2, 7)}`,
    input: '',
    expectedOutput: '',
    explanation: '',
  };
}

export function FacultyQuestionsPage() {
  const { token } = useAuth();
  const [questions, setQuestions] = useState<ProgrammingQuestion[]>([]);
  const [allocations, setAllocations] = useState<FacultyAssignedSubjectAllocation[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | QuestionDifficulty>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Authoring Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('Medium');
  const [problemStatement, setProblemStatement] = useState('');
  const [inputFormat, setInputFormat] = useState('');
  const [outputFormat, setOutputFormat] = useState('');
  const [constraints, setConstraints] = useState('');
  const [marks, setMarks] = useState(20);
  const [timeLimitMs, setTimeLimitMs] = useState(1500);
  const [memoryLimitMb, setMemoryLimitMb] = useState(256);
  const [supportedLanguages, setSupportedLanguages] = useState<SupportedProgrammingLanguage[]>([
    ...SUPPORTED_LANGUAGES,
  ]);
  const [sampleTestCases, setSampleTestCases] = useState<QuestionTestCase[]>([
    makeEmptyTestCase('s'),
  ]);
  const [hiddenTestCases, setHiddenTestCases] = useState<QuestionTestCase[]>([
    makeEmptyTestCase('h'),
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [qRes, sRes] = await Promise.all([
        facultyService.getQuestions(token, subjectFilter),
        facultyService.getSubjects(token),
      ]);
      setQuestions(qRes.questions);
      setAllocations(sRes.allocations);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load programming question bank.');
    } finally {
      setLoading(false);
    }
  }, [subjectFilter, token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const visibleQuestions = useMemo(() => {
    return questions.filter(
      (q) => difficultyFilter === 'ALL' || q.difficulty === difficultyFilter,
    );
  }, [difficultyFilter, questions]);

  const openCreateModal = () => {
    setEditingId(null);
    setSubjectId(uniqueSubjects[0]?.subjectId ?? '');
    setTopic('');
    setTitle('');
    setDifficulty('Medium');
    setProblemStatement('');
    setInputFormat('');
    setOutputFormat('');
    setConstraints('');
    setMarks(20);
    setTimeLimitMs(1500);
    setMemoryLimitMb(256);
    setSupportedLanguages([...SUPPORTED_LANGUAGES]);
    setSampleTestCases([makeEmptyTestCase('s')]);
    setHiddenTestCases([makeEmptyTestCase('h')]);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditModal = (q: ProgrammingQuestion) => {
    setEditingId(q.id);
    setSubjectId(q.subjectId);
    setTopic(q.topic);
    setTitle(q.title);
    setDifficulty(q.difficulty);
    setProblemStatement(q.problemStatement);
    setInputFormat(q.inputFormat);
    setOutputFormat(q.outputFormat);
    setConstraints(q.constraints);
    setMarks(q.marks);
    setTimeLimitMs(q.timeLimitMs);
    setMemoryLimitMb(q.memoryLimitMb ?? 256);
    setSupportedLanguages(
      q.supportedLanguages && q.supportedLanguages.length > 0
        ? [...q.supportedLanguages]
        : [...SUPPORTED_LANGUAGES],
    );
    setSampleTestCases(q.sampleTestCases.map((tc) => ({ ...tc })));
    setHiddenTestCases(q.hiddenTestCases.map((tc) => ({ ...tc })));
    setFormError(null);
    setEditorOpen(true);
  };

  const toggleLanguage = (lang: SupportedProgrammingLanguage) => {
    setSupportedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((item) => item !== lang) : [...prev, lang],
    );
  };

  const updateCaseField = (
    kind: 'sample' | 'hidden',
    idx: number,
    field: 'input' | 'expectedOutput' | 'explanation',
    value: string,
  ) => {
    const setter = kind === 'sample' ? setSampleTestCases : setHiddenTestCases;
    setter((prev) =>
      prev.map((tc, i) => (i === idx ? { ...tc, [field]: value } : tc)),
    );
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setFormError(null);

    const payload = {
      subjectId,
      topic,
      title,
      difficulty,
      problemStatement,
      inputFormat,
      outputFormat,
      constraints,
      sampleTestCases,
      hiddenTestCases,
      marks,
      timeLimitMs,
      memoryLimitMb,
      supportedLanguages,
    };

    const validationError = validateQuestionInput(payload);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const res = await facultyService.updateQuestion(token, editingId, payload);
        setBanner(`Updated programming question "${res.question.title}".`);
      } else {
        const res = await facultyService.createQuestion(token, payload);
        setBanner(`Created programming question "${res.question.title}" in ${res.question.subjectCode}.`);
      }
      setEditorOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save programming question.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && questions.length === 0) {
    return <LoadingSkeleton rows={4} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Assessment Authoring · Assigned Subjects Only
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Programming Questions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Author coding challenges with problem statements, I/O specifications, memory/time limits, supported languages, and hidden evaluation suites.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={uniqueSubjects.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Question
        </button>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}
      {error && <ErrorState message={error} onRetry={() => void loadData()} />}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="q-subject-filter" className="text-xs font-medium text-slate-600">
              Subject:
            </label>
            <select
              id="q-subject-filter"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
            >
              <option value="ALL">All Assigned Subjects ({uniqueSubjects.length})</option>
              {uniqueSubjects.map((s) => (
                <option key={s.subjectId} value={s.subjectId}>
                  {s.subjectCode} · {s.subjectTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['ALL', 'Easy', 'Medium', 'Hard'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficultyFilter(level)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  difficultyFilter === level
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level === 'ALL' ? 'All Levels' : level}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500 tabular-nums">
          Showing {visibleQuestions.length} question{visibleQuestions.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Question Bank List */}
      {visibleQuestions.length === 0 ? (
        <EmptyState
          title="No programming questions match this filter"
          description="Create a question with sample and hidden test cases for your assigned subject."
          actionLabel="Create Question"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleQuestions.map((q) => (
            <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-blue-700">{q.subjectCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        q.difficulty === 'Hard'
                          ? 'text-red-700'
                          : q.difficulty === 'Medium'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {q.difficulty}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{q.marks} Marks</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{q.timeLimitMs} ms</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{q.memoryLimitMb} MB</span>
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-slate-900">{q.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{q.problemStatement}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 tabular-nums">
                    <span>Constraints: {q.constraints}</span>
                    <span aria-hidden="true">·</span>
                    <span>Languages: {q.supportedLanguages.join(', ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.sampleTestCases.length} Sample Case(s)</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.hiddenTestCases.length} Hidden Server Case(s)</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal(q)}
                  aria-label={`Edit question ${q.title}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Question
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Question Authoring / Editing Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Programming Question' : 'Create Programming Question'}
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingId ? 'Edit Programming Question' : 'Create Programming Question'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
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

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="q-subject" className="block text-xs font-semibold text-slate-700">
                    Assigned Subject
                  </label>
                  <select
                    id="q-subject"
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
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
                  <label htmlFor="q-topic" className="block text-xs font-semibold text-slate-700">
                    Topic
                  </label>
                  <input
                    id="q-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Dynamic Programming"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="q-difficulty" className="block text-xs font-semibold text-slate-700">
                    Difficulty
                  </label>
                  <select
                    id="q-difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
                <div className="sm:col-span-2">
                  <label htmlFor="q-title" className="block text-xs font-semibold text-slate-700">
                    Question Title
                  </label>
                  <input
                    id="q-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Minimum Spanning Tree Cost"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="q-marks" className="block text-xs font-semibold text-slate-700">
                    Marks
                  </label>
                  <input
                    id="q-marks"
                    type="number"
                    min={1}
                    max={100}
                    value={marks}
                    onChange={(e) => setMarks(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="q-limit" className="block text-xs font-semibold text-slate-700">
                    Time Limit (ms)
                  </label>
                  <input
                    id="q-limit"
                    type="number"
                    min={200}
                    max={15000}
                    step={100}
                    value={timeLimitMs}
                    onChange={(e) => setTimeLimitMs(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="q-memory" className="block text-xs font-semibold text-slate-700">
                    Memory Limit (MB)
                  </label>
                  <input
                    id="q-memory"
                    type="number"
                    min={32}
                    max={2048}
                    step={32}
                    value={memoryLimitMb}
                    onChange={(e) => setMemoryLimitMb(Number(e.target.value))}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <p className="block text-xs font-semibold text-slate-700">
                  Supported Languages ({supportedLanguages.length} selected)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const checked = supportedLanguages.includes(lang);
                    return (
                      <label
                        key={lang}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-blue-700 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLanguage(lang)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                        />
                        <span>{lang}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="q-statement" className="block text-xs font-semibold text-slate-700">
                  Problem Statement
                </label>
                <textarea
                  id="q-statement"
                  rows={3}
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="q-input-fmt" className="block text-xs font-semibold text-slate-700">
                    Input Format
                  </label>
                  <textarea
                    id="q-input-fmt"
                    rows={2}
                    value={inputFormat}
                    onChange={(e) => setInputFormat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="q-output-fmt" className="block text-xs font-semibold text-slate-700">
                    Output Format
                  </label>
                  <textarea
                    id="q-output-fmt"
                    rows={2}
                    value={outputFormat}
                    onChange={(e) => setOutputFormat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="q-constraints" className="block text-xs font-semibold text-slate-700">
                  Constraints
                </label>
                <input
                  id="q-constraints"
                  type="text"
                  value={constraints}
                  onChange={(e) => setConstraints(e.target.value)}
                  placeholder="e.g. 1 <= N <= 10^5, 0 <= W <= 10^4"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs text-slate-900"
                />
              </div>

              {/* Sample Test Cases */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-800">Sample Test Cases (Visible)</h3>
                  <button
                    type="button"
                    onClick={() => setSampleTestCases((prev) => [...prev, makeEmptyTestCase('s')])}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    + Add Sample Case
                  </button>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {sampleTestCases.map((tc, idx) => (
                    <div key={tc.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`sample-input-${idx}`}
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Sample Input #{idx + 1}
                        </label>
                        <textarea
                          id={`sample-input-${idx}`}
                          rows={2}
                          value={tc.input}
                          onChange={(e) => updateCaseField('sample', idx, 'input', e.target.value)}
                          className="mt-1 w-full rounded border border-slate-300 bg-white p-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`sample-output-${idx}`}
                            className="block text-[11px] font-medium text-slate-600"
                          >
                            Expected Output #{idx + 1}
                          </label>
                          {sampleTestCases.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSampleTestCases((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove sample case ${idx + 1}`}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <textarea
                          id={`sample-output-${idx}`}
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            updateCaseField('sample', idx, 'expectedOutput', e.target.value)
                          }
                          className="mt-1 w-full rounded border border-slate-300 bg-white p-2 font-mono text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hidden Test Cases */}
              <div className="border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-800">
                    Hidden Test Cases (Server Evaluation Only · Never Sent to Browser)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setHiddenTestCases((prev) => [...prev, makeEmptyTestCase('h')])}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    + Add Hidden Case
                  </button>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {hiddenTestCases.map((tc, idx) => (
                    <div key={tc.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`hidden-input-${idx}`}
                          className="block text-[11px] font-medium text-slate-600"
                        >
                          Hidden Input #{idx + 1}
                        </label>
                        <textarea
                          id={`hidden-input-${idx}`}
                          rows={2}
                          value={tc.input}
                          onChange={(e) => updateCaseField('hidden', idx, 'input', e.target.value)}
                          className="mt-1 w-full rounded border border-slate-300 bg-white p-2 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`hidden-output-${idx}`}
                            className="block text-[11px] font-medium text-slate-600"
                          >
                            Expected Output #{idx + 1}
                          </label>
                          {hiddenTestCases.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setHiddenTestCases((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove hidden case ${idx + 1}`}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <textarea
                          id={`hidden-output-${idx}`}
                          rows={2}
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            updateCaseField('hidden', idx, 'expectedOutput', e.target.value)
                          }
                          className="mt-1 w-full rounded border border-slate-300 bg-white p-2 font-mono text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Question' : 'Create Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
