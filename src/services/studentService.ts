import type {
  StudentAssignmentItem,
  StudentAssignmentsPayload,
  StudentAttendancePayload,
  StudentDashboardFullPayload,
  StudentExerciseListItem,
  StudentExercisesPayload,
  StudentExerciseSessionPayload,
  StudentExerciseSubmissionSummary,
  StudentExerciseValidationResult,
  StudentProfilePayload,
  StudentResultsPayload,
  StudentSampleRunResult,
  StudentSubjectsPayload,
} from '../shared/studentTypes';
import { requestJson } from './httpClient';

export const studentService = {
  getDashboard(token: string): Promise<StudentDashboardFullPayload> {
    return requestJson('/api/dashboard/student', {}, token);
  },

  getSubjects(token: string): Promise<StudentSubjectsPayload> {
    return requestJson('/api/student/subjects', {}, token);
  },

  getExercises(token: string): Promise<StudentExercisesPayload> {
    return requestJson('/api/student/exercises', {}, token);
  },

  validateExerciseCode(
    token: string,
    exerciseCode: string,
  ): Promise<StudentExerciseValidationResult> {
    return requestJson(
      '/api/student/exercises/validate',
      { method: 'POST', body: JSON.stringify({ exerciseCode }) },
      token,
    );
  },

  startExercise(token: string, exerciseId: string): Promise<StudentExerciseSessionPayload> {
    return requestJson(
      `/api/student/exercises/${encodeURIComponent(exerciseId)}/start`,
      { method: 'POST', body: JSON.stringify({}) },
      token,
    );
  },

  autosaveExerciseCode(
    token: string,
    exerciseId: string,
    sessionId: string,
    payload: { questionId: string; language: string; sourceCode: string },
  ): Promise<{ savedAt: string; remainingSeconds: number }> {
    return requestJson(
      `/api/student/exercises/${encodeURIComponent(exerciseId)}/sessions/${encodeURIComponent(sessionId)}/autosave`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    );
  },

  runSampleTests(
    token: string,
    exerciseId: string,
    sessionId: string,
    payload: { questionId: string; language: string; sourceCode: string },
  ): Promise<StudentSampleRunResult> {
    return requestJson(
      `/api/student/exercises/${encodeURIComponent(exerciseId)}/sessions/${encodeURIComponent(sessionId)}/run`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  submitExercise(
    token: string,
    exerciseId: string,
    answers: Array<{ questionId: string; language: string; sourceCode: string }>,
    options?: { sessionId?: string; autoSubmitted?: boolean },
  ): Promise<{
    exercise: StudentExerciseListItem;
    submission: StudentExerciseSubmissionSummary;
  }> {
    return requestJson(
      `/api/student/exercises/${encodeURIComponent(exerciseId)}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({
          answers,
          sessionId: options?.sessionId,
          autoSubmitted: options?.autoSubmitted,
        }),
      },
      token,
    );
  },

  getAttendance(token: string): Promise<StudentAttendancePayload> {
    return requestJson('/api/student/attendance', {}, token);
  },

  getResults(token: string): Promise<StudentResultsPayload> {
    return requestJson('/api/student/results', {}, token);
  },

  getAssignments(token: string): Promise<StudentAssignmentsPayload> {
    return requestJson('/api/student/assignments', {}, token);
  },

  submitAssignment(
    token: string,
    assignmentId: string,
    payload: { artifactUrl: string; artifactLabel?: string },
  ): Promise<{ assignment: StudentAssignmentItem }> {
    return requestJson(
      `/api/student/assignments/${encodeURIComponent(assignmentId)}/submit`,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  getProfile(token: string): Promise<StudentProfilePayload> {
    return requestJson('/api/student/profile', {}, token);
  },

  updateContactProfile(
    token: string,
    payload: { phone?: string; guardianPhone?: string },
  ): Promise<StudentProfilePayload> {
    return requestJson(
      '/api/student/profile',
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
    );
  },
};
