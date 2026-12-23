import React, { useEffect, useState } from 'react';
import { BarChart3, Award, Lock, CheckCircle2, Flame } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { DynamicIcon } from '../components/IconMap';

export function AnalyticsPage() {
  const { user, openAuthModal } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!user) return;
    api('/analytics').then(setData).catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="p-10 max-w-lg mx-auto text-center space-y-4">
        <Lock className="w-10 h-10 text-violet-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Sign in to view Performance Analytics</h1>
        <p className="text-sm text-slate-400">Track score trends, unlocked achievements, XP transactions, and weak concepts.</p>
        <button onClick={openAuthModal} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white cursor-pointer">Sign In / Create Account</button>
      </div>
    );
  }

  return (
    <div className="p-5 lg:p-7 max-w-[1360px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-400" /> Performance Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">Level {user.level} · {user.totalXp} XP · {user.currentStreak}-day streak (Best: {user.longestStreak}d)</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs font-semibold">
          <Flame className="w-4 h-4" /> Keep your streak alive daily!
        </div>
      </div>

      {/* Score Trend */}
      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5">
        <h2 className="text-sm font-bold text-white mb-3">Evaluation Score Trend</h2>
        <div className="h-60">
          {(data?.scoreTrend || []).length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-500">Evaluate an LLD or HLD problem to chart your score progression.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.scoreTrend}>
                <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" />
                <XAxis dataKey="attempt" stroke="#64748B" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 12 }} />
                <Line type="monotone" dataKey="score" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 4, fill: '#8B5CF6' }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Achievements Grid */}
      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Award className="w-4 h-4 text-amber-400" /> Achievements & Badges</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(data?.achievements || []).map((a: any) => (
            <div key={a.id} className={`p-3.5 rounded-xl border ${a.unlocked ? 'bg-violet-500/10 border-violet-500/40' : 'bg-[#070B14] border-[#1E2942] opacity-60'}`}>
              <div className="flex items-center justify-between mb-2">
                <DynamicIcon name={a.icon} className={`w-5 h-5 ${a.unlocked ? 'text-amber-300' : 'text-slate-500'}`} />
                <span className="text-[10px] font-mono text-blue-300">+{a.xpBonus} XP</span>
              </div>
              <div className="text-xs font-bold text-white">{a.title}</div>
              <div className="text-[10.5px] text-slate-400 mt-0.5">{a.description}</div>
              {a.unlocked && <div className="mt-2 text-[10px] text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Unlocked</div>}
            </div>
          ))}
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
        <h2 className="text-sm font-bold text-white">Practice History</h2>
        <div className="space-y-1.5">
          {(data?.history || []).length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded yet.</p>
          ) : (
            data.history.map((h: any) => (
              <div key={h.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942] text-xs">
                <div>
                  <div className="font-semibold text-white">{h.title}</div>
                  <div className="text-[10px] text-slate-500">{h.activityType} · {new Date(h.createdAt).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  {h.score !== undefined && <span className="text-emerald-300">{h.score}/100</span>}
                  <span className="text-blue-300">+{h.xpEarned} XP</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
