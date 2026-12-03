import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Code2,
  History,
  Info,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { SupportedProgrammingLanguage } from '../../shared/facultyTypes';
import type {
  ExecutionServiceStatusInfo,
  StudentExerciseListItem,
  StudentExerciseSessionPayload,
  StudentExerciseSubmissionSummary,
  StudentExerciseValidationResult,
  StudentSampleRunResult,
} from '../../shared/studentTypes';
import { getStarterCodeTemplate, isSupportedLanguage } from '../../utils/examHelpers';
import { MonacoCodeEditor } from '../common/MonacoCodeEditor';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

function formatCountdownClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function StudentExercisesPage() {
  const { token } = useAuth();
  const [exercises, setExercises] = useState<StudentExerciseListItem[]>([]);
  const [executionService, setExecutionService] = useState<ExecutionServiceStatusInfo | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [validation, setValidation] = useState<StudentExerciseValidationResult | null>(null);
  const [activeSession, setActiveSession] = useState<StudentExerciseSessionPayload | null>(null);
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<
    Record<string, { language: SupportedProgrammingLanguage; sourceCode: string }>
  >({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [sampleRunResult, setSampleRunResult] = useState<StudentSampleRunResult | null>(null);
  const [runningSample, setRunningSample] = useState(false);
  const [recentSubmission, setRecentSubmission] = useState<{
    exerciseCode: string;
    summary: StudentExerciseSubmissionSummary;
  } | null>(null);
  const [historyExercise, setHistoryExercise] = useState<StudentExerciseListItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const sessionSubmitLockRef = useRef<string | null>(null);
  const autosaveTimeoutRef = useRef<number | null>(null);

  const loadExercises = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getExercises(token);
      setExercises(res.exercises);
      setExecutionService(res.executionService);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load programming exercises.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const flushAutosave = useCallback(
    async (questionId: string, language: SupportedProgrammingLanguage, sourceCode: string) => {
      if (!token || !activeSession) return;
      setAutosaveStatus('saving');
      try {
        const res = await studentService.autosaveExerciseCode(
          token,
          activeSession.exercise.id,
          activeSession.sessionId,
          { questionId, language, sourceCode },
        );
        setLastSavedAt(res.savedAt);
        setRemainingSeconds(res.remainingSeconds);
        setAutosaveStatus('saved');
      } catch {
        setAutosaveStatus('error');
      }
    },
    [activeSession, token],
  );

  // Debounced autosave when sourceCode changes inside active workspace
  const scheduleAutosave = useCallback(
    (questionId: string, language: SupportedProgrammingLanguage, sourceCode: string) => {
      if (autosaveTimeoutRef.current !== null) {
        window.clearTimeout(autosaveTimeoutRef.current);
      }
      autosaveTimeoutRef.current = window.setTimeout(() => {
        void flushAutosave(questionId, language, sourceCode);
      }, 1500);
    },
    [flushAutosave],
  );

  useEffect(() => {
    return () => {
      if (autosaveTimeoutRef.current !== null) {
        window.clearTimeout(autosaveTimeoutRef.current);
      }
    };
  }, []);

  const handleSubmitExamination = useCallback(
    async (autoSubmitted = false) => {
      if (!token || !activeSession) return;
      if (sessionSubmitLockRef.current === activeSession.sessionId) {
        return;
      }
      sessionSubmitLockRef.current = activeSession.sessionId;
      if (autosaveTimeoutRef.current !== null) {
        window.clearTimeout(autosaveTimeoutRef.current);
      }
      setBusy(true);
      setActionError(null);
      try {
        const latestAnswers = answersRef.current;
        const payloadAnswers = activeSession.questions.map((q) => ({
          questionId: q.id,
          language: latestAnswers[q.id]?.language ?? q.supportedLanguages[0] ?? 'Python',
          sourceCode: latestAnswers[q.id]?.sourceCode ?? '',
        }));
        const res = await studentService.submitExercise(
          token,
          activeSession.exercise.id,
          payloadAnswers,
          { sessionId: activeSession.sessionId, autoSubmitted },
        );
        setExercises((prev) =>
          prev.map((item) => (item.id === res.exercise.id ? res.exercise : item)),
        );
        setRecentSubmission({
          exerciseCode: res.exercise.exerciseCode,
          summary: res.submission,
        });
        setActiveSession(null);
        setSampleRunResult(null);
      } catch (err) {
        sessionSubmitLockRef.current = null;
        setActionError(err instanceof ApiError ? err.message : 'Unable to submit examination.');
      } finally {
        setBusy(false);
      }
    },
    [activeSession, token],
  );

  // Server-controlled countdown timer + automatic deadline submission at 00:00
  useEffect(() => {
    if (!activeSession) return;
    const serverOffsetMs = Date.parse(activeSession.serverNow) - Date.now();
    const expiryMs = Date.parse(activeSession.expiresAt);

    const tick = () => {
      const estimatedServerNow = Date.now() + serverOffsetMs;
      const secsLeft = Math.max(0, Math.floor((expiryMs - estimatedServerNow) / 1000));
      setRemainingSeconds(secsLeft);
      if (secsLeft <= 0 && sessionSubmitLockRef.current !== activeSession.sessionId) {
        void handleSubmitExamination(true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [activeSession, handleSubmitExamination]);

  const handleValidateCode = async (overrideCode?: string) => {
    if (!token) return;
    const code = (overrideCode ?? codeInput).trim().toUpperCase();
    if (!code) {
      setActionError('Enter a valid unique exercise code (e.g. EX-CS302-48F1).');
      return;
    }
    setCodeInput(code);
    setBusy(true);
    setActionError(null);
    setRecentSubmission(null);
    try {
      const res = await studentService.validateExerciseCode(token, code);
      setValidation(res);
      setExecutionService(res.executionService);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to validate exercise code.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartExam = async (exerciseId: string) => {
    if (!token) return;
    setBusy(true);
    setActionError(null);
    setSampleRunResult(null);
    sessionSubmitLockRef.current = null;
    try {
      const session = await studentService.startExercise(token, exerciseId);
      const initialAnswers: Record<
        string,
        { language: SupportedProgrammingLanguage; sourceCode: string }
      > = {};

      for (const q of session.questions) {
        const saved = session.savedAnswers[q.id];
        const fallbackLang: SupportedProgrammingLanguage = q.supportedLanguages[0] ?? 'Python';
        const chosenLang =
          saved && isSupportedLanguage(saved.language) && q.supportedLanguages.includes(saved.language)
            ? saved.language
            : fallbackLang;
        initialAnswers[q.id] = {
          language: chosenLang,
          sourceCode: saved?.sourceCode ?? getStarterCodeTemplate(chosenLang, q.title),
        };
      }

      setAnswers(initialAnswers);
      setSelectedQuestionIdx(0);
      setRemainingSeconds(session.remainingSeconds);
      setLastSavedAt(session.resumed ? session.serverNow : null);
      setAutosaveStatus(session.resumed ? 'saved' : 'idle');
      setExecutionService(session.executionService);
      setActiveSession(session);
      setValidation(null);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to start examination.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunSample = async () => {
    if (!token || !activeSession) return;
    const q = activeSession.questions[selectedQuestionIdx];
    if (!q) return;
    const current = answers[q.id];
    const lang = current?.language ?? q.supportedLanguages[0] ?? 'Python';
    const sourceCode = current?.sourceCode ?? '';

    setRunningSample(true);
    setActionError(null);
    try {
      const result = await studentService.runSampleTests(
        token,
        activeSession.exercise.id,
        activeSession.sessionId,
        {
          questionId: q.id,
          language: lang,
          sourceCode,
        },
      );
      setSampleRunResult(result);
      setAutosaveStatus('saved');
      setLastSavedAt(new Date().toISOString());
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to run sample tests.');
    } finally {
      setRunningSample(false);
    }
  };

  const handleSwitchQuestion = (nextIdx: number) => {
    if (activeSession) {
      const currentQ = activeSession.questions[selectedQuestionIdx];
      const currentAns = currentQ ? answers[currentQ.id] : undefined;
      if (currentQ && currentAns) {
        void flushAutosave(currentQ.id, currentAns.language, currentAns.sourceCode);
      }
    }
    setSelectedQuestionIdx(nextIdx);
    setSampleRunResult(null);
  };

  if (loading && exercises.length === 0) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadExercises()} />;
  }

  // Active Examination Workspace
  if (activeSession) {
    const activeQuestion = activeSession.questions[selectedQuestionIdx];
    const currentAnswer = activeQuestion ? answers[activeQuestion.id] : undefined;
    const allowedLanguages =
      activeQuestion?.supportedLanguages && activeQuestion.supportedLanguages.length > 0
        ? activeQuestion.supportedLanguages
        : (['Python'] as SupportedProgrammingLanguage[]);
    const currentLanguage: SupportedProgrammingLanguage =
      currentAnswer && allowedLanguages.includes(currentAnswer.language)
        ? currentAnswer.language
        : allowedLanguages[0];

    const isLowTime = remainingSeconds <= 300 && remainingSeconds > 60;
    const isCriticalTime = remainingSeconds <= 60;

    return (
      <div className="space-y-4">
        {/* Examination Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="font-mono text-xs font-semibold text-blue-700">
              {activeSession.exercise.exerciseCode} · Attempt #{activeSession.attemptNumber} of{' '}
              {activeSession.exercise.attemptLimit}
              {activeSession.resumed ? ' · Session Resumed' : ''}
            </p>
            <h1 className="mt-0.5 font-display text-lg font-bold text-slate-900">
              {activeSession.exercise.title}
            </h1>
            <p className="text-xs text-slate-500">
              {activeSession.exercise.subjectCode} · {activeSession.exercise.durationMinutes} min server timer ·{' '}
              {activeSession.exercise.totalMarks} Total Marks
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              data-testid="exam-autosave-status"
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5 text-slate-400" />
              {autosaveStatus === 'saving'
                ? 'Autosaving...'
                : autosaveStatus === 'saved' && lastSavedAt
                  ? `Saved ${lastSavedAt.slice(11, 19)} UTC`
                  : autosaveStatus === 'error'
                    ? 'Autosave retrying'
                    : 'Autosave Ready'}
            </span>

            <span
              data-testid="exam-countdown-timer"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                isCriticalTime
                  ? 'border-red-300 bg-red-50 text-red-800'
                  : isLowTime
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatCountdownClock(remainingSeconds)}
            </span>

            <button
              type="button"
              onClick={() => {
                if (activeQuestion && currentAnswer) {
                  void flushAutosave(
                    activeQuestion.id,
                    currentLanguage,
                    currentAnswer.sourceCode,
                  );
                }
                setActiveSession(null);
                void loadExercises();
              }}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Exit Workspace
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSubmitExamination(false)}
              className="h-9 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {busy ? 'Submitting...' : 'Submit Examination'}
            </button>
          </div>
        </div>

        {/* Execution Service Notice (Honest Demonstration vs Isolated Sandbox) */}
        {!activeSession.executionService.connected && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <strong>Demonstration Mode:</strong> External isolated code execution service is not connected. Running sample tests performs static syntax/diagnostic previews only — untrusted student code is never executed on the main CMS server.
            </div>
          </div>
        )}

        {actionError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {actionError}
          </div>
        )}

        {/* Question Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {activeSession.questions.map((q, idx) => {
            const ans = answers[q.id];
            const edited = ans && !ans.sourceCode.includes('Write your solution here');
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => handleSwitchQuestion(idx)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  idx === selectedQuestionIdx
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>
                  Q{idx + 1}. {q.title} ({q.marks}m)
                </span>
                {edited && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </button>
            );
          })}
        </div>

        {activeQuestion && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Problem Statement Panel */}
            <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {activeQuestion.topic} · {activeQuestion.difficulty} · {activeQuestion.marks} Marks ·{' '}
                  {activeQuestion.timeLimitMs}ms · {activeQuestion.memoryLimitMb}MB
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                  {activeQuestion.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Allowed Languages: {allowedLanguages.join(', ')}
                </p>
              </div>

              <div className="space-y-3 text-sm text-slate-700">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Problem Statement</h3>
                  <p className="mt-1 leading-relaxed">{activeQuestion.problemStatement}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Input Format</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeQuestion.inputFormat}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Output Format</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeQuestion.outputFormat}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Constraints</h3>
                  <p className="mt-1 font-mono text-xs text-slate-700">
                    {activeQuestion.constraints}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900">Sample Test Cases</h3>
                  <span className="text-[11px] text-slate-500">
                    + {activeQuestion.hiddenTestCaseCount} hidden server test(s)
                  </span>
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {activeQuestion.sampleTestCases.map((tc, i) => (
                    <div
                      key={tc.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs"
                    >
                      <p className="font-semibold text-slate-700">Sample #{i + 1}</p>
                      <p className="mt-1 text-slate-600">
                        <span className="font-semibold text-slate-800">Input:</span>{' '}
                        {tc.input.replace(/\n/g, ' ↵ ')}
                      </p>
                      <p className="mt-1 text-slate-600">
                        <span className="font-semibold text-slate-800">Expected:</span>{' '}
                        {tc.expectedOutput}
                      </p>
                      {tc.explanation && (
                        <p className="mt-1 font-sans text-[11px] text-slate-500">
                          {tc.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Monaco Code Editor + Sample Test Output */}
            <section className="flex flex-col rounded-xl border border-slate-200 bg-white lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-blue-700" />
                  <label htmlFor="exam-lang-select" className="text-xs font-semibold text-slate-700">
                    Language
                  </label>
                  <select
                    id="exam-lang-select"
                    value={currentLanguage}
                    onChange={(e) => {
                      const nextLang = e.target.value as SupportedProgrammingLanguage;
                      const starter = getStarterCodeTemplate(nextLang, activeQuestion.title);
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQuestion.id]: {
                          language: nextLang,
                          sourceCode: starter,
                        },
                      }));
                      scheduleAutosave(activeQuestion.id, nextLang, starter);
                    }}
                    className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
                  >
                    {allowedLanguages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      const resetCode = getStarterCodeTemplate(
                        currentLanguage,
                        activeQuestion.title,
                      );
                      setAnswers((prev) => ({
                        ...prev,
                        [activeQuestion.id]: {
                          language: currentLanguage,
                          sourceCode: resetCode,
                        },
                      }));
                      scheduleAutosave(activeQuestion.id, currentLanguage, resetCode);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset Template
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={runningSample || busy}
                    onClick={() => void handleRunSample()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5 text-emerald-700" />
                    {runningSample ? 'Running...' : 'Run'}
                  </button>
                </div>
              </div>

              <MonacoCodeEditor
                language={currentLanguage}
                value={currentAnswer?.sourceCode ?? ''}
                onChange={(nextValue) => {
                  setAnswers((prev) => ({
                    ...prev,
                    [activeQuestion.id]: {
                      language: currentLanguage,
                      sourceCode: nextValue,
                    },
                  }));
                  scheduleAutosave(activeQuestion.id, currentLanguage, nextValue);
                }}
              />

              {/* Sample Runner & Diagnostics Console */}
              <div className="border-t border-slate-200 bg-slate-50 p-4 rounded-b-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">Sample Test Results</p>
                  {sampleRunResult && (
                    <span
                      className={`font-mono text-xs font-semibold ${
                        sampleRunResult.verdict === 'Accepted' ||
                        sampleRunResult.verdict === 'Demonstration Preview'
                          ? 'text-emerald-700'
                          : sampleRunResult.verdict === 'Partial'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {sampleRunResult.verdict} ({sampleRunResult.language})
                      {sampleRunResult.executionTimeMs !== null
                        ? ` · ${sampleRunResult.executionTimeMs}ms`
                        : ''}
                    </span>
                  )}
                </div>

                {!sampleRunResult ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Click &ldquo;Run&rdquo; to evaluate your code against visible sample inputs. Hidden evaluation test cases execute strictly on the server upon submission.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    {!sampleRunResult.serviceConnected && (
                      <p className="rounded border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">
                        {sampleRunResult.notice}
                      </p>
                    )}

                    {sampleRunResult.compileError && (
                      <pre className="overflow-x-auto rounded-lg border border-red-200 bg-red-50 p-2.5 font-mono text-xs text-red-800 whitespace-pre-wrap">
                        {sampleRunResult.compileError}
                      </pre>
                    )}

                    {sampleRunResult.runtimeError && (
                      <pre className="overflow-x-auto rounded-lg border border-amber-200 bg-amber-50 p-2.5 font-mono text-xs text-amber-900 whitespace-pre-wrap">
                        {sampleRunResult.runtimeError}
                      </pre>
                    )}

                    <ul className="space-y-2">
                      {sampleRunResult.cases.map((sr, i) => (
                        <li
                          key={sr.testCaseId}
                          className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div className="min-w-0 font-mono">
                            <p className="text-[11px] font-semibold text-slate-700">
                              Sample #{i + 1} · Input: {sr.input.replace(/\n/g, ' ↵ ')}
                            </p>
                            <p className="mt-0.5 text-slate-600">
                              Expected: {sr.expectedOutput} · Output: {sr.actualOutput}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 font-semibold ${
                              sr.passed ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {sr.passed ? 'Passed' : 'Not Matched'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          Programming Examination Portal · Authorized Cohort Assessments
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
          Exercises &amp; Coding Examinations
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter a faculty-issued exercise code to verify eligibility, review examination instructions, and launch your timed workspace.
        </p>
      </div>

      {executionService && !executionService.connected && (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <div>
            <strong>Execution Environment:</strong> {executionService.statusLabel}. External sandbox microservice endpoint is decoupled from exam management; local code previews do not execute untrusted code on the CMS server.
          </div>
        </div>
      )}

      {/* Exercise Code Validator */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Enter Unique Exercise Code</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Format example: <span className="font-mono font-semibold text-slate-700">EX-CS302-48F1</span>
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleValidateCode();
          }}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            aria-label="Unique exercise code"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Enter exercise code (e.g. EX-CS302-48F1)"
            className="h-10 w-full max-w-sm rounded-lg border border-slate-300 px-3.5 font-mono text-sm text-slate-900 uppercase placeholder:normal-case"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="h-4 w-4" />
            {busy ? 'Checking...' : 'Validate Code'}
          </button>
        </form>

        {actionError && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600">{actionError}</p>
        )}

        {recentSubmission && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Submission Recorded for {recentSubmission.exerciseCode} (Attempt #
              {recentSubmission.summary.attemptNumber})
              {recentSubmission.summary.autoSubmitted ? ' · Auto-Submitted at Deadline' : ''}
            </div>
            <p className="mt-1 text-xs text-emerald-800">
              Execution Status: <strong>{recentSubmission.summary.executionStatus}</strong> · Languages:{' '}
              {recentSubmission.summary.languagesUsed.join(', ')} ·{' '}
              {recentSubmission.summary.resultsPublished
                ? `Published Marks: ${recentSubmission.summary.marksObtained ?? 'Restricted'}/${recentSubmission.summary.totalMarks}`
                : 'Results will be visible under Examination Results once published by your course faculty.'}
            </p>
          </div>
        )}

        {/* Validation Result & Exam Instructions */}
        {validation && (
          <div
            className={`mt-5 rounded-xl border p-5 ${
              validation.eligible
                ? 'border-blue-200 bg-blue-50/50'
                : 'border-amber-200 bg-amber-50/60'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  {validation.eligible ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <XCircle className="h-4 w-4 text-amber-700" />
                  )}
                  <p className="text-sm font-semibold text-slate-900">
                    {validation.eligible ? 'Eligibility Verified' : 'Not Eligible to Start'}
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-700">{validation.reason}</p>
                {validation.exercise && (
                  <p className="mt-2 font-mono text-xs font-semibold text-slate-800">
                    {validation.exercise.exerciseCode} · {validation.exercise.subjectCode} ·{' '}
                    {validation.exercise.title} ({validation.exercise.durationMinutes} mins ·{' '}
                    {validation.exercise.questionCount} questions · {validation.exercise.totalMarks} marks)
                  </p>
                )}
              </div>

              {validation.eligible && validation.exercise && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStartExam(validation.exercise!.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" />
                  {validation.exercise.hasActiveSession ? 'Resume Examination' : 'Start Examination'}
                </button>
              )}
            </div>

            {validation.instructions.length > 0 && (
              <div className="mt-4 border-t border-blue-200/70 pt-3">
                <p className="text-xs font-semibold text-slate-900">Examination Instructions</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700">
                  {validation.instructions.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Assigned Exercises Table */}
      {exercises.length === 0 ? (
        <EmptyState
          title="No assigned exercises"
          description="Published programming examinations assigned to your section will appear here."
        />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Assigned Programming Examinations
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Launch an active assessment, resume an in-progress attempt, or inspect your submission history.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Exercise Code</th>
                  <th className="px-4 py-3">Examination</th>
                  <th className="px-4 py-3">Schedule Window</th>
                  <th className="px-4 py-3 text-right">Attempts</th>
                  <th className="px-4 py-3">Submission Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exercises.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                      {ex.exerciseCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{ex.title}</p>
                      <p className="text-xs text-slate-500">
                        {ex.subjectCode} · {ex.questionCount} Qs · {ex.totalMarks} Marks ·{' '}
                        {ex.durationMinutes} mins
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ex.status === 'Published' ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      >
                        {ex.status}
                      </span>
                      <p className="text-[11px] text-slate-500">{ex.scheduledFor}</p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700">
                      {ex.attemptsUsed}/{ex.attemptLimit}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {ex.latestSubmission ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {ex.latestSubmission.executionStatus} (Attempt #
                            {ex.latestSubmission.attemptNumber})
                          </span>
                          <p className="text-[11px] text-slate-500">
                            {ex.latestSubmission.resultsPublished
                              ? `Published · ${ex.latestSubmission.marksObtained ?? 'Hidden'}/${ex.latestSubmission.totalMarks}`
                              : 'Submitted · Awaiting result publication'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-500">Not attempted</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {ex.submissionHistory.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setHistoryExercise(ex)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <History className="h-3.5 w-3.5" />
                            History ({ex.submissionHistory.length})
                          </button>
                        )}
                        {ex.eligible ? (
                          <button
                            type="button"
                            onClick={() =>
                              ex.hasActiveSession
                                ? void handleStartExam(ex.id)
                                : void handleValidateCode(ex.exerciseCode)
                            }
                            className="h-8 rounded-lg border border-blue-700 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 whitespace-nowrap shrink-0"
                          >
                            {ex.hasActiveSession ? 'Resume Session' : 'Review & Start'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {ex.status === 'Closed' ? 'Closed' : 'Not Eligible'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Submission History Modal */}
      {historyExercise && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Submission History"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-700">
                  {historyExercise.exerciseCode} · {historyExercise.subjectCode}
                </p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                  Submission History — {historyExercise.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHistoryExercise(null)}
                aria-label="Close submission history"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {historyExercise.submissionHistory.map((sub) => (
                <article
                  key={sub.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Attempt #{sub.attemptNumber} · {sub.executionStatus}
                      </p>
                      <p className="text-xs text-slate-500">
                        Submitted {sub.submittedAt.slice(0, 19).replace('T', ' ')} UTC ·{' '}
                        {sub.autoSubmitted ? 'Auto-Submitted' : 'Manual Submit'} ·{' '}
                        {sub.languagesUsed.join(', ')}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs">
                      {sub.resultsPublished && sub.marksObtained !== null ? (
                        <span className="text-sm font-bold text-emerald-700 tabular-nums">
                          {sub.marksObtained}/{sub.totalMarks} ({sub.scorePct?.toFixed(1)}%)
                        </span>
                      ) : (
                        <span className="text-slate-500">Awaiting Publication</span>
                      )}
                    </div>
                  </div>

                  {sub.resultsPublished && sub.questionResults && sub.questionResults.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs">
                      {sub.questionResults.map((qr) => (
                        <div key={qr.questionId} className="flex items-center justify-between gap-2">
                          <span className="text-slate-700">
                            {qr.questionTitle} ({qr.language}) · {qr.verdict}
                          </span>
                          <span className="font-mono text-slate-800 tabular-nums">
                            {qr.passedTestCases !== null
                              ? `${qr.passedTestCases}/${qr.totalTestCases} cases · `
                              : ''}
                            {qr.marksAwarded !== null ? `${qr.marksAwarded}/${qr.maxMarks}m` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
