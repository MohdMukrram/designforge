import React, { useEffect, useState } from 'react';
import { ReactFlow, Background, BackgroundVariant, ReactFlowProvider } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CheckCircle2, XCircle, Lightbulb, Play, Cpu, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { CodeLanguage, DesignPatternItem } from '../types';
import { nodeTypes, edgeTypes, DiagramSvgDefs } from '../components/canvas/CustomNodes';

interface PatternCheckResult {
  passed: boolean;
  status: 'passed' | 'partial' | 'failed';
  score: number;
  passedCount: number;
  totalCount: number;
  language: CodeLanguage;
  checks: { id: string; label: string; passed: boolean; detail: string }[];
  diagnostics: string[];
  summary: string;
  xpEarned?: number;
  securityNotice: string;
}

export function PatternsPage() {
  const { user, refreshUser } = useAuth();
  const [patterns, setPatterns] = useState<DesignPatternItem[]>([]);
  const [active, setActive] = useState<DesignPatternItem | null>(null);
  const [catFilter, setCatFilter] = useState<'ALL' | 'Creational' | 'Structural' | 'Behavioral'>('ALL');
  const [lang, setLang] = useState<CodeLanguage>('typescript');
  const [attemptLang, setAttemptLang] = useState<CodeLanguage>('typescript');
  const [attempt, setAttempt] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<PatternCheckResult | null>(null);
  const [checkErr, setCheckErr] = useState('');

  useEffect(() => {
    api<{ patterns: DesignPatternItem[] }>('/patterns')
      .then((d) => {
        setPatterns(d.patterns);
        if (d.patterns[0]) setActive(d.patterns[0]);
      })
      .catch(() => {});
  }, []);

  const filtered = patterns.filter((p) => catFilter === 'ALL' || p.category === catFilter);
  const completedSet = new Set<string>((user as any)?.completedPatterns || []);

  const verifyExercise = async () => {
    if (!active) return;
    setChecking(true);
    setCheckErr('');
    setCheckResult(null);
    try {
      const res = await api<PatternCheckResult>(`/patterns/${active.slug}/check`, {
        method: 'POST',
        body: JSON.stringify({ code: attempt, language: attemptLang }),
      });
      setCheckResult(res);
      if (res.passed && res.xpEarned && user) {
        await refreshUser();
      }
    } catch (err: any) {
      setCheckErr(err.message || 'Could not verify code. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="p-5 lg:p-7 max-w-[1440px] mx-auto space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 text-violet-400" /> Design Patterns Library
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            All 14 essential GoF patterns with visual UML, multi-language code, trade-offs &amp; strict structural verification.
            {user && <span className="ml-2 text-emerald-400 font-semibold">{completedSet.size}/14 mastered</span>}
          </p>
        </div>
        <div className="flex gap-1 rounded-xl bg-[#0D1322] border border-[#1E2942] p-0.5">
          {(['ALL', 'Creational', 'Structural', 'Behavioral'] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${catFilter === c ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sidebar list */}
        <div className="lg:col-span-3 space-y-1.5 max-h-[75vh] overflow-y-auto pr-1">
          {filtered.map((p) => {
            const mastered = completedSet.has(p.slug);
            return (
              <button
                key={p.id}
                onClick={() => { setActive(p); setCheckResult(null); setCheckErr(''); setAttempt(''); }}
                className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                  active?.id === p.id
                    ? 'bg-violet-600/15 border-violet-500/50 text-white'
                    : 'bg-[#0D1322] border-[#1E2942] text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    {mastered && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {p.name}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#070B14] text-slate-400">{p.category}</span>
                </div>
                <div className="text-[10.5px] text-slate-400 line-clamp-1 mt-0.5">{p.summary}</div>
              </button>
            );
          })}
        </div>

        {/* Detail View */}
        {active && (
          <div className="lg:col-span-9 space-y-5">
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-white">{active.name}</h2>
                <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-[10px] font-bold text-violet-300">{active.category}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-[10px] font-bold text-blue-300">{active.difficulty}</span>
                {completedSet.has(active.slug) && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Mastered
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-300">{active.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                <div className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942]">
                  <div className="text-[10px] font-bold uppercase text-blue-300 mb-1">Problem It Solves</div>
                  <p className="text-slate-300 leading-relaxed">{active.problemSolved}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942]">
                  <div className="text-[10px] font-bold uppercase text-emerald-300 mb-1">Real-World Example</div>
                  <p className="text-slate-300 leading-relaxed">{active.realWorldEx}</p>
                </div>
              </div>
            </div>

            {/* Live Visual UML */}
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-4">
              <div className="text-xs font-bold text-white mb-2">Interactive UML Representation</div>
              <div className="h-[290px] rounded-xl overflow-hidden border border-[#1E2942] bg-[#070B14] relative">
                <DiagramSvgDefs />
                <ReactFlowProvider key={active.id}>
                  <ReactFlow
                    nodes={active.umlDiagram.nodes}
                    edges={active.umlDiagram.edges}
                    nodeTypes={nodeTypes}
                    edgeTypes={edgeTypes}
                    fitView
                    fitViewOptions={{ padding: 0.28 }}
                    nodesDraggable
                    nodesConnectable={false}
                  >
                    <Background variant={BackgroundVariant.Dots} gap={20} color="#1E2B48" />
                  </ReactFlow>
                </ReactFlowProvider>
              </div>
            </div>

            {/* Multi-language reference code */}
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E2942] flex items-center justify-between bg-[#0B1120]">
                <span className="text-xs font-bold text-white">Reference Implementation</span>
                <div className="flex gap-1">
                  {(['typescript', 'python', 'java', 'cpp'] as CodeLanguage[]).map((l) => (
                    <button
                      key={l}
                      onClick={() => setLang(l)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold uppercase cursor-pointer ${
                        lang === l ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {l === 'cpp' ? 'C++' : l}
                    </button>
                  ))}
                </div>
              </div>
              <pre className="p-4 text-xs font-mono text-blue-100 bg-[#070B14] overflow-x-auto leading-relaxed">
                {active.codeSamples[lang]}
              </pre>
            </div>

            {/* When to use / When NOT to use */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-2">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> When to Use</div>
                {active.whenToUse.map((w, i) => <div key={i} className="text-slate-300">• {w}</div>)}
              </div>
              <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-2">
                <div className="font-bold text-rose-300 flex items-center gap-1.5"><XCircle className="w-4 h-4" /> When NOT to Use</div>
                {active.whenNotToUse.map((w, i) => <div key={i} className="text-slate-300">• {w}</div>)}
              </div>
            </div>

            {/* Strict Practice Exercise Verifier */}
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-400" /> {active.practiceExercise.title}
                </div>
                <div className="flex items-center gap-1">
                  {(['typescript', 'python', 'java', 'cpp'] as CodeLanguage[]).map((l) => (
                    <button
                      key={l}
                      onClick={() => setAttemptLang(l)}
                      className={`px-2 py-1 rounded text-[10.5px] font-semibold uppercase cursor-pointer ${
                        attemptLang === l ? 'bg-violet-600 text-white' : 'bg-[#070B14] border border-[#1E2942] text-slate-400 hover:text-white'
                      }`}
                    >
                      {l === 'cpp' ? 'C++' : l}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-slate-300">{active.practiceExercise.prompt}</p>
              <div className="text-[11px] text-slate-400">Hints: {active.practiceExercise.hints.join(' · ')}</div>
              <textarea
                rows={8}
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
                spellCheck={false}
                placeholder={`Write your real ${attemptLang.toUpperCase()} implementation of ${active.name} here...\nComments & strings are ignored by the verifier.`}
                className="w-full rounded-xl bg-[#070B14] border border-[#1E2942] p-3 font-mono text-xs text-slate-100 focus:border-blue-500 focus:outline-none leading-relaxed"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  onClick={verifyExercise}
                  disabled={checking || !attempt.trim()}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  {checking ? 'Verifying...' : 'Check Solution'}
                </button>
                <span className="text-[10.5px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Static syntax + GoF structure verification (comments stripped)
                </span>
              </div>

              {checkErr && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                  {checkErr}
                </div>
              )}

              {checkResult && (
                <div className={`rounded-xl border p-4 space-y-3 ${
                  checkResult.passed
                    ? 'bg-emerald-500/8 border-emerald-500/35'
                    : checkResult.status === 'partial'
                    ? 'bg-amber-500/8 border-amber-500/35'
                    : 'bg-rose-500/8 border-rose-500/35'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className={`font-bold text-xs flex items-center gap-1.5 ${
                      checkResult.passed ? 'text-emerald-300' : checkResult.status === 'partial' ? 'text-amber-300' : 'text-rose-300'
                    }`}>
                      {checkResult.passed ? <CheckCircle2 className="w-4 h-4" /> : checkResult.status === 'partial' ? <AlertTriangle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      {checkResult.summary}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#070B14] border border-[#1E2942] text-white">Score: {checkResult.score}/100</span>
                      {checkResult.xpEarned ? (
                        <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">+{checkResult.xpEarned} XP</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {checkResult.checks.map((c) => (
                      <div key={c.id} className="flex items-start gap-2 text-[11.5px] p-2 rounded-lg bg-[#070B14]/70 border border-[#1E2942]/80">
                        {c.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className={`font-semibold ${c.passed ? 'text-slate-100' : 'text-rose-200'}`}>{c.label}</div>
                          <div className="text-slate-400 text-[10.5px]">{c.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
