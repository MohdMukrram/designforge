import React, { useEffect, useRef, useState } from 'react';
import { Mic, Send, Clock, CheckCircle2, Play, Award, Loader2, Bot, User } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ProblemSummary, SavedDesign } from '../types';

export function InterviewPage() {
  const { user, openAuthModal, refreshUser } = useAuth();
  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [selectedProblemId, setSelectedProblemId] = useState('url-shortener');
  const [selectedDesignId, setSelectedDesignId] = useState('');
  const [stages, setStages] = useState<string[]>([]);
  const [session, setSession] = useState<any>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ problems: ProblemSummary[] }>('/problems').then((d) => setProblems(d.problems)).catch(() => {});
    if (user) {
      api<{ designs: SavedDesign[] }>('/designs').then((d) => setDesigns(d.designs)).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!session || session.status === 'COMPLETED') return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [session]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages?.length]);

  const startInterview = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    setBusy(true);
    try {
      const linked = designs.find((d) => d.id === selectedDesignId);
      const res = await api('/interviews/start', {
        method: 'POST',
        body: JSON.stringify({
          problemId: selectedProblemId,
          nodes: linked?.nodes || [],
          edges: linked?.edges || [],
        }),
      });
      setSession(res.session);
      setStages(res.stages);
      setElapsed(0);
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async () => {
    if (!session || !input.trim() || busy) return;
    setBusy(true);
    const content = input.trim();
    setInput('');
    try {
      const res = await api(`/interviews/${session.id}/message`, {
        method: 'POST',
        body: JSON.stringify({ content, durationSecs: elapsed }),
      });
      setSession(res.session);
      if (res.session.status === 'COMPLETED') await refreshUser();
    } finally {
      setBusy(false);
    }
  };

  const finishInterview = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const res = await api(`/interviews/${session.id}/finish`, { method: 'POST' });
      setSession(res.session);
      await refreshUser();
    } finally {
      setBusy(false);
    }
  };

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (!session) {
    return (
      <div className="p-5 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="rounded-2xl border border-[#1E2942] bg-gradient-to-br from-[#0F1B35] to-[#12102B] p-7 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-semibold">
            <Mic className="w-3.5 h-3.5" /> 10-Stage System Design Interview Simulator
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Practice Defending Real Engineering Decisions</h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
            Walk through Requirements → Scale Estimation → APIs → Data Modelling → Architecture → Trade-off Challenges → Failure Scenarios → Bottlenecks → Final Evaluation Report. Supports configurable OpenAI/Gemini providers with an intelligent built-in rule-based fallback.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Choose Problem</label>
              <select
                value={selectedProblemId}
                onChange={(e) => setSelectedProblemId(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-[#1E2942] px-3 py-2.5 text-sm text-white"
              >
                {problems.map((p) => (
                  <option key={p.id} value={p.slug}>[{p.category}] {p.title} ({p.difficulty})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Attach Saved Blueprint (Optional)</label>
              <select
                value={selectedDesignId}
                onChange={(e) => setSelectedDesignId(e.target.value)}
                className="w-full rounded-xl bg-[#070B14] border border-[#1E2942] px-3 py-2.5 text-sm text-white"
              >
                <option value="">No blueprint attached</option>
                {designs.map((d) => (
                  <option key={d.id} value={d.id}>{d.title} ({d.nodes.length} nodes)</option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={startInterview}
            disabled={busy}
            className="mt-2 px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-sm font-bold text-white flex items-center gap-2 shadow-lg shadow-violet-600/20 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Start Mock Interview
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 max-w-[1380px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 lg:h-[calc(100vh-56px)]">
      {/* Stage Stepper */}
      <div className="lg:col-span-3 rounded-2xl border border-[#1E2942] bg-[#0D1322] p-4 flex flex-col justify-between overflow-y-auto">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">Interview Stages</span>
            <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 font-mono text-xs flex items-center gap-1">
              <Clock className="w-3 h-3" /> {formatTime(elapsed)}
            </span>
          </div>
          <div className="space-y-1">
            {stages.map((st, idx) => (
              <div
                key={st}
                className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 ${
                  idx === session.stageIndex && session.status === 'ACTIVE'
                    ? 'bg-blue-600/20 border border-blue-500/40 text-blue-200 font-semibold'
                    : idx < session.stageIndex || session.status === 'COMPLETED'
                    ? 'text-emerald-300'
                    : 'text-slate-500'
                }`}
              >
                {idx < session.stageIndex || session.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <span className="w-4 h-4 rounded-full border border-current flex items-center justify-center text-[9px] shrink-0">{idx + 1}</span>
                )}
                <span className="truncate">{st}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-[#1E2942] space-y-2 mt-4">
          <div className="text-[10px] text-slate-500">Provider: <span className="font-mono text-slate-300">{session.provider}</span></div>
          {session.status === 'ACTIVE' ? (
            <button
              onClick={finishInterview}
              className="w-full py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold cursor-pointer"
            >
              Finish & Generate Report
            </button>
          ) : (
            <button
              onClick={() => setSession(null)}
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              Start Another Interview
            </button>
          )}
        </div>
      </div>

      {/* Chat / Final Report */}
      <div className="lg:col-span-9 rounded-2xl border border-[#1E2942] bg-[#0D1322] flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-[#1E2942] bg-[#0B1120] flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-white">{session.problemTitle}</div>
            <div className="text-[11px] text-slate-400">Stage: {session.stageName}</div>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${session.status === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-blue-500/15 text-blue-300'}`}>
            {session.status}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {session.messages.map((m: any) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'candidate' ? 'justify-end' : ''}`}>
              {m.role !== 'candidate' && (
                <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-500/30 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-violet-300" />
                </div>
              )}
              <div className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed space-y-1.5 ${
                m.role === 'candidate'
                  ? 'bg-blue-600 text-white rounded-tr-sm'
                  : 'bg-[#070B14] border border-[#1E2942] text-slate-200 rounded-tl-sm'
              }`}>
                <div className="whitespace-pre-line">{m.content.replace(/\*\*/g, '')}</div>
                {m.feedbackHint && (
                  <div className="text-[10.5px] text-amber-300/90 pt-1 border-t border-[#1E2942]/80">Coach tip: {m.feedbackHint}</div>
                )}
              </div>
              {m.role === 'candidate' && (
                <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-blue-300" />
                </div>
              )}
            </div>
          ))}

          {session.finalReport && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-6 h-6 text-emerald-400" />
                  <div>
                    <div className="text-base font-extrabold text-white">Final Interview Report: {session.finalReport.overallScore}/100</div>
                    <div className="text-emerald-300 font-semibold">{session.finalReport.interviewReadiness}</div>
                  </div>
                </div>
              </div>
              <p className="text-slate-300">{session.finalReport.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {session.finalReport.stageBreakdown.map((sb: any) => (
                  <div key={sb.stage} className="p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942]">
                    <div className="flex justify-between font-semibold text-white">
                      <span className="truncate">{sb.stage}</span>
                      <span className="font-mono text-blue-300 ml-1">{sb.score}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">{sb.comment}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {session.status === 'ACTIVE' && (
          <div className="p-3 border-t border-[#1E2942] bg-[#0B1120] flex gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Respond with your engineering reasoning, numbers, and trade-offs... (Enter to send)"
              className="flex-1 rounded-xl bg-[#070B14] border border-[#1E2942] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none resize-none"
            />
            <button
              onClick={sendMessage}
              disabled={busy || !input.trim()}
              className="px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
