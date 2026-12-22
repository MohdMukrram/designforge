import React, { useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
import { Play, CheckCircle2, XCircle, ShieldCheck, Loader2, Sparkles } from 'lucide-react';
import { CodeLanguage, CodeRunResult } from '../types';
import { api } from '../lib/api';

// Configure Monaco web workers for Vite (prevents `toUrl` worker resolution errors & works 100% offline)
if (typeof window !== 'undefined' && !(window as any).MonacoEnvironment) {
  (window as any).MonacoEnvironment = {
    getWorker(_: string, label: string) {
      if (label === 'json') return new jsonWorker();
      if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };
}

// Use locally bundled Monaco so editor works 100% offline with zero CDN failures
loader.config({ monaco });

const LANG_LABELS: Record<CodeLanguage, string> = {
  typescript: 'TypeScript',
  python: 'Python',
  java: 'Java',
  cpp: 'C++',
};

interface CodeWorkspaceProps {
  problemId?: string;
  codeByLang: Record<CodeLanguage, string>;
  onCodeChange: (lang: CodeLanguage, code: string) => void;
  language: CodeLanguage;
  onLanguageChange: (lang: CodeLanguage) => void;
  onRunComplete?: (res: CodeRunResult) => void;
  complexityNotes?: string;
}

export function CodeWorkspace({
  problemId, codeByLang, onCodeChange, language, onLanguageChange, onRunComplete, complexityNotes,
}: CodeWorkspaceProps) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeRunResult | null>(null);
  const [activeTab, setActiveTab] = useState<'tests' | 'diagnostics' | 'complexity'>('tests');

  const handleRun = async () => {
    setRunning(true);
    try {
      const res = await api<CodeRunResult>('/code/run', {
        method: 'POST',
        body: JSON.stringify({ code: codeByLang[language] || '', language, problemId }),
      });
      setResult(res);
      setActiveTab('tests');
      onRunComplete?.(res);
    } catch (err: any) {
      setResult({
        engine: 'error',
        status: 'failed',
        passed: 0,
        total: 0,
        executionNote: err.message || 'Verification failed',
        cases: [],
        diagnostics: [err.message || 'Network error'],
        complexityHint: '',
        securityNotice: 'Untrusted code is never executed on the application server.',
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#070B14] border-t border-[#1E2942] min-h-0">
      {/* Toolbar */}
      <div className="h-10 shrink-0 px-3 flex items-center justify-between border-b border-[#1E2942] bg-[#0B1120]">
        <div className="flex items-center gap-1">
          {(Object.keys(LANG_LABELS) as CodeLanguage[]).map((lang) => (
            <button
              key={lang}
              onClick={() => onLanguageChange(lang)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                language === lang ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40' : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {LANG_LABELS[lang]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:flex items-center gap-1 text-[10px] text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            <ShieldCheck className="w-3 h-3" /> Safe Sandbox
          </span>
          <button
            onClick={handleRun}
            disabled={running}
            className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run & Verify Tests
          </button>
        </div>
      </div>

      {/* Editor + Results split */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div className="flex-1 min-h-[260px] lg:min-h-0">
          <Editor
            height="100%"
            language={language}
            theme="vs-dark"
            value={codeByLang[language] || ''}
            onChange={(val) => onCodeChange(language, val || '')}
            options={{
              fontSize: 13,
              fontFamily: 'JetBrains Mono, monospace',
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              padding: { top: 10 },
            }}
          />
        </div>

        <div className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#1E2942] bg-[#0B1120] flex flex-col min-h-[180px] overflow-hidden">
          <div className="flex border-b border-[#1E2942] shrink-0">
            {(['tests', 'diagnostics', 'complexity'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`flex-1 py-2 text-[11px] font-semibold capitalize cursor-pointer ${
                  activeTab === t ? 'text-blue-300 border-b-2 border-blue-500 bg-blue-500/5' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 text-xs space-y-2">
            {activeTab === 'tests' && (
              <>
                {!result ? (
                  <div className="text-slate-400 text-center py-6 space-y-2">
                    <Sparkles className="w-5 h-5 mx-auto text-blue-400" />
                    <p>Click <strong>Run & Verify Tests</strong> to check OOP structure, interfaces, and contract tests safely.</p>
                  </div>
                ) : (
                  <>
                    <div className={`p-2.5 rounded-lg border text-[11px] ${result.status === 'passed' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'}`}>
                      <div className="font-bold">{result.passed} / {result.total} Checks Passed</div>
                      <div className="text-[10px] opacity-80 mt-0.5">{result.executionNote}</div>
                    </div>
                    {result.cases.map((tc) => (
                      <div key={tc.id} className="p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942]">
                        <div className="flex items-start gap-2">
                          {tc.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
                          <div className="min-w-0">
                            <div className="font-semibold text-white">{tc.name}</div>
                            <div className="text-[10.5px] text-slate-400 mt-0.5">{tc.message}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}

            {activeTab === 'diagnostics' && (
              <div className="space-y-2">
                {result?.securityNotice && (
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10.5px] text-emerald-200">
                    {result.securityNotice}
                  </div>
                )}
                {(result?.diagnostics || []).length === 0 ? (
                  <p className="text-slate-400">No syntax or structural warnings detected.</p>
                ) : (
                  result!.diagnostics.map((d, i) => (
                    <div key={i} className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-[11px]">{d}</div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'complexity' && (
              <div className="p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942] text-slate-300 space-y-2 text-[11px] leading-relaxed">
                <div className="font-semibold text-blue-300">Complexity & Scalability Notes</div>
                <p>{complexityNotes || result?.complexityHint || 'Prefer hash maps (O(1)) for entity lookups, heaps (O(log N)) for nearest-spot/dispatch scheduling, and fine-grained locks to minimize contention.'}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
