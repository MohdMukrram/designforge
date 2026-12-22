import React from 'react';
import { Award, CheckCircle2, AlertTriangle, Lightbulb, ShieldAlert } from 'lucide-react';
import { EvaluationResult } from '../types';

export function EvaluationPanel({ result }: { result: EvaluationResult }) {
  const tone =
    result.score >= 80
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : result.score >= 60
      ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
      : 'text-rose-400 border-rose-500/40 bg-rose-500/10';

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center gap-4 p-4 rounded-xl bg-[#070B14] border border-[#1E2942]">
        <div className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${tone}`}>
          <span className="text-xl font-extrabold font-mono">{result.score}</span>
          <span className="text-[9px] uppercase tracking-wider opacity-80">/ 100</span>
        </div>
        <div className="space-y-1">
          <div className="text-sm font-bold text-white flex items-center gap-2 leading-snug">
            <Award className="w-4 h-4 text-violet-400 shrink-0" />
            <span>Design Evaluation Report</span>
          </div>
          <div className="text-slate-300">
            Interview Readiness: <span className="font-bold text-blue-300">{result.interviewReadiness}/100</span>
          </div>
          <div className="text-[10.5px] text-slate-500">{result.disclaimer}</div>
        </div>
      </div>

      {/* Rubric breakdown */}
      <div className="space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Rubric Breakdown</div>
        {result.breakdown.map((b) => {
          const pct = Math.round((b.score / Math.max(1, b.maxScore)) * 100);
          return (
            <div key={b.criterion} className="p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942]">
              <div className="flex justify-between font-semibold text-white mb-1">
                <span>{b.criterion}</span>
                <span className="font-mono text-blue-300">{b.score}/{b.maxScore}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#1E2942] overflow-hidden mb-1">
                <div
                  className={`h-full rounded-full ${pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="text-[10.5px] text-slate-400">{b.feedback}</div>
            </div>
          );
        })}
      </div>

      {/* Strengths / Weaknesses */}
      <div className="grid grid-cols-1 gap-2.5">
        <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-1.5">
          <div className="font-semibold text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Strengths</div>
          {result.strengths.map((s, i) => <div key={i} className="text-slate-300 text-[11px]">• {s}</div>)}
        </div>
        {result.weaknesses.length > 0 && (
          <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-1.5">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> Weaknesses & Gaps</div>
            {result.weaknesses.map((w, i) => <div key={i} className="text-slate-300 text-[11px]">• {w}</div>)}
          </div>
        )}
        {result.architecturalRisks.length > 0 && (
          <div className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/20 space-y-1.5">
            <div className="font-semibold text-rose-300 flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5" /> Architectural Risks</div>
            {result.architecturalRisks.map((r, i) => <div key={i} className="text-slate-300 text-[11px]">• {r}</div>)}
          </div>
        )}
        <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 space-y-1.5">
          <div className="font-semibold text-blue-300 flex items-center gap-1.5"><Lightbulb className="w-3.5 h-3.5" /> Suggested Improvements</div>
          {result.suggestedImprovements.map((s, i) => <div key={i} className="text-slate-300 text-[11px]">• {s}</div>)}
        </div>
      </div>
    </div>
  );
}
