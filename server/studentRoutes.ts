import { Router, type Response } from 'express';
import { requireAuth, requireRole, type AuthenticatedRequest } from './auth';
import {
  autosaveStudentExerciseCode,
  getStudentAssignmentsPayload,
  getStudentAttendancePayload,
  getStudentExercisesPayload,
  getStudentProfilePayload,
  getStudentResultsPayload,
  getStudentSubjectsPayload,
  runStudentSampleTests,
  startStudentExerciseSession,
  StudentPermissionError,
  submitStudentAssignment,
  submitStudentExerciseAttempt,
  updateStudentContactProfile,
  validateStudentExerciseCode,
} from './studentStore';

function handleStudentError(res: Response, err: unknown): void {
  if (err instanceof StudentPermissionError) {
    res.status(err.statusCode).json({ error: err.errorCode, message: err.message });
    return;
  }
  res.status(500).json({ error: 'INTERNAL_ERROR', message: 'An unexpected student portal error occurred.' });
}

export function createStudentRouter(): Router {
  const router = Router();
  router.use(requireAuth, requireRole(['STUDENT']));

  router.get('/subjects', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getStudentSubjectsPayload(req.authUser!));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.get('/exercises', async (req: AuthenticatedRequest, res) => {
    try {
      res.json(await getStudentExercisesPayload(req.authUser!));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.post('/exercises/validate', async (req: AuthenticatedRequest, res) => {
    try {
      const exerciseCode = typeof req.body?.exerciseCode === 'string' ? req.body.exerciseCode : '';
      res.json(await validateStudentExerciseCode(req.authUser!, exerciseCode));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.post('/exercises/:exerciseId/start', async (req: AuthenticatedRequest, res) => {
    try {
      res.json(await startStudentExerciseSession(req.authUser!, req.params.exerciseId));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.put('/exercises/:exerciseId/sessions/:sessionId/autosave', (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      res.json(
        autosaveStudentExerciseCode(req.authUser!, req.params.exerciseId, req.params.sessionId, {
          questionId: String(body.questionId ?? ''),
          language: String(body.language ?? ''),
          sourceCode: typeof body.sourceCode === 'string' ? body.sourceCode : '',
        }),
      );
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.post('/exercises/:exerciseId/sessions/:sessionId/run', async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      res.json(
        await runStudentSampleTests(req.authUser!, req.params.exerciseId, req.params.sessionId, {
          questionId: String(body.questionId ?? ''),
          language: String(body.language ?? ''),
          sourceCode: typeof body.sourceCode === 'string' ? body.sourceCode : '',
        }),
      );
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.post('/exercises/:exerciseId/submit', async (req: AuthenticatedRequest, res) => {
    try {
      const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined;
      const autoSubmitted = Boolean(req.body?.autoSubmitted);
      res.json(
        await submitStudentExerciseAttempt(req.authUser!, req.params.exerciseId, answers, {
          sessionId,
          autoSubmitted,
        }),
      );
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.get('/attendance', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getStudentAttendancePayload(req.authUser!));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.get('/results', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getStudentResultsPayload(req.authUser!));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.get('/assignments', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getStudentAssignmentsPayload(req.authUser!));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.post('/assignments/:assignmentId/submit', (req: AuthenticatedRequest, res) => {
    try {
      const assignment = submitStudentAssignment(req.authUser!, req.params.assignmentId, {
        artifactUrl: typeof req.body?.artifactUrl === 'string' ? req.body.artifactUrl : '',
        artifactLabel: typeof req.body?.artifactLabel === 'string' ? req.body.artifactLabel : undefined,
      });
      res.json({ assignment });
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.get('/profile', (req: AuthenticatedRequest, res) => {
    try {
      res.json(getStudentProfilePayload(req.authUser!));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  router.patch('/profile', (req: AuthenticatedRequest, res) => {
    try {
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      res.json(updateStudentContactProfile(req.authUser!, body));
    } catch (err) {
      handleStudentError(res, err);
    }
  });

  return router;
}
