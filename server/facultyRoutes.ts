import { Router, type Response } from 'express';
import type {
  AttendanceMarkStatus,
  ExerciseStatus,
  ResultPublicationMode,
  SupportedProgrammingLanguage,
} from '../src/shared/facultyTypes';
import { sanitizeExternalUrl, validateQuestionInput } from '../src/utils/facultyHelpers';
import { requireAuth, requireRole, type AuthenticatedRequest } from './auth';
import {
  addStudentInAssignedSection,
  createFacultyAssignment,
  createFacultyExercise,
  createFacultySubjectRequest,
  evaluateAssignmentSubmission,
  FacultyPermissionError,
  getFacultyAssignments,
  getFacultyAttendancePayload,
  getFacultyExercises,
  getFacultyQuestions,
  getFacultyResultsPayload,
  getFacultyStudentRecordDetail,
  getFacultyStudents,
  getFacultySubjectsPayload,
  previewGeneratedExerciseCode,
  saveFacultyAttendanceSession,
  saveFacultyQuestion,
  updateExerciseResultsConfig,
  updateExerciseStatus,
  updatePermittedStudentInfo,
} from './facultyStore';

function handleFacultyError(res: Response, err: unknown): void {
  if (err instanceof FacultyPermissionError) {
    res.status(err.statusCode).json({
      error: err.errorCode,
      message: err.message,
    });
    return;
  }
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred while processing the faculty request.',
  });
}

export function createFacultyRouter(): Router {
  const router = Router();
  router.use(requireAuth, requireRole(['FACULTY']));

  // 1. Students (strictly within assigned sections)
  router.get('/students', (req: AuthenticatedRequest, res) => {
    try {
      const sectionId = typeof req.query.sectionId === 'string' ? req.query.sectionId : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      res.json(getFacultyStudents(req.authUser!, sectionId, search));
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.get('/students/:studentId', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getFacultyStudentRecordDetail(req.authUser!, req.params.studentId));
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/students', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const created = addStudentInAssignedSection(req.authUser!, {
        fullName: String(body.fullName ?? ''),
        email: String(body.email ?? ''),
        phone: String(body.phone ?? ''),
        guardianPhone: String(body.guardianPhone ?? ''),
        sectionId: String(body.sectionId ?? ''),
        registerNumber: typeof body.registerNumber === 'string' ? body.registerNumber : undefined,
      });
      res.status(201).json({ student: created });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.patch('/students/:studentId', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const updated = updatePermittedStudentInfo(req.authUser!, req.params.studentId, {
        fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
        email: typeof body.email === 'string' ? body.email : undefined,
        phone: typeof body.phone === 'string' ? body.phone : undefined,
        guardianPhone: typeof body.guardianPhone === 'string' ? body.guardianPhone : undefined,
        status:
          body.status === 'Active' || body.status === 'Inactive' ? body.status : undefined,
      });
      res.json({ student: updated });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  // 2. Subjects & Subject Requests (HOD Approval required)
  router.get('/subjects', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getFacultySubjectsPayload(req.authUser!));
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/subjects/requests', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const requestItem = createFacultySubjectRequest(req.authUser!, {
        proposedCode: String(body.proposedCode ?? ''),
        proposedTitle: String(body.proposedTitle ?? ''),
        credits: Number(body.credits ?? 3),
        type: body.type === 'Core' || body.type === 'Elective' || body.type === 'Lab' ? body.type : 'Elective',
        academicYearId: String(body.academicYearId ?? ''),
        semesterNumber: Number(body.semesterNumber ?? 5),
        syllabusSummary: String(body.syllabusSummary ?? ''),
      });
      res.status(201).json({ request: requestItem });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  // 3. Programming Questions
  router.get('/questions', (req: AuthenticatedRequest, res) => {
    try {
      const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
      res.json({ questions: getFacultyQuestions(req.authUser!, subjectId) });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/questions', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const payload = {
        subjectId: String(body.subjectId ?? ''),
        topic: String(body.topic ?? ''),
        title: String(body.title ?? ''),
        difficulty: body.difficulty,
        problemStatement: String(body.problemStatement ?? ''),
        inputFormat: String(body.inputFormat ?? ''),
        outputFormat: String(body.outputFormat ?? ''),
        constraints: String(body.constraints ?? ''),
        sampleTestCases: Array.isArray(body.sampleTestCases) ? body.sampleTestCases : [],
        hiddenTestCases: Array.isArray(body.hiddenTestCases) ? body.hiddenTestCases : [],
        marks: Number(body.marks ?? 0),
        timeLimitMs: Number(body.timeLimitMs ?? 0),
        memoryLimitMb: Number(body.memoryLimitMb ?? 256),
        supportedLanguages: Array.isArray(body.supportedLanguages)
          ? (body.supportedLanguages.map(String) as SupportedProgrammingLanguage[])
          : (['Python', 'Java'] as SupportedProgrammingLanguage[]),
      };
      const validationError = validateQuestionInput(payload);
      if (validationError) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: validationError });
        return;
      }
      const created = saveFacultyQuestion(req.authUser!, null, payload);
      res.status(201).json({ question: created });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.put('/questions/:questionId', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const payload = {
        subjectId: String(body.subjectId ?? ''),
        topic: String(body.topic ?? ''),
        title: String(body.title ?? ''),
        difficulty: body.difficulty,
        problemStatement: String(body.problemStatement ?? ''),
        inputFormat: String(body.inputFormat ?? ''),
        outputFormat: String(body.outputFormat ?? ''),
        constraints: String(body.constraints ?? ''),
        sampleTestCases: Array.isArray(body.sampleTestCases) ? body.sampleTestCases : [],
        hiddenTestCases: Array.isArray(body.hiddenTestCases) ? body.hiddenTestCases : [],
        marks: Number(body.marks ?? 0),
        timeLimitMs: Number(body.timeLimitMs ?? 0),
        memoryLimitMb: Number(body.memoryLimitMb ?? 256),
        supportedLanguages: Array.isArray(body.supportedLanguages)
          ? (body.supportedLanguages.map(String) as SupportedProgrammingLanguage[])
          : (['Python', 'Java'] as SupportedProgrammingLanguage[]),
      };
      const validationError = validateQuestionInput(payload);
      if (validationError) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: validationError });
        return;
      }
      const updated = saveFacultyQuestion(req.authUser!, req.params.questionId, payload);
      res.json({ question: updated });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  // 4. Programming Exercises
  router.get('/exercises', (req: AuthenticatedRequest, res) => {
    try {
      res.json({ exercises: getFacultyExercises(req.authUser!) });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/exercises/generate-code', (req: AuthenticatedRequest, res) => {
    try {
      const subjectId = String(req.body?.subjectId ?? '');
      const exerciseCode = previewGeneratedExerciseCode(req.authUser!, subjectId);
      res.json({ exerciseCode });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/exercises', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const created = createFacultyExercise(req.authUser!, {
        title: String(body.title ?? ''),
        subjectId: String(body.subjectId ?? ''),
        questionIds: Array.isArray(body.questionIds) ? body.questionIds.map(String) : [],
        targetMode: body.targetMode === 'SelectedStudents' ? 'SelectedStudents' : 'Sections',
        targetSectionIds: Array.isArray(body.targetSectionIds) ? body.targetSectionIds.map(String) : [],
        targetStudentIds: Array.isArray(body.targetStudentIds) ? body.targetStudentIds.map(String) : [],
        durationMinutes: Number(body.durationMinutes ?? 60),
        attemptLimit: Number(body.attemptLimit ?? 1),
        randomizeQuestions: Boolean(body.randomizeQuestions),
        startTime: String(body.startTime ?? ''),
        endTime: String(body.endTime ?? ''),
        totalMarks: typeof body.totalMarks === 'number' ? body.totalMarks : undefined,
        exerciseCode: typeof body.exerciseCode === 'string' ? body.exerciseCode : undefined,
        resultPublicationMode:
          body.resultPublicationMode === 'total_only' ? 'total_only' : 'total_with_breakdown',
        publishResultsNow: Boolean(body.publishResultsNow),
        scheduledFor: typeof body.scheduledFor === 'string' ? body.scheduledFor : undefined,
        publishNow: Boolean(body.publishNow),
      });
      res.status(201).json({ exercise: created });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.patch('/exercises/:exerciseId/status', (req: AuthenticatedRequest, res) => {
    try {
      const rawStatus = req.body?.status as ExerciseStatus;
      if (!['Draft', 'Published', 'Closed'].includes(rawStatus)) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid exercise status.' });
        return;
      }
      const updated = updateExerciseStatus(req.authUser!, req.params.exerciseId, rawStatus);
      res.json({ exercise: updated });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  // 5. Results & Visibility
  router.get('/results', (req: AuthenticatedRequest, res) => {
    try {
      res.json({ results: getFacultyResultsPayload(req.authUser!) });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.patch('/results/:exerciseId', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const pubMode =
        body.resultPublicationMode === 'total_only' ||
        body.resultPublicationMode === 'total_with_breakdown'
          ? (body.resultPublicationMode as ResultPublicationMode)
          : undefined;
      const updated = updateExerciseResultsConfig(req.authUser!, req.params.exerciseId, {
        publishedToStudents:
          typeof body.publishedToStudents === 'boolean' ? body.publishedToStudents : undefined,
        resultPublicationMode: pubMode,
        visibility: body.visibility && typeof body.visibility === 'object' ? body.visibility : undefined,
      });
      res.json({ result: updated });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  // 6. Attendance
  router.get('/attendance', (req: AuthenticatedRequest, res) => {
    try {
      const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
      const sectionId = typeof req.query.sectionId === 'string' ? req.query.sectionId : undefined;
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      res.json(getFacultyAttendancePayload(req.authUser!, subjectId, sectionId, date));
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/attendance', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const entries = Array.isArray(body.entries)
        ? body.entries.map((e: Record<string, unknown>) => ({
            studentId: String(e.studentId ?? ''),
            status: String(e.status ?? 'Present') as AttendanceMarkStatus,
            remarks: typeof e.remarks === 'string' ? e.remarks : '',
          }))
        : [];
      const session = saveFacultyAttendanceSession(req.authUser!, {
        subjectId: String(body.subjectId ?? ''),
        sectionId: String(body.sectionId ?? ''),
        date: String(body.date ?? '2026-12-02'),
        topic: String(body.topic ?? ''),
        auditReason: String(body.auditReason ?? ''),
        entries,
      });
      res.json({ session });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  // 7. Assignments
  router.get('/assignments', (req: AuthenticatedRequest, res) => {
    try {
      res.json({ assignments: getFacultyAssignments(req.authUser!) });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.post('/assignments', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const rawResources = Array.isArray(body.resources) ? body.resources : [];
      const safeResources = [];
      for (const r of rawResources) {
        const label = String(r?.label ?? '').trim();
        const safeUrl = sanitizeExternalUrl(String(r?.url ?? ''));
        if (!label || !safeUrl) {
          res.status(400).json({
            error: 'VALIDATION_ERROR',
            message: 'Every attached resource must have a label and valid http/https URL.',
          });
          return;
        }
        safeResources.push({
          label,
          url: safeUrl,
          type: r?.type ?? 'Reference Link',
        });
      }

      const created = createFacultyAssignment(req.authUser!, {
        title: String(body.title ?? ''),
        subjectId: String(body.subjectId ?? ''),
        sectionId: String(body.sectionId ?? ''),
        description: String(body.description ?? ''),
        deadline: String(body.deadline ?? ''),
        maxMarks: Number(body.maxMarks ?? 20),
        resources: safeResources,
      });
      res.status(201).json({ assignment: created });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  router.patch('/assignments/:assignmentId/submissions/:submissionId', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const updated = evaluateAssignmentSubmission(
        req.authUser!,
        req.params.assignmentId,
        req.params.submissionId,
        Number(body.marksAwarded),
        String(body.feedback ?? ''),
      );
      res.json({ assignment: updated });
    } catch (err) {
      handleFacultyError(res, err);
    }
  });

  return router;
}
