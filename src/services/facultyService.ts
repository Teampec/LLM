import type {
  AssignmentResource,
  AttendanceMarkStatus,
  ExerciseResultVisibility,
  ExerciseStatus,
  FacultyAssignmentRecord,
  FacultyAttendancePayload,
  FacultyAttendanceSessionDetail,
  FacultyDashboardFullPayload,
  FacultyExerciseResultSummary,
  FacultyStudentAcademicRecord,
  FacultyStudentItem,
  FacultyStudentsPayload,
  FacultySubjectRequestItem,
  FacultySubjectsPayload,
  LeaderboardPayload,
  ProgrammingExercise,
  ProgrammingQuestion,
  ResultPublicationMode,
} from '../shared/facultyTypes';
import { requestJson } from './httpClient';

export const facultyService = {
  getDashboard(token: string): Promise<FacultyDashboardFullPayload> {
    return requestJson('/api/dashboard/faculty', {}, token);
  },

  // Students
  getStudents(
    token: string,
    params?: { sectionId?: string; search?: string },
  ): Promise<FacultyStudentsPayload> {
    const query = new URLSearchParams();
    if (params?.sectionId && params.sectionId !== 'ALL') {
      query.set('sectionId', params.sectionId);
    }
    if (params?.search?.trim()) {
      query.set('search', params.search.trim());
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return requestJson(`/api/faculty/students${qs}`, {}, token);
  },

  getStudentDetail(token: string, studentId: string): Promise<FacultyStudentAcademicRecord> {
    return requestJson(`/api/faculty/students/${encodeURIComponent(studentId)}`, {}, token);
  },

  addStudent(
    token: string,
    payload: {
      fullName: string;
      email: string;
      phone: string;
      guardianPhone: string;
      sectionId: string;
      registerNumber?: string;
    },
  ): Promise<{ student: FacultyStudentItem }> {
    return requestJson(
      '/api/faculty/students',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  updateStudent(
    token: string,
    studentId: string,
    updates: {
      fullName?: string;
      email?: string;
      phone?: string;
      guardianPhone?: string;
      status?: 'Active' | 'Inactive';
    },
  ): Promise<{ student: FacultyStudentItem }> {
    return requestJson(
      `/api/faculty/students/${encodeURIComponent(studentId)}`,
      { method: 'PATCH', body: JSON.stringify(updates) },
      token,
    );
  },

  // Subjects & Subject Requests
  getSubjects(token: string): Promise<FacultySubjectsPayload> {
    return requestJson('/api/faculty/subjects', {}, token);
  },

  requestNewSubject(
    token: string,
    payload: {
      proposedCode: string;
      proposedTitle: string;
      credits: number;
      type: 'Core' | 'Elective' | 'Lab';
      academicYearId: string;
      semesterNumber: number;
      syllabusSummary: string;
    },
  ): Promise<{ request: FacultySubjectRequestItem }> {
    return requestJson(
      '/api/faculty/subjects/requests',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  // Questions
  getQuestions(token: string, subjectId?: string): Promise<{ questions: ProgrammingQuestion[] }> {
    const qs = subjectId && subjectId !== 'ALL' ? `?subjectId=${encodeURIComponent(subjectId)}` : '';
    return requestJson(`/api/faculty/questions${qs}`, {}, token);
  },

  createQuestion(
    token: string,
    payload: Omit<
      ProgrammingQuestion,
      'id' | 'subjectCode' | 'subjectTitle' | 'createdByFacultyId' | 'updatedAt'
    >,
  ): Promise<{ question: ProgrammingQuestion }> {
    return requestJson(
      '/api/faculty/questions',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  updateQuestion(
    token: string,
    questionId: string,
    payload: Omit<
      ProgrammingQuestion,
      'id' | 'subjectCode' | 'subjectTitle' | 'createdByFacultyId' | 'updatedAt'
    >,
  ): Promise<{ question: ProgrammingQuestion }> {
    return requestJson(
      `/api/faculty/questions/${encodeURIComponent(questionId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    );
  },

  // Exercises
  getExercises(token: string): Promise<{ exercises: ProgrammingExercise[] }> {
    return requestJson('/api/faculty/exercises', {}, token);
  },

  generateExerciseCode(token: string, subjectId: string): Promise<{ exerciseCode: string }> {
    return requestJson(
      '/api/faculty/exercises/generate-code',
      { method: 'POST', body: JSON.stringify({ subjectId }) },
      token,
    );
  },

  createExercise(
    token: string,
    payload: {
      title: string;
      subjectId: string;
      questionIds: string[];
      targetMode: 'Sections' | 'SelectedStudents';
      targetSectionIds: string[];
      targetStudentIds: string[];
      durationMinutes: number;
      attemptLimit: number;
      randomizeQuestions: boolean;
      startTime: string;
      endTime: string;
      totalMarks?: number;
      exerciseCode?: string;
      resultPublicationMode?: ResultPublicationMode;
      publishResultsNow?: boolean;
      scheduledFor?: string;
      publishNow?: boolean;
    },
  ): Promise<{ exercise: ProgrammingExercise }> {
    return requestJson(
      '/api/faculty/exercises',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  setExerciseStatus(
    token: string,
    exerciseId: string,
    status: ExerciseStatus,
  ): Promise<{ exercise: ProgrammingExercise }> {
    return requestJson(
      `/api/faculty/exercises/${encodeURIComponent(exerciseId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token,
    );
  },

  // Results
  getResults(token: string): Promise<{ results: FacultyExerciseResultSummary[] }> {
    return requestJson('/api/faculty/results', {}, token);
  },

  updateResultConfig(
    token: string,
    exerciseId: string,
    payload: {
      publishedToStudents?: boolean;
      resultPublicationMode?: ResultPublicationMode;
      visibility?: Partial<ExerciseResultVisibility>;
    },
  ): Promise<{ result: FacultyExerciseResultSummary }> {
    return requestJson(
      `/api/faculty/results/${encodeURIComponent(exerciseId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
    );
  },

  // Attendance
  getAttendance(
    token: string,
    params?: { subjectId?: string; sectionId?: string; date?: string },
  ): Promise<FacultyAttendancePayload> {
    const query = new URLSearchParams();
    if (params?.subjectId) query.set('subjectId', params.subjectId);
    if (params?.sectionId) query.set('sectionId', params.sectionId);
    if (params?.date) query.set('date', params.date);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return requestJson(`/api/faculty/attendance${qs}`, {}, token);
  },

  saveAttendance(
    token: string,
    payload: {
      subjectId: string;
      sectionId: string;
      date: string;
      topic: string;
      auditReason: string;
      entries: Array<{ studentId: string; status: AttendanceMarkStatus; remarks?: string }>;
    },
  ): Promise<{ session: FacultyAttendanceSessionDetail }> {
    return requestJson(
      '/api/faculty/attendance',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  // Assignments
  getAssignments(token: string): Promise<{ assignments: FacultyAssignmentRecord[] }> {
    return requestJson('/api/faculty/assignments', {}, token);
  },

  createAssignment(
    token: string,
    payload: {
      title: string;
      subjectId: string;
      sectionId: string;
      description: string;
      deadline: string;
      maxMarks: number;
      resources: Array<{ label: string; url: string; type: AssignmentResource['type'] }>;
    },
  ): Promise<{ assignment: FacultyAssignmentRecord }> {
    return requestJson(
      '/api/faculty/assignments',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  evaluateSubmission(
    token: string,
    assignmentId: string,
    submissionId: string,
    marksAwarded: number,
    feedback: string,
  ): Promise<{ assignment: FacultyAssignmentRecord }> {
    return requestJson(
      `/api/faculty/assignments/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}`,
      { method: 'PATCH', body: JSON.stringify({ marksAwarded, feedback }) },
      token,
    );
  },

  // Shared Leaderboard
  getLeaderboard(
    token: string,
    params?: { subjectCode?: string; sectionId?: string; exerciseId?: string },
  ): Promise<LeaderboardPayload> {
    const query = new URLSearchParams();
    if (params?.subjectCode && params.subjectCode !== 'ALL') {
      query.set('subjectCode', params.subjectCode);
    }
    if (params?.sectionId && params.sectionId !== 'ALL') {
      query.set('sectionId', params.sectionId);
    }
    if (params?.exerciseId && params.exerciseId !== 'ALL') {
      query.set('exerciseId', params.exerciseId);
    }
    const qs = query.toString() ? `?${query.toString()}` : '';
    return requestJson(`/api/leaderboard${qs}`, {}, token);
  },
};
