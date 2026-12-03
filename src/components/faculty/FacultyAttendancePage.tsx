import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CheckCheck, History, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { facultyService } from '../../services/facultyService';
import { ApiError } from '../../services/httpClient';
import type {
  AttendanceMarkStatus,
  FacultyAttendancePayload,
  StudentAttendanceEntry,
} from '../../shared/facultyTypes';
import { EmptyState, ErrorState, LoadingSkeleton, SuccessBanner } from '../common/StateViews';

const STATUS_OPTIONS: AttendanceMarkStatus[] = ['Present', 'Absent', 'Late', 'OD', 'Leave'];

function computeLiveSummary(entries: StudentAttendanceEntry[]) {
  let present = 0;
  let absent = 0;
  let late = 0;
  let od = 0;
  let leave = 0;

  for (const item of entries) {
    if (item.status === 'Present') present += 1;
    else if (item.status === 'Absent') absent += 1;
    else if (item.status === 'Late') late += 1;
    else if (item.status === 'OD') od += 1;
    else if (item.status === 'Leave') leave += 1;
  }

  const total = entries.length;
  const attended = present + late + od;
  const attendancePct = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;
  return { total, present, absent, late, od, leave, attendancePct };
}

function getStatusButtonClass(status: AttendanceMarkStatus, active: boolean): string {
  if (!active) {
    return 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50';
  }
  if (status === 'Present') return 'border-emerald-600 bg-emerald-50 text-emerald-800';
  if (status === 'Absent') return 'border-red-600 bg-red-50 text-red-800';
  if (status === 'Late') return 'border-amber-600 bg-amber-50 text-amber-800';
  if (status === 'OD') return 'border-blue-700 bg-blue-50 text-blue-800';
  return 'border-slate-700 bg-slate-100 text-slate-900';
}

export function FacultyAttendancePage() {
  const { token } = useAuth();
  const [payload, setPayload] = useState<FacultyAttendancePayload | null>(null);
  const [selectedAllocationKey, setSelectedAllocationKey] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-02');
  const [topic, setTopic] = useState<string>('');
  const [auditReason, setAuditReason] = useState<string>('');
  const [entries, setEntries] = useState<StudentAttendanceEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAttendance = useCallback(
    async (subjectId?: string, sectionId?: string, dateStr?: string) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await facultyService.getAttendance(token, {
          subjectId,
          sectionId,
          date: dateStr,
        });
        setPayload(res);

        const activeSubjectId = subjectId ?? res.allocations[0]?.subjectId;
        const activeSectionId = sectionId ?? res.allocations[0]?.sectionId;
        if (activeSubjectId && activeSectionId) {
          setSelectedAllocationKey(`${activeSubjectId}__${activeSectionId}`);
        }

        setEntries(res.rosterDefaults.map((item) => ({ ...item })));
        setTopic(
          res.activeSession?.topic ??
            (res.allocations[0] ? `${res.allocations[0].subjectCode} Scheduled Session` : ''),
        );
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to load attendance registers.');
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadAttendance(undefined, undefined, '2026-12-02');
  }, [loadAttendance]);

  const activeAllocation = useMemo(
    () =>
      payload?.allocations.find((a) => a.allocationKey === selectedAllocationKey) ??
      payload?.allocations[0] ??
      null,
    [payload, selectedAllocationKey],
  );

  const liveSummary = useMemo(() => computeLiveSummary(entries), [entries]);

  const hasStatusChangesFromExisting = useMemo(() => {
    if (!payload?.activeSession) return false;
    return entries.some((entry) => {
      const prior = payload.activeSession?.entries.find((p) => p.studentId === entry.studentId);
      return prior && prior.status !== entry.status;
    });
  }, [entries, payload]);

  const handleAllocationChange = (allocationKey: string) => {
    setSelectedAllocationKey(allocationKey);
    setFormError(null);
    setAuditReason('');
    const alloc = payload?.allocations.find((a) => a.allocationKey === allocationKey);
    if (alloc) {
      void loadAttendance(alloc.subjectId, alloc.sectionId, selectedDate);
    }
  };

  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    setFormError(null);
    setAuditReason('');
    if (activeAllocation && nextDate) {
      void loadAttendance(activeAllocation.subjectId, activeAllocation.sectionId, nextDate);
    }
  };

  const handleStatusChange = (studentId: string, status: AttendanceMarkStatus) => {
    setFormError(null);
    setEntries((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, status } : item)),
    );
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setEntries((prev) =>
      prev.map((item) => (item.studentId === studentId ? { ...item, remarks } : item)),
    );
  };

  const handleMarkAllPresent = () => {
    setFormError(null);
    setEntries((prev) => prev.map((item) => ({ ...item, status: 'Present' })));
  };

  const handleSave = async () => {
    if (!token || !activeAllocation) return;
    setFormError(null);

    if (hasStatusChangesFromExisting && auditReason.trim().length < 4) {
      setFormError(
        'Enter an audit reason (at least 4 characters) when editing an existing attendance register.',
      );
      return;
    }

    setSaving(true);
    try {
      const res = await facultyService.saveAttendance(token, {
        subjectId: activeAllocation.subjectId,
        sectionId: activeAllocation.sectionId,
        date: selectedDate,
        topic: topic.trim(),
        auditReason: auditReason.trim(),
        entries: entries.map((e) => ({
          studentId: e.studentId,
          status: e.status,
          remarks: e.remarks,
        })),
      });

      setBanner(
        `Saved ${res.session.subjectCode} (${res.session.sectionName}) attendance for ${res.session.date} (${res.session.summary.attendancePct}% present).`,
      );
      setAuditReason('');
      await loadAttendance(activeAllocation.subjectId, activeAllocation.sectionId, selectedDate);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save attendance register.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !payload) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() =>
          void loadAttendance(
            activeAllocation?.subjectId,
            activeAllocation?.sectionId,
            selectedDate,
          )
        }
      />
    );
  }

  if (!payload || payload.allocations.length === 0) {
    return (
      <EmptyState
        title="No assigned subjects for attendance"
        description="Once the HOD allocates subjects and sections to your faculty profile, daily attendance registers will appear here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Session Register &amp; Audit Ledger · Assigned Cohorts Only
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Attendance Register
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Record Present, Absent, Late, On-Duty (OD), or Leave status with tracked audit history for every modification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleMarkAllPresent}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Present
          </button>
          <button
            type="button"
            disabled={saving || entries.length === 0}
            onClick={() => void handleSave()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Save className="h-3.5 w-3.5" />
            {saving
              ? 'Saving Register...'
              : payload.activeSession
                ? 'Update Attendance Register'
                : 'Save Attendance Register'}
          </button>
        </div>
      </div>

      {banner && <SuccessBanner message={banner} onDismiss={() => setBanner(null)} />}

      {/* Filter & Register Metadata */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              htmlFor="attendance-allocation"
              className="block text-xs font-medium text-slate-700"
            >
              Assigned Subject &amp; Section
            </label>
            <select
              id="attendance-allocation"
              value={activeAllocation?.allocationKey ?? ''}
              onChange={(e) => handleAllocationChange(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {payload.allocations.map((alloc) => (
                <option key={alloc.allocationKey} value={alloc.allocationKey}>
                  {alloc.subjectCode} · {alloc.subjectTitle} — {alloc.yearLabel} ({alloc.sectionName})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="attendance-date" className="block text-xs font-medium text-slate-700">
              Session Date
            </label>
            <input
              id="attendance-date"
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="attendance-topic" className="block text-xs font-medium text-slate-700">
              Lecture / Lab Topic
            </label>
            <input
              id="attendance-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Balanced Search Trees & AVL Rotations"
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-6">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Attendance Rate</p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900">
              {liveSummary.attendancePct}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Present</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-emerald-700">
              {liveSummary.present}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Absent</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-red-700">
              {liveSummary.absent}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Late</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-amber-700">
              {liveSummary.late}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">On-Duty (OD)</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-blue-700">
              {liveSummary.od}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">Leave</p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-800">
              {liveSummary.leave}
            </p>
          </div>
        </div>
      </section>

      {/* Roster Marking Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-4 w-4 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Section Roster ({entries.length} students)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {payload.activeSession
              ? `Recorded on ${payload.activeSession.date} · Last edited by ${payload.activeSession.lastModifiedBy}`
              : `New session register for ${selectedDate}`}
          </p>
        </div>

        {entries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No active students enrolled in this section.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Register No.</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Attendance Status</th>
                  <th className="px-6 py-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry.studentId} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                      {entry.registerNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {entry.studentName}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        role="radiogroup"
                        aria-label={`Attendance status for ${entry.studentName}`}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        {STATUS_OPTIONS.map((opt) => {
                          const isSelected = entry.status === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => handleStatusChange(entry.studentId, opt)}
                              className={`h-7 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${getStatusButtonClass(
                                opt,
                                isSelected,
                              )}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      <input
                        type="text"
                        aria-label={`Remarks for ${entry.studentName}`}
                        value={entry.remarks}
                        onChange={(e) => handleRemarksChange(entry.studentId, e.target.value)}
                        placeholder="Optional note (e.g. Hackathon OD)"
                        className="h-8 w-full min-w-[180px] rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Audit Reason Bar */}
        <div className="border-t border-slate-200 bg-slate-50/60 px-6 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="attendance-audit-reason"
                className="block text-xs font-medium text-slate-700"
              >
                Audit Note / Modification Reason{' '}
                {payload.activeSession && (
                  <span className="text-slate-500">
                    (Required when changing an existing student status)
                  </span>
                )}
              </label>
              <input
                id="attendance-audit-reason"
                type="text"
                value={auditReason}
                onChange={(e) => {
                  setAuditReason(e.target.value);
                  setFormError(null);
                }}
                placeholder={
                  payload.activeSession
                    ? 'e.g. Approved hackathon OD circular verified'
                    : 'Optional note for initial register recording'
                }
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={saving || entries.length === 0}
              onClick={() => void handleSave()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Commit Register'}
            </button>
          </div>

          {formError && (
            <p role="alert" className="mt-2.5 text-xs font-medium text-red-700">
              {formError}
            </p>
          )}
        </div>
      </section>

      {/* Summaries & Audit Trail */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-5">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Assigned Subject Attendance Summary
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Session coverage and 75% threshold alerts per cohort
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-2.5">Subject · Section</th>
                  <th className="px-4 py-2.5 text-right">Sessions</th>
                  <th className="px-4 py-2.5 text-right">Average</th>
                  <th className="px-6 py-2.5 text-right">&lt;75% Alert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payload.summaries.map((item) => (
                  <tr key={`${item.subjectId}__${item.sectionId}`} className="hover:bg-slate-50/60">
                    <td className="px-6 py-3">
                      <p className="font-mono text-xs font-semibold text-slate-800">
                        {item.subjectCode}
                      </p>
                      <p className="text-xs text-slate-600">{item.sectionLabel}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {item.sessionsConducted}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {item.avgAttendancePct}%
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          item.studentsBelow75 > 0
                            ? 'font-semibold text-amber-700'
                            : 'text-emerald-700'
                        }
                      >
                        {item.studentsBelow75}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-600" />
              <h2 className="text-base font-semibold text-slate-900">Attendance Audit Trail</h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {payload.auditTrail.length} logged event(s)
            </span>
          </div>

          {payload.auditTrail.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No attendance audit events recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="px-6 py-2.5">Date · Subject</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Reason</th>
                    <th className="px-6 py-2.5">Changes Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payload.auditTrail.map((aud) => (
                    <tr key={aud.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-3 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-slate-800">
                          {aud.date} · {aud.subjectCode}
                        </p>
                        <p className="text-xs text-slate-500">{aud.sectionLabel}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            aud.action === 'Register Edited' ? 'text-amber-700' : 'text-blue-700'
                          }`}
                        >
                          {aud.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{aud.reason}</td>
                      <td className="px-6 py-3 text-xs text-slate-600">{aud.changesSummary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
