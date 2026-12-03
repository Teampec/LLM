import type {
  ExerciseResultVisibility,
  QuestionExecutionVerdict,
  ResultPublicationMode,
  SupportedProgrammingLanguage,
} from '../shared/facultyTypes';

export const SUPPORTED_LANGUAGES: readonly SupportedProgrammingLanguage[] = [
  'C',
  'C++',
  'Java',
  'Python',
  'JavaScript',
] as const;

export function isSupportedLanguage(lang: string): lang is SupportedProgrammingLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(lang);
}

export function getMonacoLanguageId(lang: SupportedProgrammingLanguage): string {
  switch (lang) {
    case 'C':
      return 'c';
    case 'C++':
      return 'cpp';
    case 'Java':
      return 'java';
    case 'Python':
      return 'python';
    case 'JavaScript':
      return 'javascript';
  }
}

export function getStarterCodeTemplate(
  language: SupportedProgrammingLanguage,
  questionTitle: string,
): string {
  if (language === 'C') {
    return `/* ${questionTitle} */\n#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    /* Write your solution here */\n    return 0;\n}\n`;
  }
  if (language === 'C++') {
    return `// ${questionTitle}\n#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // Write your solution here\n    return 0;\n}\n`;
  }
  if (language === 'Java') {
    return `// ${questionTitle}\nimport java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your solution here\n    }\n}\n`;
  }
  if (language === 'Python') {
    return `# ${questionTitle}\nimport sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    if not data:\n        return\n    # Write your solution here\n    print("0")\n\nif __name__ == "__main__":\n    solve()\n`;
  }
  return `// ${questionTitle}\n'use strict';\nconst fs = require('fs');\n\nfunction solve() {\n  const input = fs.readFileSync(0, 'utf8').trim();\n  // Write your solution here\n  console.log(input);\n}\n\nsolve();\n`;
}

export function validateExerciseSchedule(startTime: string, endTime: string): string | null {
  const startMs = Date.parse(startTime);
  const endMs = Date.parse(endTime);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return 'Valid examination start and end timestamps are required.';
  }
  if (endMs <= startMs) {
    return 'Examination end time must be strictly after the start time.';
  }
  return null;
}

export function formatScheduleWindowLabel(startTime: string, endTime: string): string {
  const startDate = new Date(startTime);
  const endDate = new Date(endTime);
  if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime())) {
    return 'Scheduled Window';
  }
  const fmtDate = (d: Date) =>
    d.toISOString().slice(0, 16).replace('T', ' ');
  return `${fmtDate(startDate)} – ${fmtDate(endDate)} UTC`;
}

export function computeServerExpiryIso(
  startedAtIso: string,
  durationMinutes: number,
  exerciseEndTimeIso?: string,
): string {
  const startMs = Date.parse(startedAtIso);
  const durationExpiryMs = startMs + Math.max(1, durationMinutes) * 60 * 1000;
  if (exerciseEndTimeIso) {
    const windowEndMs = Date.parse(exerciseEndTimeIso);
    if (Number.isFinite(windowEndMs)) {
      return new Date(Math.min(durationExpiryMs, windowEndMs)).toISOString();
    }
  }
  return new Date(durationExpiryMs).toISOString();
}

export function computeRemainingSeconds(expiresAtIso: string, nowMs = Date.now()): number {
  const expMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expMs)) return 0;
  return Math.max(0, Math.floor((expMs - nowMs) / 1000));
}

export function computePartialQuestionMarks(
  passedCases: number,
  totalCases: number,
  questionMarks: number,
): number {
  if (totalCases <= 0 || passedCases <= 0 || questionMarks <= 0) return 0;
  if (passedCases >= totalCases) return questionMarks;
  return Number(((passedCases / totalCases) * questionMarks).toFixed(1));
}

export function scaleExamTotalMarks(
  rawObtained: number,
  rawQuestionTotal: number,
  configuredExamTotal: number,
): number {
  if (rawQuestionTotal <= 0 || configuredExamTotal <= 0) return 0;
  if (rawQuestionTotal === configuredExamTotal) {
    return Number(rawObtained.toFixed(1));
  }
  return Number(((rawObtained / rawQuestionTotal) * configuredExamTotal).toFixed(1));
}

export function buildVisibilityFromPublicationMode(
  mode: ResultPublicationMode,
  showRankOnLeaderboard = true,
): ExerciseResultVisibility {
  return {
    showScoreToStudents: true,
    showTestCaseBreakdown: mode === 'total_with_breakdown',
    showRankOnLeaderboard,
  };
}

export interface DemonstrationDiagnosticResult {
  verdict: QuestionExecutionVerdict;
  passRatio: number;
  compileError: string | null;
  runtimeError: string | null;
  isStubOnly: boolean;
}

/**
 * Pure static inspection helper used ONLY when no external isolated code execution
 * service is connected. Never executes or evaluates untrusted student code.
 */
export function detectDemonstrationDiagnostics(
  language: SupportedProgrammingLanguage,
  sourceCode: string,
): DemonstrationDiagnosticResult {
  const trimmed = sourceCode.trim();
  if (!trimmed) {
    return {
      verdict: 'Wrong Answer',
      passRatio: 0,
      compileError: null,
      runtimeError: null,
      isStubOnly: true,
    };
  }

  // Check explicit demonstration diagnostic markers or obvious static delimiter mismatch first
  if (
    /COMPILE_ERROR|#error\b|SyntaxError:/i.test(trimmed) ||
    (['C', 'C++', 'Java', 'JavaScript'].includes(language) && hasUnbalancedBraces(trimmed))
  ) {
    return {
      verdict: 'Compilation Error',
      passRatio: 0,
      compileError:
        language === 'Python' || language === 'JavaScript'
          ? `[Demonstration Preview] Syntax check flagged invalid token or syntax marker in ${language} source.`
          : `[Demonstration Preview] ${language} compiler check failed: unbalanced braces or explicit syntax error marker.`,
      runtimeError: null,
      isStubOnly: false,
    };
  }

  if (/TLE_DEMO|while\s*\(\s*true\s*\)|while\s*\(\s*1\s*\)/.test(trimmed)) {
    return {
      verdict: 'Time Limit Exceeded',
      passRatio: 0.4,
      compileError: null,
      runtimeError: '[Demonstration Preview] Potential unbounded loop detected before execution limit.',
      isStubOnly: false,
    };
  }

  if (/RUNTIME_ERROR|throw new Error|raise RuntimeError|\/\s*0\b/.test(trimmed)) {
    return {
      verdict: 'Runtime Error',
      passRatio: 0.25,
      compileError: null,
      runtimeError: `[Demonstration Preview] ${language} runtime exception indicator detected (e.g. division by zero or unhandled throw).`,
      isStubOnly: false,
    };
  }

  const isStubOnly =
    trimmed.length < 24 ||
    trimmed.includes('Write your solution here');

  if (isStubOnly) {
    return {
      verdict: 'Wrong Answer',
      passRatio: 0,
      compileError: null,
      runtimeError: null,
      isStubOnly: true,
    };
  }

  if (/PARTIAL_SOLUTION/i.test(trimmed) || trimmed.length < 52) {
    return {
      verdict: 'Partial',
      passRatio: 0.5,
      compileError: null,
      runtimeError: null,
      isStubOnly: false,
    };
  }

  return {
    verdict: 'Demonstration Preview',
    passRatio: 1,
    compileError: null,
    runtimeError: null,
    isStubOnly: false,
  };
}

function hasUnbalancedBraces(code: string): boolean {
  let depth = 0;
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth < 0) return true;
    }
  }
  return depth !== 0;
}
