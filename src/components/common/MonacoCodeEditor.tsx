import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';
import type { SupportedProgrammingLanguage } from '../../shared/facultyTypes';
import { getMonacoLanguageId } from '../../utils/examHelpers';

declare global {
  interface Window {
    MonacoEnvironment?: {
      getWorker: (workerId: string, label: string) => Worker;
    };
  }
}

let monacoConfigured = false;

function ensureLocalMonacoSetup(): void {
  if (monacoConfigured) return;
  monacoConfigured = true;

  if (typeof self !== 'undefined' && !self.MonacoEnvironment) {
    self.MonacoEnvironment = {
      getWorker(_workerId: string, label: string) {
        if (label === 'typescript' || label === 'javascript') {
          return new tsWorker();
        }
        return new editorWorker();
      },
    };
  }

  loader.config({ monaco });
}

ensureLocalMonacoSetup();

interface MonacoCodeEditorProps {
  language: SupportedProgrammingLanguage;
  value: string;
  onChange?: (nextValue: string) => void;
  readOnly?: boolean;
  height?: string;
  ariaLabel?: string;
}

export function MonacoCodeEditor({
  language,
  value,
  onChange,
  readOnly = false,
  height = '430px',
  ariaLabel = 'Programming examination code editor',
}: MonacoCodeEditorProps) {
  return (
    <div
      aria-label={ariaLabel}
      data-testid="monaco-code-editor"
      className="overflow-hidden border-y border-slate-800 bg-slate-950"
      style={{ minHeight: height }}
    >
      <Editor
        height={height}
        language={getMonacoLanguageId(language)}
        theme="vs-dark"
        value={value}
        onChange={(next) => {
          if (!readOnly && onChange) {
            onChange(next ?? '');
          }
        }}
        loading={
          <div className="flex h-full min-h-[360px] items-center justify-center bg-slate-950 font-mono text-xs text-slate-400">
            Initializing code workspace...
          </div>
        }
        options={{
          readOnly,
          fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 13,
          lineHeight: 22,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: language === 'Python' ? 4 : 2,
          wordWrap: 'on',
          bracketPairColorization: { enabled: true },
          padding: { top: 14, bottom: 14 },
          renderLineHighlight: 'all',
          overviewRulerBorder: false,
          scrollbar: {
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
          },
        }}
      />
    </div>
  );
}
