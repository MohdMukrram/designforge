import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldAlert, Sparkles, Lock, Unlock, Loader2, Gauge, ChevronDown, ChevronUp,
  CheckCircle2, AlertTriangle, Info, BookOpen, RotateCcw, X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ArchComponentDef, EvaluationResult, ProblemDetail, ProblemSummary, SavedDesign, ValidationIssue } from '../types';
import { DiagramStudio } from '../components/canvas/DiagramStudio';
import { DynamicIcon } from '../components/IconMap';
import { SimulatorPanel } from '../components/SimulatorPanel';
import { EvaluationPanel } from '../components/EvaluationPanel';

const CAT_ORDER = ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING', 'STORAGE', 'INFRASTRUCTURE'] as const;

export function HldLabPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const focusTopic = searchParams.get('focus');
  const practiceId = searchParams.get('practiceId');
  const fromInterview = searchParams.get('fromInterview');
  const openSimParam = searchParams.get('openSim');
  const [practiceDone, setPracticeDone] = useState(false);
  const navigate = useNavigate();
  const { user, openAuthModal, refreshUser } = useAuth();

  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [components, setComponents] = useState<ArchComponentDef[]>([]);
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [currentNodes, setCurrentNodes] = useState<any[]>([]);
  const [currentEdges, setCurrentEdges] = useState<any[]>([]);
  const [rationale, setRationale] = useState('');
  const [validation, setValidation] = useState<{ issues: ValidationIssue[]; summary: { errors: number; warnings: number; infos: number; healthScore: number }; disclaimer: string } | null>(null);
  const [evalResult, setEvalResult] = useState<EvaluationResult | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [showSim, setShowSim] = useState(openSimParam === '1');
  const [rightSubTab, setRightSubTab] = useState<'validate' | 'brief' | 'eval' | 'ref'>('validate');
  const [revealed, setRevealed] = useState(false);
  const [savedDesign, setSavedDesign] = useState<SavedDesign | null>(null);
  const [compSearch, setCompSearch] = useState('');
  const [resetVersion, setResetVersion] = useState(0);
  const [forceRightTab, setForceRightTab] = useState<{ tab: string; nonce: number } | undefined>(undefined);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);

  useEffect(() => {
    api<{ components: ArchComponentDef[] }>('/components').then((d) => setComponents(d.components)).catch(() => {});
    api<{ problems: ProblemSummary[] }>('/problems?category=HLD')
      .then((d) => {
        setProblems(d.problems);
        if (!slug && d.problems[0]) navigate(`/hld/${d.problems[0].slug}`, { replace: true });
      })
      .catch(() => {});
  }, [slug, navigate]);

  useEffect(() => {
    if (!slug) return;
    setEvalResult(null);
    setRevealed(false);
    setSavedDesign(null);
    api<{ problem: ProblemDetail }>(`/problems/${slug}`)
      .then((d) => {
        setProblem(d.problem);
        setCurrentNodes(d.problem.starterDiagram.nodes || []);
        setCurrentEdges(d.problem.starterDiagram.edges || []);
        setResetVersion((v) => v + 1);
      })
      .catch(() => {});
  }, [slug]);

  // Real-time architecture validation engine (debounced)
  useEffect(() => {
    const t = setTimeout(() => {
      api('/validate', {
        method: 'POST',
        body: JSON.stringify({ nodes: currentNodes, edges: currentEdges }),
      })
        .then(setValidation)
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [currentNodes, currentEdges]);

  const grouped = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    const map: Record<string, ArchComponentDef[]> = {};
    for (const c of components) {
      if (q && !c.label.toLowerCase().includes(q) && !c.category.toLowerCase().includes(q)) continue;
      if (!map[c.category]) map[c.category] = [];
      map[c.category].push(c);
    }
    return map;
  }, [components, compSearch]);

  const onDragStart = (e: React.DragEvent, comp: ArchComponentDef) => {
    e.dataTransfer.setData(
      'application/designforge-node',
      JSON.stringify({
        type: 'archNode',
        data: {
          label: comp.label,
          componentType: comp.type,
          category: comp.category,
          icon: comp.icon,
          color: comp.color,
          subtitle: comp.category,
          description: comp.description,
          config: { ...comp.defaultProps },
        },
      })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleEvaluate = async () => {
    if (!problem) return;
    setEvaluating(true);
    try {
      const res = await api<{ evaluation: EvaluationResult }>('/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          problemId: problem.id,
          nodes: currentNodes,
          edges: currentEdges,
          rationale,
          designId: savedDesign?.id || null,
        }),
      });
      setEvalResult(res.evaluation);
      setRightSubTab('eval');
      setForceRightTab({ tab: 'studio-right', nonce: Date.now() });
      if (user) await refreshUser();
    } finally {
      setEvaluating(false);
    }
  };

  const handleReveal = async () => {
    if (!problem) return;
    const d = await api<{ problem: ProblemDetail }>(`/problems/${problem.slug}?revealSolution=true`);
    setProblem(d.problem);
    setRevealed(true);
    setRightSubTab('ref');
  };

  const handleSave = async (payload: any): Promise<SavedDesign | null> => {
    if (!user) {
      openAuthModal();
      return null;
    }
    const res = await api<{ design: SavedDesign }>('/designs', {
      method: 'POST',
      body: JSON.stringify({
        id: savedDesign?.id,
        problemId: problem?.id,
        title: `${problem?.title || 'HLD'} Architecture`,
        diagramType: 'ARCHITECTURE',
        nodes: payload.nodes,
        edges: payload.edges,
        viewport: payload.viewport,
        notes: rationale,
        isPublic: payload.isPublic,
      }),
    });
    setSavedDesign(res.design);
    await refreshUser();
    return res.design;
  };

  const palette = (
    <div className="p-2.5 space-y-3">
      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">HLD Problem</label>
        <select
          value={slug || ''}
          onChange={(e) => navigate(`/hld/${e.target.value}`)}
          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
        >
          {problems.map((p) => (
            <option key={p.id} value={p.slug}>{p.title} ({p.difficulty})</option>
          ))}
        </select>
      </div>

      <input
        value={compSearch}
        onChange={(e) => setCompSearch(e.target.value)}
        placeholder="Filter components..."
        className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
      />

      {CAT_ORDER.filter((c) => grouped[c]?.length).map((cat) => (
        <div key={cat} className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-0.5">{cat}</div>
          {grouped[cat].map((comp) => (
            <div
              key={comp.id}
              draggable
              onDragStart={(e) => onDragStart(e, comp)}
              title={comp.description}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#070B14] border border-[#1E2942] hover:border-blue-500/50 cursor-grab active:cursor-grabbing text-[11.5px] text-slate-200 transition"
            >
              <span className="w-5 h-5 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: `${comp.color}1F`, color: comp.color }}>
                <DynamicIcon name={comp.icon} className="w-3.5 h-3.5" />
              </span>
              <span className="truncate font-medium">{comp.label}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  const rightPanel = (
    <div className="space-y-3 text-xs">
      <div className="sticky -top-3 z-10 -mx-3 px-3 pt-3 pb-2 bg-[#0B1120] border-b border-[#1E2942]/70">
        <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-[#070B14] p-0.5 border border-[#1E2942]">
          {[
            { id: 'validate', label: 'Lint' },
            { id: 'brief', label: 'Brief' },
            { id: 'eval', label: 'Score' },
            { id: 'ref', label: 'Ref' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setRightSubTab(t.id as any)}
              className={`py-1 rounded text-[10px] font-semibold cursor-pointer ${rightSubTab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {rightSubTab === 'validate' && (
        <div className="space-y-2.5">
          {validation && (
            <div className="p-2.5 rounded-xl bg-[#070B14] border border-[#1E2942] flex items-center justify-between">
              <div>
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Health Score</div>
                <div className={`text-lg font-extrabold font-mono ${validation.summary.healthScore >= 80 ? 'text-emerald-400' : validation.summary.healthScore >= 55 ? 'text-amber-300' : 'text-rose-400'}`}>
                  {validation.summary.healthScore}/100
                </div>
              </div>
              <div className="flex gap-1.5 text-[10px] font-mono">
                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">{validation.summary.errors}E</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">{validation.summary.warnings}W</span>
                <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300">{validation.summary.infos}I</span>
              </div>
            </div>
          )}

          {(validation?.issues || []).length === 0 ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 text-[11px] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> Zero heuristic issues found!
            </div>
          ) : (
            validation!.issues.map((issue) => (
              <div
                key={issue.id}
                className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
                  issue.severity === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30'
                    : issue.severity === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/30'
                    : 'bg-blue-500/10 border-blue-500/25'
                }`}
              >
                <div className="flex items-start gap-1.5 font-semibold text-white">
                  {issue.severity === 'error' ? <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" /> :
                   issue.severity === 'warning' ? <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" /> :
                   <Info className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />}
                  <span>{issue.title}</span>
                </div>
                <p className="text-slate-300 leading-snug">{issue.explanation}</p>
                <p className="text-slate-400 italic">Fix: {issue.suggestion}</p>
              </div>
            ))
          )}
          <div className="text-[10px] text-slate-500 leading-snug pt-1">{validation?.disclaimer}</div>
        </div>
      )}

      {rightSubTab === 'brief' && problem && (
        <div className="space-y-3">
          <div>
            <div className="text-sm font-bold text-white">{problem.title}</div>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{problem.statement}</p>
          </div>
          {problem.capacityEstimation && (
            <div className="p-2.5 rounded-xl bg-[#070B14] border border-[#1E2942] space-y-1 text-[10.5px]">
              <div className="font-bold text-blue-300 uppercase text-[10px]">Scale Targets</div>
              <div className="grid grid-cols-2 gap-1 text-slate-300">
                <span>DAU: <strong className="text-white">{problem.capacityEstimation.dau}</strong></span>
                <span>RPS: <strong className="text-white">{problem.capacityEstimation.rps}</strong></span>
                <span>Write: <strong className="text-white">{problem.capacityEstimation.writeRps}</strong></span>
                <span>Storage: <strong className="text-white">{problem.capacityEstimation.storagePerDay}</strong></span>
              </div>
            </div>
          )}
          <div>
            <div className="text-[10px] font-bold uppercase text-emerald-300 mb-1">Functional Reqs</div>
            {problem.functionalReqs.map((r, i) => <div key={i} className="text-[11px] text-slate-300">• {r}</div>)}
          </div>
          {problem.apiDesign && (
            <div>
              <div className="text-[10px] font-bold uppercase text-violet-300 mb-1">Core APIs</div>
              <div className="space-y-1">
                {problem.apiDesign.map((a, i) => (
                  <div key={i} className="p-1.5 rounded bg-[#070B14] border border-[#1E2942] font-mono text-[10px]">
                    <span className="text-emerald-400 font-bold">{a.method}</span> <span className="text-blue-200">{a.path}</span>
                    <div className="text-slate-400 font-sans mt-0.5">{a.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Design Rationale & Trade-offs</label>
            <textarea
              rows={3}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Document QPS estimation, sharding keys, caching strategy, failover trade-offs..."
              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-2 text-[11px] text-slate-200 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {rightSubTab === 'eval' && (
        evalResult ? <EvaluationPanel result={evalResult} /> : (
          <div className="text-center py-8 text-slate-400 space-y-2">
            <Sparkles className="w-6 h-6 text-violet-400 mx-auto" />
            <p className="text-[11px]">Click <strong>Evaluate</strong> to score your architecture across scale, resilience, DB choices, and trade-offs.</p>
          </div>
        )
      )}

      {rightSubTab === 'ref' && problem && (
        <div className="space-y-2.5">
          {!revealed && problem.referenceSolution.locked ? (
            <div className="p-4 rounded-xl bg-[#070B14] border border-[#1E2942] text-center space-y-2.5">
              <Lock className="w-6 h-6 text-amber-400 mx-auto" />
              <div className="text-xs font-bold text-white">Reference Architecture Hidden</div>
              <p className="text-[11px] text-slate-400">Draft and validate your own solution before viewing one possible reference architecture.</p>
              <button
                onClick={handleReveal}
                className="px-3 py-1.5 rounded-lg bg-amber-600/20 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-1 mx-auto cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" /> Reveal Reference
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-100 text-[11px]">{problem.referenceSolution.summary}</div>
              {problem.referenceSolution.keyDecisions.map((k, i) => (
                <div key={i} className="p-2 rounded-lg bg-[#070B14] border border-[#1E2942] text-[11px] text-slate-300">• {k}</div>
              ))}
              {problem.referenceSolution.diagram?.nodes?.length > 0 && (
                <button
                  onClick={() => {
                    setCurrentNodes(problem.referenceSolution.diagram.nodes);
                    setCurrentEdges(problem.referenceSolution.diagram.edges);
                    setResetVersion((v) => v + 1);
                  }}
                  className="w-full py-2 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-200 text-xs font-semibold cursor-pointer"
                >
                  Load Reference onto Canvas
                </button>
              )}
              <div className="space-y-1.5 pt-2 border-t border-[#1E2942]">
                <div className="text-[10px] font-bold uppercase text-amber-300">Failure Scenarios</div>
                {problem.failureScenarios.map((fs, i) => (
                  <div key={i} className="p-2 rounded-lg bg-[#070B14] border border-[#1E2942] text-[10.5px]">
                    <div className="font-semibold text-white">{fs.scenario}</div>
                    <div className="text-slate-400 mt-0.5">{fs.mitigation}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const bottomDrawer = (
    <div className="shrink-0 border-t border-[#1E2942] bg-[#0B1120]">
      <button
        onClick={() => setShowSim((s) => !s)}
        className="w-full h-8 px-3 flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
      >
        <span className="flex items-center gap-1.5">
          <Gauge className="w-3.5 h-3.5 text-amber-400" /> System Design Simulator (Traffic, Latency, Storage & Chaos Scenarios)
        </span>
        {showSim ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
      </button>
      {showSim && (
        <div className="max-h-[340px] overflow-y-auto border-t border-[#1E2942] bg-[#070B14]">
          <SimulatorPanel compact />
        </div>
      )}
    </div>
  );

  const markPracticeComplete = async () => {
    if (!practiceId) return;
    await api(`/interview-room/practice/${practiceId}/complete`, { method: 'POST' });
    setPracticeDone(true);
    await refreshUser();
  };

  return (
    <div className="h-full w-full overflow-hidden flex flex-col">
      {fromInterview && focusTopic && (
        <div className="shrink-0 px-3 py-1.5 bg-gradient-to-r from-violet-600/25 via-blue-600/20 to-indigo-600/25 border-b border-violet-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-violet-100">
            <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
            <span><strong>Interview Practice Mission:</strong> Strengthen <span className="text-amber-300 font-semibold">{focusTopic}</span></span>
          </div>
          <div className="flex items-center gap-2">
            {practiceId && (
              <button
                onClick={markPracticeComplete}
                disabled={practiceDone}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                  practiceDone ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                <CheckCircle2 className="w-3 h-3" /> {practiceDone ? 'Practice Completed (+80 XP)' : 'Mark Practice Complete'}
              </button>
            )}
            <button onClick={() => navigate('/interview-room')} className="text-[11px] text-blue-300 hover:underline cursor-pointer">
              Back to Interview Room
            </button>
          </div>
        </div>
      )}
      {/* Always-visible compact HLD Practice bar */}
      <div className="h-9 shrink-0 px-3 flex items-center justify-between gap-2 border-b border-[#1E2942] bg-[#070B14]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setQuestionModalOpen(true)}
            className="px-2.5 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-[11px] font-semibold text-blue-200 flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Question Brief
          </button>
          <button
            onClick={() => { setCurrentNodes([]); setCurrentEdges([]); setResetVersion((v) => v + 1); }}
            className="px-2 py-1 rounded-md bg-[#0D1322] hover:bg-rose-500/15 border border-[#1E2942] text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Blank Canvas
          </button>
        </div>
        <button
          onClick={() => setShowSim((s) => !s)}
          className="px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-semibold text-amber-200 flex items-center gap-1 cursor-pointer"
        >
          <Gauge className="w-3.5 h-3.5" /> {showSim ? 'Hide Simulator' : 'Simulate Load'}
        </button>
      </div>

      <div className="flex-1 min-h-0">
      <DiagramStudio
        mode="HLD"
        diagramType="ARCHITECTURE"
        title={problem ? `${problem.title} — HLD` : 'HLD Lab'}
        initialNodes={currentNodes}
        initialEdges={currentEdges}
        resetKey={`${slug || 'none'}:${resetVersion}`}
        forceRightTab={forceRightTab}
        palette={palette}
        rightExtraTab={{ id: 'studio-right', label: 'Validate & Score', content: rightPanel }}
        bottomDrawer={bottomDrawer}
        onChange={(nds, eds) => {
          setCurrentNodes(nds);
          setCurrentEdges(eds);
        }}
        onSave={handleSave}
        savedDesign={savedDesign}
        toolbarExtra={
          <button
            onClick={handleEvaluate}
            disabled={evaluating || !problem}
            className="px-2.5 py-1 rounded-md bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            {evaluating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Evaluate
          </button>
        }
      />
      </div>

      {questionModalOpen && problem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-label={problem.title} className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-[#1E2942] bg-[#0D1322] p-6 shadow-2xl relative space-y-4 text-xs">
            <button onClick={() => setQuestionModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-bold">HLD · {problem.difficulty}</span>
              <h2 className="text-xl font-extrabold text-white mt-2">{problem.title}</h2>
              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{problem.statement}</p>
            </div>
            {problem.capacityEstimation && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-[#070B14] border border-[#1E2942]">
                <div><div className="text-[10px] text-slate-400">DAU</div><div className="font-mono font-bold text-white">{problem.capacityEstimation.dau}</div></div>
                <div><div className="text-[10px] text-slate-400">Read RPS</div><div className="font-mono font-bold text-blue-300">{problem.capacityEstimation.rps}</div></div>
                <div><div className="text-[10px] text-slate-400">Write RPS</div><div className="font-mono font-bold text-amber-300">{problem.capacityEstimation.writeRps}</div></div>
                <div><div className="text-[10px] text-slate-400">Storage/day</div><div className="font-mono font-bold text-emerald-300">{problem.capacityEstimation.storagePerDay}</div></div>
              </div>
            )}
            <div>
              <div className="font-bold text-emerald-300 uppercase text-[10px] mb-1.5">Functional Requirements</div>
              <ul className="space-y-1 text-slate-200">{problem.functionalReqs.map((r, i) => <li key={i}>• {r}</li>)}</ul>
            </div>
            <div>
              <div className="font-bold text-violet-300 uppercase text-[10px] mb-1.5">Non-Functional Requirements</div>
              <ul className="space-y-1 text-slate-300">{problem.nonFunctionalReqs.map((r, i) => <li key={i}>• {r}</li>)}</ul>
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setQuestionModalOpen(false)} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer">
                Start Architecting
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
