import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Code2, Layers, Sparkles, Lock, Unlock, Loader2, CheckCircle2, FileText, X, BookOpen, RotateCcw,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { CodeLanguage, DiagramType, EvaluationResult, ProblemDetail, ProblemSummary, SavedDesign } from '../types';
import { DiagramStudio } from '../components/canvas/DiagramStudio';
import { CodeWorkspace } from '../components/CodeWorkspace';
import { EvaluationPanel } from '../components/EvaluationPanel';

const UML_PALETTE = [
  { group: 'Structure', items: [
    { label: 'Class', umlKind: 'class', color: '#3B82F6', attrs: ['- id: string'], methods: ['+ execute(): void'] },
    { label: 'Interface', umlKind: 'interface', stereotype: '<<interface>>', color: '#8B5CF6', attrs: [], methods: ['+ handle(): boolean'] },
    { label: 'Abstract Class', umlKind: 'abstract', stereotype: '<<abstract>>', color: '#0EA5E9', attrs: ['# state: any'], methods: ['+ abstract run(): void'] },
    { label: 'Enum', umlKind: 'enum', stereotype: '<<enum>>', color: '#F59E0B', attrs: ['PENDING', 'ACTIVE', 'DONE'], methods: [] },
    { label: 'Object Instance', umlKind: 'object', stereotype: '<<object>>', color: '#10B981', attrs: ['id = "obj_1"'], methods: [] },
  ]},
  { group: 'Sequence / Flow', items: [
    { label: 'Lifeline Actor', umlKind: 'lifeline', stereotype: '<<actor>>', color: '#A78BFA', attrs: [], methods: [] },
    { label: 'Action Step', umlKind: 'action', color: '#38BDF8', attrs: [], methods: [] },
    { label: 'Decision', umlKind: 'decision', color: '#F59E0B', attrs: [], methods: [] },
    { label: 'State Node', umlKind: 'state', color: '#0EA5E9', attrs: [], methods: [] },
    { label: 'Start Node', umlKind: 'start', color: '#10B981', attrs: [], methods: [] },
    { label: 'End Node', umlKind: 'end', color: '#F43F5C', attrs: [], methods: [] },
  ]},
];

const DIAGRAM_TYPES: { id: DiagramType; label: string }[] = [
  { id: 'CLASS', label: 'Class' },
  { id: 'OBJECT', label: 'Object' },
  { id: 'SEQUENCE', label: 'Sequence' },
  { id: 'ACTIVITY', label: 'Activity' },
  { id: 'STATE', label: 'State' },
];

export function LldLabPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const focusTopic = searchParams.get('focus');
  const practiceId = searchParams.get('practiceId');
  const fromInterview = searchParams.get('fromInterview');
  const [practiceDone, setPracticeDone] = useState(false);
  const navigate = useNavigate();
  const { user, openAuthModal, refreshUser } = useAuth();

  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [diagramType, setDiagramType] = useState<DiagramType>('CLASS');
  const [viewMode, setViewMode] = useState<'canvas' | 'code' | 'split'>('canvas');
  const [language, setLanguage] = useState<CodeLanguage>('typescript');
  const [codeByLang, setCodeByLang] = useState<Record<CodeLanguage, string>>({ typescript: '', python: '', java: '', cpp: '' });
  const [currentNodes, setCurrentNodes] = useState<any[]>([]);
  const [currentEdges, setCurrentEdges] = useState<any[]>([]);
  const [rationale, setRationale] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<EvaluationResult | null>(null);
  const [savedDesign, setSavedDesign] = useState<SavedDesign | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [rightSubTab, setRightSubTab] = useState<'reqs' | 'eval' | 'ref'>('reqs');
  const [resetVersion, setResetVersion] = useState(0);
  const [forceRightTab, setForceRightTab] = useState<{ tab: string; nonce: number } | undefined>(undefined);
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);

  useEffect(() => {
    api<{ problems: ProblemSummary[] }>('/problems?category=LLD')
      .then((d) => {
        setProblems(d.problems);
        if (!slug && d.problems[0]) navigate(`/lld/${d.problems[0].slug}`, { replace: true });
      })
      .catch(() => {});
  }, [slug, navigate]);

  useEffect(() => {
    if (!slug) return;
    setEvalResult(null);
    setRevealed(false);
    setSavedDesign(null);
    setRightSubTab('reqs');
    api<{ problem: ProblemDetail }>(`/problems/${slug}`)
      .then((d) => {
        setProblem(d.problem);
        setCurrentNodes(d.problem.starterDiagram.nodes || []);
        setCurrentEdges(d.problem.starterDiagram.edges || []);
        setResetVersion((v) => v + 1);
        setCodeByLang(
          d.problem.starterCode || {
            typescript: '// Implement your design here\n',
            python: '# Implement your design here\n',
            java: '// Implement your design here\n',
            cpp: '// Implement your design here\n',
          }
        );
      })
      .catch(() => {});
  }, [slug]);

  const handleRevealSolution = async () => {
    if (!problem) return;
    const d = await api<{ problem: ProblemDetail }>(`/problems/${problem.slug}?revealSolution=true`);
    setProblem(d.problem);
    setRevealed(true);
    setRightSubTab('ref');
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
          code: codeByLang[language],
          language,
          rationale,
          designId: savedDesign?.id || null,
        }),
      });
      setEvalResult(res.evaluation);
      setRightSubTab('eval');
      setForceRightTab({ tab: 'brief', nonce: Date.now() });
      if (viewMode === 'code') setEvalModalOpen(true);
      if (user) await refreshUser();
    } finally {
      setEvaluating(false);
    }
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
        title: `${problem?.title || 'LLD'} — ${diagramType}`,
        diagramType,
        nodes: payload.nodes,
        edges: payload.edges,
        viewport: payload.viewport,
        codeSnippets: codeByLang,
        notes: rationale,
        isPublic: payload.isPublic,
      }),
    });
    setSavedDesign(res.design);
    await refreshUser();
    return res.design;
  };

  const onPaletteDragStart = (e: React.DragEvent, item: any) => {
    e.dataTransfer.setData(
      'application/designforge-node',
      JSON.stringify({
        type: 'umlNode',
        data: {
          label: item.label,
          umlKind: item.umlKind,
          stereotype: item.stereotype,
          color: item.color,
          attributes: item.attrs,
          methods: item.methods,
          constructors: item.umlKind === 'class' ? [`${item.label}()`] : [],
        },
      })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const palette = (
    <div className="p-3 space-y-4">
      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">LLD Problem</label>
        <select
          value={slug || ''}
          onChange={(e) => navigate(`/lld/${e.target.value}`)}
          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
        >
          {problems.map((p) => (
            <option key={p.id} value={p.slug}>{p.title} ({p.difficulty})</option>
          ))}
        </select>
      </div>

      <div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Diagram Type</div>
        <div className="grid grid-cols-3 gap-1">
          {DIAGRAM_TYPES.map((dt) => (
            <button
              key={dt.id}
              onClick={() => setDiagramType(dt.id)}
              className={`py-1 rounded text-[10px] font-semibold cursor-pointer transition ${
                diagramType === dt.id ? 'bg-violet-600 text-white' : 'bg-[#070B14] text-slate-400 border border-[#1E2942] hover:text-white'
              }`}
            >
              {dt.label}
            </button>
          ))}
        </div>
      </div>

      {UML_PALETTE.map((g) => (
        <div key={g.group} className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{g.group}</div>
          {g.items.map((item) => (
            <div
              key={item.label}
              draggable
              onDragStart={(e) => onPaletteDragStart(e, item)}
              className="flex items-center gap-2 p-2 rounded-lg bg-[#070B14] border border-[#1E2942] hover:border-violet-400/60 cursor-grab active:cursor-grabbing text-xs text-slate-200"
            >
              <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: item.color }} />
              <span className="truncate font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  const rightBriefContent = (
    <div className="space-y-3 text-xs">
      <div className="sticky -top-3 z-10 -mx-3 px-3 pt-3 pb-2 bg-[#0B1120] border-b border-[#1E2942]/70">
        <div className="flex rounded-lg bg-[#070B14] p-0.5 border border-[#1E2942]">
          <button onClick={() => setRightSubTab('reqs')} className={`flex-1 py-1 text-[10.5px] font-semibold rounded cursor-pointer ${rightSubTab === 'reqs' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Brief</button>
          <button onClick={() => setRightSubTab('eval')} className={`flex-1 py-1 text-[10.5px] font-semibold rounded cursor-pointer ${rightSubTab === 'eval' ? 'bg-violet-600 text-white' : 'text-slate-400'}`}>Score</button>
          <button onClick={() => setRightSubTab('ref')} className={`flex-1 py-1 text-[10.5px] font-semibold rounded cursor-pointer ${rightSubTab === 'ref' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}>Ref</button>
        </div>
      </div>

      {rightSubTab === 'reqs' && problem && (
        <div className="space-y-3">
          <div>
            <div className="text-sm font-bold text-white">{problem.title}</div>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{problem.statement}</p>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-300 mb-1">Functional Reqs</div>
            <ul className="space-y-1 text-[11px] text-slate-300">
              {problem.functionalReqs.map((r, i) => <li key={i} className="flex gap-1.5"><CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" /> {r}</li>)}
            </ul>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300 mb-1">Non-Functional Reqs</div>
            <ul className="space-y-1 text-[11px] text-slate-400">
              {problem.nonFunctionalReqs.map((r, i) => <li key={i}>• {r}</li>)}
            </ul>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-1">Core Entities</div>
            <div className="space-y-1.5">
              {problem.entities.map((e) => (
                <div key={e.name} className="p-2 rounded-lg bg-[#070B14] border border-[#1E2942]">
                  <div className="font-mono font-semibold text-white text-[11px]">{e.name}</div>
                  <div className="text-[10.5px] text-slate-400">{e.responsibility}</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Design Rationale / Notes</label>
            <textarea
              rows={3}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Explain patterns used (Strategy/State), concurrency safety, SOLID choices..."
              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-2 text-[11px] text-slate-200 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {rightSubTab === 'eval' && (
        evalResult ? <EvaluationPanel result={evalResult} /> : (
          <div className="text-center py-8 text-slate-400 space-y-2">
            <Sparkles className="w-6 h-6 text-violet-400 mx-auto" />
            <p className="text-[11px]">Click <strong>Evaluate</strong> in the toolbar to score your UML diagram, SOLID structure, code, and rationale.</p>
          </div>
        )
      )}

      {rightSubTab === 'ref' && problem && (
        <div className="space-y-3">
          {!revealed && problem.referenceSolution.locked ? (
            <div className="p-4 rounded-xl bg-[#070B14] border border-[#1E2942] text-center space-y-2.5">
              <Lock className="w-6 h-6 text-amber-400 mx-auto" />
              <div className="text-xs font-bold text-white">Reference Solution Hidden</div>
              <p className="text-[11px] text-slate-400">Attempt your UML diagram and code first to maximize learning.</p>
              <button
                onClick={handleRevealSolution}
                className="px-3 py-1.5 rounded-lg bg-amber-600/20 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-1 mx-auto cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" /> Reveal Reference
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-100 text-[11px] leading-relaxed">
                {problem.referenceSolution.summary}
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase text-slate-400">Key Decisions</div>
                {problem.referenceSolution.keyDecisions.map((kd, i) => (
                  <div key={i} className="p-2 rounded-lg bg-[#070B14] border border-[#1E2942] text-[11px] text-slate-300">• {kd}</div>
                ))}
              </div>
              {problem.referenceSolution.diagram?.nodes?.length > 0 && (
                <button
                  onClick={() => {
                    setCurrentNodes(problem.referenceSolution.diagram.nodes);
                    setCurrentEdges(problem.referenceSolution.diagram.edges);
                    setResetVersion((v) => v + 1);
                  }}
                  className="w-full py-2 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-200 text-xs font-semibold cursor-pointer"
                >
                  Load Reference UML onto Canvas
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const handleStartBlank = () => {
    setCurrentNodes([]);
    setCurrentEdges([]);
    setResetVersion((v) => v + 1);
  };

  const markPracticeComplete = async () => {
    if (!practiceId) return;
    await api(`/interview-room/practice/${practiceId}/complete`, { method: 'POST' });
    setPracticeDone(true);
    await refreshUser();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {fromInterview && focusTopic && (
        <div className="shrink-0 px-3 py-1.5 bg-gradient-to-r from-violet-600/25 via-blue-600/20 to-indigo-600/25 border-b border-violet-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-violet-100">
            <Sparkles className="w-3.5 h-3.5 text-violet-300 shrink-0" />
            <span><strong>Interview Practice Mission:</strong> Focus on <span className="text-amber-300 font-semibold">{focusTopic}</span></span>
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
      {/* Sub-header mode switch + always-visible Practice Stepper */}
      <div className="min-h-10 shrink-0 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2942] bg-[#070B14]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setQuestionModalOpen(true)}
            className="px-2.5 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-[11px] font-semibold text-blue-200 flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Question Brief
          </button>
          <div className="flex items-center gap-0.5 rounded-md bg-[#0D1322] border border-[#1E2942] p-0.5">
            {[
              { id: 'canvas', label: '1. UML Canvas', icon: Layers },
              { id: 'split', label: 'Split', icon: FileText },
              { id: 'code', label: '2. Code Editor', icon: Code2 },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setViewMode(m.id as any)}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                  viewMode === m.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <m.icon className="w-3 h-3" /> {m.label}
              </button>
            ))}
          </div>
          <button
            onClick={handleStartBlank}
            title="Clear canvas to design completely from scratch"
            className="px-2 py-1 rounded-md bg-[#0D1322] hover:bg-rose-500/15 border border-[#1E2942] text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Blank
          </button>
        </div>

        <button
          onClick={handleEvaluate}
          disabled={evaluating || !problem}
          className="px-3 py-1 rounded-md bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {evaluating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          3. Evaluate Design
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {viewMode !== 'code' && (
          <div className={`${viewMode === 'split' ? 'h-[52%]' : 'h-full'} min-h-0`}>
            <DiagramStudio
              mode="LLD"
              diagramType={diagramType}
              title={problem ? `${problem.title} (${diagramType})` : 'LLD Lab'}
              initialNodes={currentNodes}
              initialEdges={currentEdges}
              resetKey={`${slug || 'none'}:${resetVersion}`}
              hideMiniMap={viewMode === 'split'}
              forceRightTab={forceRightTab}
              palette={palette}
              rightExtraTab={{ id: 'brief', label: 'Brief & Score', content: rightBriefContent }}
              onChange={(nds, eds) => {
                setCurrentNodes(nds);
                setCurrentEdges(eds);
              }}
              onSave={handleSave}
              savedDesign={savedDesign}
            />
          </div>
        )}

        {viewMode !== 'canvas' && (
          <div className={`${viewMode === 'split' ? 'h-[48%]' : 'h-full'} min-h-0`}>
            <CodeWorkspace
              problemId={problem?.id}
              codeByLang={codeByLang}
              onCodeChange={(l, c) => setCodeByLang((prev) => ({ ...prev, [l]: c }))}
              language={language}
              onLanguageChange={setLanguage}
              complexityNotes={problem?.referenceSolution?.complexityNotes}
            />
          </div>
        )}
      </div>

      {/* Always-accessible Question Brief Modal */}
      {questionModalOpen && problem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-label={problem.title} className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-[#1E2942] bg-[#0D1322] p-6 shadow-2xl relative space-y-4 text-xs">
            <button onClick={() => setQuestionModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <div>
              <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 text-[10px] font-bold">LLD · {problem.difficulty}</span>
              <h2 className="text-xl font-extrabold text-white mt-2">{problem.title}</h2>
              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{problem.statement}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/25 space-y-1.5 text-blue-100">
              <div className="font-bold text-blue-300">How to Practice This Question</div>
              <div>1. Review requirements &amp; entities below, then close this popup.</div>
              <div>2. Edit/add classes, interfaces &amp; arrows on the <strong>UML Canvas</strong> (or click <strong>Blank</strong> to draw from scratch).</div>
              <div>3. Click <strong>2. Code Editor</strong>, implement your classes in TS/Python/Java/C++, and click <strong>Run &amp; Verify Tests</strong>.</div>
              <div>4. Click <strong>3. Evaluate Design</strong> to get your score out of 100 &amp; unlock the Reference Solution!</div>
            </div>
            <div>
              <div className="font-bold text-emerald-300 uppercase text-[10px] mb-1.5">Functional Requirements</div>
              <ul className="space-y-1 text-slate-200">{problem.functionalReqs.map((r, i) => <li key={i}>• {r}</li>)}</ul>
            </div>
            <div>
              <div className="font-bold text-violet-300 uppercase text-[10px] mb-1.5">Non-Functional Requirements</div>
              <ul className="space-y-1 text-slate-300">{problem.nonFunctionalReqs.map((r, i) => <li key={i}>• {r}</li>)}</ul>
            </div>
            <div>
              <div className="font-bold text-amber-300 uppercase text-[10px] mb-1.5">Suggested Entities</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {problem.entities.map((e) => (
                  <div key={e.name} className="p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942]">
                    <div className="font-mono font-semibold text-white">{e.name}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{e.responsibility}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => { setQuestionModalOpen(false); setViewMode('split'); }} className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer">
                Start in Split View
              </button>
              <button onClick={() => setQuestionModalOpen(false)} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer">
                Start Designing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evaluation modal when triggered from Code Editor view */}
      {evalModalOpen && evalResult && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-label="Design Evaluation Report" className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 shadow-2xl relative">
            <button onClick={() => setEvalModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
            <EvaluationPanel result={evalResult} />
          </div>
        </div>
      )}
    </div>
  );
}
