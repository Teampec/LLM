import type {
  ExecutionMode,
  QuestionExecutionVerdict,
  QuestionTestCase,
  SupportedProgrammingLanguage,
} from '../src/shared/facultyTypes';
import type { ExecutionServiceStatusInfo } from '../src/shared/studentTypes';
import {
  detectDemonstrationDiagnostics,
  isSupportedLanguage,
} from '../src/utils/examHelpers';

export interface IsolatedExecutionRequest {
  language: SupportedProgrammingLanguage;
  sourceCode: string;
  testCases: QuestionTestCase[];
  limits: {
    cpuCores: number;
    timeLimitMs: number;
    memoryLimitMb: number;
  };
}

export interface IsolatedCaseResult {
  testCaseId: string;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
}

export interface IsolatedExecutionResponse {
  executionMode: ExecutionMode;
  serviceConnected: boolean;
  notice: string;
  verdict: QuestionExecutionVerdict;
  passedCount: number;
  totalCount: number;
  compileError: string | null;
  runtimeError: string | null;
  executionTimeMs: number | null;
  memoryUsedKb: number | null;
  caseResults: IsolatedCaseResult[];
}

function getConfiguredRunnerEndpoint(): { url: string; token: string } | null {
  const rawUrl = (process.env.CODE_EXECUTION_SERVICE_URL ?? '').trim();
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return {
      url: parsed.toString(),
      token: (process.env.CODE_EXECUTION_SERVICE_TOKEN ?? '').trim(),
    };
  } catch {
    return null;
  }
}

export function getExecutionServiceStatus(): ExecutionServiceStatusInfo {
  const configured = getConfiguredRunnerEndpoint();
  if (configured) {
    return {
      connected: true,
      mode: 'isolated_service',
      statusLabel: 'Connected · Isolated Sandbox Execution Service',
    };
  }
  return {
    connected: false,
    mode: 'demonstration',
    statusLabel: 'Execution Service Not Connected · Demonstration Mode',
  };
}

/**
 * Isolated Code Execution Service Adapter.
 * Strictly separated from examination management stores.
 * Never executes untrusted student code on the main Node/Express application server.
 */
export async function executeInIsolatedService(
  request: IsolatedExecutionRequest,
): Promise<IsolatedExecutionResponse> {
  if (!isSupportedLanguage(request.language)) {
    return {
      executionMode: 'demonstration',
      serviceConnected: false,
      notice: `Unsupported language "${request.language}".`,
      verdict: 'Compilation Error',
      passedCount: 0,
      totalCount: request.testCases.length,
      compileError: `Language "${request.language}" is not enabled for this examination.`,
      runtimeError: null,
      executionTimeMs: null,
      memoryUsedKb: null,
      caseResults: [],
    };
  }

  const runner = getConfiguredRunnerEndpoint();
  if (runner) {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (runner.token) {
        headers.Authorization = `Bearer ${runner.token}`;
      }

      const response = await fetch(runner.url, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(Math.min(30000, request.limits.timeLimitMs + 6000)),
        body: JSON.stringify({
          language: request.language,
          sourceCode: request.sourceCode,
          limits: {
            cpuCores: request.limits.cpuCores,
            timeLimitMs: request.limits.timeLimitMs,
            memoryLimitMb: request.limits.memoryLimitMb,
          },
          testCases: request.testCases.map((tc) => ({
            id: tc.id,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error(`Sandbox worker returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as Partial<IsolatedExecutionResponse>;
      const caseResults = Array.isArray(data.caseResults) ? data.caseResults : [];
      const passedCount =
        typeof data.passedCount === 'number'
          ? data.passedCount
          : caseResults.filter((c) => c.passed).length;

      return {
        executionMode: 'isolated_service',
        serviceConnected: true,
        notice: 'Executed inside isolated sandbox container with CPU, memory, and time limits.',
        verdict: data.verdict ?? (passedCount === request.testCases.length ? 'Accepted' : 'Partial'),
        passedCount,
        totalCount: request.testCases.length,
        compileError: data.compileError ?? null,
        runtimeError: data.runtimeError ?? null,
        executionTimeMs: typeof data.executionTimeMs === 'number' ? data.executionTimeMs : null,
        memoryUsedKb: typeof data.memoryUsedKb === 'number' ? data.memoryUsedKb : null,
        caseResults,
      };
    } catch (err) {
      return {
        executionMode: 'isolated_service',
        serviceConnected: false,
        notice:
          err instanceof Error
            ? `Isolated execution service unavailable (${err.message}). No code was executed on the CMS server.`
            : 'Isolated execution service unavailable. No code was executed on the CMS server.',
        verdict: 'Runtime Error',
        passedCount: 0,
        totalCount: request.testCases.length,
        compileError: null,
        runtimeError:
          'Isolated sandbox execution worker could not be reached. Please verify CODE_EXECUTION_SERVICE_URL.',
        executionTimeMs: null,
        memoryUsedKb: null,
        caseResults: request.testCases.map((tc) => ({
          testCaseId: tc.id,
          input: tc.input,
          expectedOutput: tc.expectedOutput,
          actualOutput: 'Execution worker unreachable',
          passed: false,
          executionTimeMs: null,
          memoryUsedKb: null,
        })),
      };
    }
  }

  // Demonstration Mode: Isolated execution service is not connected.
  // Never runs untrusted code locally; returns a clearly labeled static demonstration preview.
  const diag = detectDemonstrationDiagnostics(request.language, request.sourceCode);
  const totalCount = request.testCases.length;
  const passedCount =
    diag.verdict === 'Compilation Error'
      ? 0
      : Math.min(totalCount, Math.floor(diag.passRatio * totalCount));

  const caseResults: IsolatedCaseResult[] = request.testCases.map((tc, idx) => {
    const passed = idx < passedCount;
    let actualOutput = '[Demonstration Mode] Expected output not computed without sandbox runner.';
    if (diag.isStubOnly) {
      actualOutput = '[Demonstration Mode] Starter stub unchanged — replace TODO block with solution logic.';
    } else if (diag.compileError) {
      actualOutput = '[Demonstration Mode] Compilation failed before test execution.';
    } else if (!passed && diag.runtimeError) {
      actualOutput = '[Demonstration Mode] Terminated with runtime/limit error indicator.';
    } else if (passed) {
      actualOutput = `[Demonstration Preview] ${tc.expectedOutput}`;
    } else {
      actualOutput = '[Demonstration Preview] Partial logic check — hidden edge case not matched.';
    }

    return {
      testCaseId: tc.id,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput,
      passed,
      executionTimeMs: null,
      memoryUsedKb: null,
    };
  });

  return {
    executionMode: 'demonstration',
    serviceConnected: false,
    notice:
      'Demonstration Mode: External isolated execution service is not connected (CODE_EXECUTION_SERVICE_URL not configured). Showing static preview only — untrusted code is never executed on the CMS server.',
    verdict: diag.verdict,
    passedCount,
    totalCount,
    compileError: diag.compileError,
    runtimeError: diag.runtimeError,
    executionTimeMs: null,
    memoryUsedKb: null,
    caseResults,
  };
}
