import { useCallback, useEffect, useState } from 'react';
import { BookOpen, ExternalLink, FileText, MapPin, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/httpClient';
import { studentService } from '../../services/studentService';
import type { StudentSubjectsPayload } from '../../shared/studentTypes';
import { sanitizeExternalUrl } from '../../utils/facultyHelpers';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function StudentSubjectsPage() {
  const { token } = useAuth();
  const [payload, setPayload] = useState<StudentSubjectsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSubjects = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getSubjects(token);
      setPayload(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load enrolled subjects.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  if (loading && !payload) {
    return <LoadingSkeleton rows={4} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadSubjects()} />;
  }

  if (!payload || payload.subjects.length === 0) {
    return (
      <EmptyState
        title="No subjects allocated yet"
        description="Enrolled curriculum courses and learning materials for your active section will appear here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Enrolled Curriculum · {payload.sectionLabel} · {payload.semesterLabel}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            My Enrolled Subjects
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View assigned course instructors, lecture schedules, syllabus overview, and authorized learning materials.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-slate-500">Registered Load</p>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            {payload.subjects.length} Subjects · {payload.totalCredits} Credits
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {payload.subjects.map((subject) => (
          <article
            key={subject.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-blue-700">
                    {subject.code} · {subject.type} · {subject.credits} Credits
                  </p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">{subject.title}</h2>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                  <BookOpen className="h-4 w-4" />
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-600">{subject.syllabusOverview}</p>

              {/* Assigned Faculty & Room Metadata */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500">Assigned Faculty</p>
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {subject.facultyName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {subject.facultyDesignation} · {subject.facultyEmail}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500">Schedule &amp; Venue</p>
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {subject.scheduleLabel}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">Room {subject.roomNumber}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Learning Materials */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-700">
                Learning Materials ({subject.materials.length})
              </p>
              {subject.materials.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No lecture materials uploaded yet by course faculty.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {subject.materials.map((mat) => {
                    const safeHref = sanitizeExternalUrl(mat.url);
                    return (
                      <li
                        key={mat.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">{mat.title}</p>
                            <p className="text-[11px] text-slate-500">
                              {mat.kind} · Updated {mat.updatedAt}
                            </p>
                          </div>
                        </div>
                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap"
                          >
                            Open
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-slate-400">Unavailable</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
