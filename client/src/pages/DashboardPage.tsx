import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Blocks, Network, Shapes, Mic, Gauge, Map as MapIcon, Trophy, Flame,
  Zap, CheckCircle2, ArrowRight, AlertCircle, FolderKanban, Sparkles, Clock, Video,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, RadarChart, PolarGrid, PolarAngleAxis, Radar } from 'recharts';
import { motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ActivityHeatmap } from '../components/ActivityHeatmap';

export function DashboardPage() {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api('/dashboard').then(setData).catch(() => {});
  }, [user]);

  const stats = data?.stats || {
    completedProblems: 0, totalProblems: 35, lldTotal: 15, hldTotal: 20,
    completedLessons: 0, totalLessons: 12, avgScore: 0, totalXp: 0, level: 1,
    currentStreak: 0, savedDesignsCount: 0, interviewsCompleted: 0,
    achievementsUnlocked: 0, achievementsTotal: 8,
  };

  return (
    <div className="p-5 lg:p-7 max-w-[1440px] mx-auto space-y-6">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-[#1E2942] bg-gradient-to-br from-[#0F1B35] via-[#0D1322] to-[#171231] p-6 lg:p-7"
      >
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-600/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 right-48 w-64 h-64 rounded-full bg-violet-600/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-300 text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Interactive System Design Practice Lab
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-white">
              {user ? `Welcome back, ${user.displayName.split(' ')[0]}` : 'Master LLD, HLD & System Design Interviews'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Design real architectures on an infinite canvas, model UML diagrams, code SOLID solutions in 4 languages, stress-test traffic spikes, and defend trade-offs in mock interviews.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => navigate('/hld')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg shadow-blue-600/25 cursor-pointer"
              >
                <Network className="w-4 h-4" /> Open HLD Canvas
              </button>
              <button
                onClick={() => navigate('/lld')}
                className="px-4 py-2 rounded-xl bg-[#131C31] hover:bg-[#1C2845] border border-[#263659] text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Blocks className="w-4 h-4 text-violet-400" /> Open LLD Lab
              </button>
              <button
                onClick={() => navigate('/interview-room')}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs font-semibold text-white flex items-center gap-1.5 shadow-lg shadow-violet-600/20 cursor-pointer"
              >
                <Video className="w-4 h-4" /> AI Interview Room
              </button>
              <button
                onClick={() => navigate('/interview')}
                className="px-4 py-2 rounded-xl bg-[#131C31] hover:bg-[#1C2845] border border-[#263659] text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-4 h-4 text-emerald-400" /> Text Interview Sim
              </button>
              {!user && (
                <button
                  onClick={openAuthModal}
                  className="px-4 py-2 rounded-xl border border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20 text-xs font-semibold text-violet-200 cursor-pointer"
                >
                  Get Started — Free Account
                </button>
              )}
            </div>
          </div>

          {/* KPI Strip inside hero */}
          <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-[300px]">
            <div className="rounded-xl bg-[#070B14]/80 border border-[#1E2942] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Completed</div>
              <div className="text-xl font-extrabold text-white font-mono mt-0.5">{stats.completedProblems}<span className="text-xs text-slate-500">/{stats.totalProblems}</span></div>
              <div className="h-1.5 rounded-full bg-[#1E2942] mt-2 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-violet-500" style={{ width: `${Math.round((stats.completedProblems / Math.max(1, stats.totalProblems)) * 100)}%` }} />
              </div>
            </div>
            <div className="rounded-xl bg-[#070B14]/80 border border-[#1E2942] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Avg Score</div>
              <div className="text-xl font-extrabold text-emerald-400 font-mono mt-0.5">{stats.avgScore}<span className="text-xs text-slate-500">/100</span></div>
              <div className="text-[10px] text-slate-400 mt-1.5">Lvl {stats.level} • {stats.totalXp} XP</div>
            </div>
            <div className="rounded-xl bg-[#070B14]/80 border border-[#1E2942] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><Flame className="w-3 h-3 text-amber-400" /> Streak</div>
              <div className="text-xl font-extrabold text-amber-300 font-mono mt-0.5">{stats.currentStreak}d</div>
              <div className="text-[10px] text-slate-400 mt-1">{stats.achievementsUnlocked}/{stats.achievementsTotal} badges</div>
            </div>
            <div className="rounded-xl bg-[#070B14]/80 border border-[#1E2942] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Saved Designs</div>
              <div className="text-xl font-extrabold text-sky-300 font-mono mt-0.5">{stats.savedDesignsCount}</div>
              <div className="text-[10px] text-slate-400 mt-1">{stats.completedLessons}/{stats.totalLessons} lessons</div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick Launch Modules */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { to: '/lld', title: 'LLD Practice', sub: `${stats.lldTotal} problems`, icon: Blocks, color: 'text-violet-400 bg-violet-500/10 border-violet-500/20' },
          { to: '/hld', title: 'HLD Practice', sub: `${stats.hldTotal} systems`, icon: Network, color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
          { to: '/playground', title: 'Playground', sub: 'Infinite canvas', icon: Shapes, color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' },
          { to: '/simulator', title: 'Simulator', sub: 'Stress & chaos', icon: Gauge, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
          { to: '/roadmaps', title: 'Roadmaps', sub: 'LLD + HLD paths', icon: MapIcon, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
          { to: '/patterns', title: 'Patterns', sub: '14 GoF guides', icon: Zap, color: 'text-pink-400 bg-pink-500/10 border-pink-500/20' },
        ].map((c) => (
          <button
            key={c.to}
            onClick={() => navigate(c.to)}
            className="text-left rounded-xl border border-[#1E2942] bg-[#0D1322] hover:border-blue-500/40 hover:bg-[#111A2E] p-3.5 transition group cursor-pointer"
          >
            <div className={`w-9 h-9 rounded-lg border flex items-center justify-center mb-2.5 ${c.color}`}>
              <c.icon className="w-4 h-4" />
            </div>
            <div className="text-xs font-bold text-white flex items-center justify-between">
              {c.title}
              <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition" />
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">{c.sub}</div>
          </button>
        ))}
      </div>

      {/* Main Analytics & Daily Challenges */}
      {data?.streak && <ActivityHeatmap streak={data.streak} compact />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Weekly XP Activity */}
        <div className="lg:col-span-2 rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Practice Activity (XP Earned)</h2>
              <p className="text-xs text-slate-400">Your last 7 days across diagrams, evaluations, and lessons</p>
            </div>
            <button onClick={() => navigate('/analytics')} className="text-xs text-blue-400 hover:text-blue-300 font-medium cursor-pointer">
              Full Analytics →
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weeklyActivity || []}>
                <CartesianGrid stroke="#1E2942" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#64748B" fontSize={11} />
                <YAxis stroke="#64748B" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0B1120', borderColor: '#1E2942', fontSize: 12 }} />
                <Bar dataKey="xp" name="XP" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Skill Radar */}
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5">
          <h2 className="text-sm font-bold text-white mb-1">Engineering Readiness</h2>
          <p className="text-xs text-slate-400 mb-3">Estimated mastery by competency</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={data?.skillBreakdown || []}>
                <PolarGrid stroke="#1E2942" />
                <PolarAngleAxis dataKey="skill" stroke="#94A3B8" fontSize={10} />
                <Radar name="Score" dataKey="score" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom 3-column row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Daily Challenges */}
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5"><Flame className="w-4 h-4 text-amber-400" /> Daily Challenges</h2>
            <button onClick={() => navigate('/problems')} className="text-[11px] text-blue-400 cursor-pointer">Browse all</button>
          </div>
          {(data?.dailyChallenges || []).map((dc: any) => (
            <button
              key={dc.id}
              onClick={() => navigate(`/${dc.category.toLowerCase()}/${dc.slug}`)}
              className="w-full text-left p-3 rounded-xl bg-[#070B14] border border-[#1E2942] hover:border-blue-500/40 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-1">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${dc.category === 'LLD' ? 'bg-violet-500/15 text-violet-300' : 'bg-blue-500/15 text-blue-300'}`}>
                  {dc.category}
                </span>
                <span className="text-[10px] font-mono text-amber-300">+{dc.xpReward} XP</span>
              </div>
              <div className="text-xs font-bold text-white">{dc.title}</div>
              <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{dc.statement}</div>
              <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-500">
                <Clock className="w-3 h-3" /> {dc.estimatedMins}m • {dc.difficulty}
              </div>
            </button>
          ))}

          {/* Weak concepts */}
          {(data?.weakConcepts || []).length > 0 && (
            <div className="pt-2 border-t border-[#1E2942]">
              <div className="text-[11px] font-semibold text-amber-300 mb-1.5 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Focus Areas (Weak Concepts)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {data.weakConcepts.map((wc: string) => (
                  <span key={wc} className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-200">{wc}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Designs */}
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5"><FolderKanban className="w-4 h-4 text-sky-400" /> Recent Designs</h2>
            <button onClick={() => navigate('/designs')} className="text-[11px] text-blue-400 cursor-pointer">View all</button>
          </div>
          {(data?.recentDesigns || []).length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No saved designs yet. Open Playground, LLD Lab, or HLD Lab to build one!</p>
          ) : (
            (data?.recentDesigns || []).map((d: any) => (
              <button
                key={d.id}
                onClick={() => navigate(`/playground?design=${d.id}`)}
                className="w-full text-left p-3 rounded-xl bg-[#070B14] border border-[#1E2942] hover:border-sky-500/40 transition cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white truncate">{d.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#131C31] text-slate-300 font-mono">{d.diagramType}</span>
                </div>
                <div className="text-[10.5px] text-slate-400 mt-1">
                  {d.nodeCount} nodes · {d.edgeCount} edges · {new Date(d.updatedAt).toLocaleDateString()}
                </div>
              </button>
            ))
          )}
          {/* Continue learning history */}
          <div className="pt-2 border-t border-[#1E2942] space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-300">Recent Activity</div>
            {(data?.recentHistory || []).slice(0, 3).map((h: any) => (
              <div key={h.id} className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5 truncate"><CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" /> {h.title}</span>
                {h.score !== undefined && <span className="font-mono text-emerald-300 shrink-0 ml-2">{h.score}/100</span>}
              </div>
            ))}
          </div>
        </div>

        {/* Leaderboard */}
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-1.5"><Trophy className="w-4 h-4 text-amber-400" /> Leaderboard</h2>
            <button onClick={() => navigate('/leaderboard')} className="text-[11px] text-blue-400 cursor-pointer">Full board</button>
          </div>
          <div className="space-y-2">
            {(data?.leaderboard || []).map((u: any) => (
              <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#070B14] border border-[#1E2942]">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                  u.rank === 1 ? 'bg-amber-500/20 text-amber-300' : u.rank === 2 ? 'bg-slate-400/20 text-slate-200' : u.rank === 3 ? 'bg-orange-500/20 text-orange-300' : 'bg-[#131C31] text-slate-400'
                }`}>
                  {u.rank}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white truncate">{u.displayName}</div>
                  <div className="text-[10px] text-slate-400 truncate">Lvl {u.level} · {u.completedCount} solved · {u.currentStreak}d streak</div>
                </div>
                <div className="text-xs font-bold font-mono text-blue-300">{u.totalXp.toLocaleString()} XP</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
