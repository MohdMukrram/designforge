import React, { useEffect, useState } from 'react';
import { ReactFlow, Background, BackgroundVariant, ReactFlowProvider } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CheckCircle2, XCircle, Lightbulb, Play, Cpu } from 'lucide-react';
import { api } from '../lib/api';
import { CodeLanguage, DesignPatternItem } from '../types';
import { nodeTypes, edgeTypes, DiagramSvgDefs } from '../components/canvas/CustomNodes';

export function PatternsPage() {
  const [patterns, setPatterns] = useState<DesignPatternItem[]>([]);
  const [active, setActive] = useState<DesignPatternItem | null>(null);
  const [catFilter, setCatFilter] = useState<'ALL' | 'Creational' | 'Structural' | 'Behavioral'>('ALL');
  const [lang, setLang] = useState<CodeLanguage>('typescript');
  const [attempt, setAttempt] = useState('');
  const [checkMsg, setCheckMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api<{ patterns: DesignPatternItem[] }>('/patterns')
      .then((d) => {
        setPatterns(d.patterns);
        if (d.patterns[0]) setActive(d.patterns[0]);
      })
      .catch(() => {});
  }, []);

  const filtered = patterns.filter((p) => catFilter === 'ALL' || p.category === catFilter);

  const verifyExercise = () => {
    if (!active) return;
    const hit = active.practiceExercise.expectedSymbols.some((sym) => attempt.toLowerCase().includes(sym.toLowerCase()));
    if (attempt.trim().length > 25 && hit) {
      setCheckMsg({ ok: true, text: `Great! Detected expected ${active.name} structure (${active.practiceExercise.expectedSymbols.join(', ')}).` });
    } else {
      setCheckMsg({ ok: false, text: `Include a structured implementation referencing ${active.practiceExercise.expectedSymbols.join(', ')}.` });
    }
  };

  return (
    <div className="p-5 lg:p-7 max-w-[1440px] mx-auto space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 text-violet-400" /> Design Patterns Library
          </h1>
          <p className="text-sm text-slate-400 mt-1">All 14 essential GoF patterns with visual UML, multi-language code, trade-offs, and practice exercises.</p>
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
          {filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => { setActive(p); setCheckMsg(null); setAttempt(''); }}
              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                active?.id === p.id
                  ? 'bg-violet-600/15 border-violet-500/50 text-white'
                  : 'bg-[#0D1322] border-[#1E2942] text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{p.name}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#070B14] text-slate-400">{p.category}</span>
              </div>
              <div className="text-[10.5px] text-slate-400 line-clamp-1 mt-0.5">{p.summary}</div>
            </button>
          ))}
        </div>

        {/* Detail View */}
        {active && (
          <div className="lg:col-span-9 space-y-5">
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-white">{active.name}</h2>
                <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-[10px] font-bold text-violet-300">{active.category}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-[10px] font-bold text-blue-300">{active.difficulty}</span>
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

            {/* Multi-language code */}
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E2942] flex items-center justify-between bg-[#0B1120]">
                <span className="text-xs font-bold text-white">Code Implementation</span>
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

            {/* Practice Exercise */}
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-white flex items-center gap-1.5"><Lightbulb className="w-4 h-4 text-amber-400" /> {active.practiceExercise.title}</div>
              </div>
              <p className="text-slate-300">{active.practiceExercise.prompt}</p>
              <div className="text-[11px] text-slate-400">Hints: {active.practiceExercise.hints.join(' · ')}</div>
              <textarea
                rows={4}
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
                placeholder={`Write your ${active.name} solution sketch here...`}
                className="w-full rounded-xl bg-[#070B14] border border-[#1E2942] p-3 font-mono text-xs text-slate-100 focus:border-blue-500 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <button
                  onClick={verifyExercise}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Check Solution
                </button>
                {checkMsg && <span className={`text-xs font-medium ${checkMsg.ok ? 'text-emerald-400' : 'text-amber-300'}`}>{checkMsg.text}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
