import React, { useEffect, useState } from 'react';
import { Trophy, Flame, Search, Crown, Medal, Zap, FolderKanban, CheckCircle2, MessageSquare, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface LeaderboardRow {
  rank: number;
  id: string;
  username: string;
  displayName: string;
  title: string;
  role: string;
  totalXp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  totalActiveDays?: number;
  activeToday?: boolean;
  completedProblems: number;
  completedLessons: number;
  completedPatterns: number;
  savedDesigns: number;
  interviewsCompleted: number;
  avgScore: number;
  lastActiveAt?: string;
}

interface MeSummary extends LeaderboardRow {
  totalUsers: number;
  xpToNextLevel: number;
  xpToOvertakeAbove: number;
}

function relativeTime(iso?: string) {
  if (!iso) return '—';
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function LeaderboardPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [me, setMe] = useState<MeSummary | null>(null);
  const [totalUsers, setTotalUsers] = useState(0);
  const [sortBy, setSortBy] = useState<'xp' | 'solved' | 'streak' | 'designs'>('xp');
  const [scope, setScope] = useState<'all' | 'learners'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const qs = new URLSearchParams({ sort: sortBy, scope, ...(search.trim() ? { q: search.trim() } : {}) });
    api<{ leaderboard: LeaderboardRow[]; totalUsers: number; me: MeSummary | null }>(`/leaderboard?${qs.toString()}`)
      .then((d) => {
        if (!active) return;
        setRows(d.leaderboard || []);
        setTotalUsers(d.totalUsers || 0);
        setMe(d.me || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [sortBy, scope, search, user]);

  const top3 = !search.trim() ? rows.slice(0, 3) : [];

  return (
    <div className="p-5 lg:p-7 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2 tracking-tight">
            <Trophy className="w-6 h-6 text-amber-400" /> Global Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live rankings of every real registered user — updated immediately from real activity &amp; LeetCode-style calendar streaks.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0D1322] border border-[#1E2942] text-xs text-slate-300">
          <Users className="w-4 h-4 text-blue-400" />
          <span className="font-semibold text-white">{totalUsers}</span> active {totalUsers === 1 ? 'member' : 'members'}
        </div>
      </div>

      {/* Personal Rank Banner */}
      {me && (
        <div className="rounded-2xl border border-blue-500/35 bg-gradient-to-r from-blue-600/15 via-[#0D1322] to-violet-600/15 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center font-mono text-lg font-extrabold text-white shadow-lg shadow-blue-600/20">
              #{me.rank}
            </div>
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                Your Standing: Rank #{me.rank} <span className="text-xs font-normal text-slate-400">of {me.totalUsers}</span>
              </div>
              <div className="text-xs text-slate-300 mt-0.5">
                {me.xpToOvertakeAbove > 0
                  ? `${me.xpToOvertakeAbove.toLocaleString()} XP needed to overtake #${me.rank - 1}`
                  : 'You are holding the #1 spot!'}
                <span className="mx-2 text-slate-600">•</span>
                {me.xpToNextLevel.toLocaleString()} XP to Level {me.level + 1}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-lg bg-[#070B14] border border-[#1E2942] text-blue-300 font-bold">{me.totalXp.toLocaleString()} XP</span>
            <span className="px-2.5 py-1 rounded-lg bg-[#070B14] border border-[#1E2942] text-emerald-300">{me.completedProblems} solved</span>
            <span className="px-2.5 py-1 rounded-lg bg-[#070B14] border border-[#1E2942] text-sky-300">{me.savedDesigns} designs</span>
            <span className="px-2.5 py-1 rounded-lg bg-[#070B14] border border-[#1E2942] text-amber-300">{me.currentStreak}d streak</span>
          </div>
        </div>
      )}

      {/* Top 3 Podium */}
      {top3.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {top3.map((p) => {
            const isGold = p.rank === 1;
            const isSilver = p.rank === 2;
            const accent = isGold
              ? 'from-amber-500/20 via-[#0D1322] to-[#0D1322] border-amber-500/40'
              : isSilver
              ? 'from-slate-400/15 via-[#0D1322] to-[#0D1322] border-slate-400/35'
              : 'from-orange-500/15 via-[#0D1322] to-[#0D1322] border-orange-500/35';
            const badgeCls = isGold ? 'bg-amber-500/20 text-amber-300' : isSilver ? 'bg-slate-400/20 text-slate-200' : 'bg-orange-500/20 text-orange-300';
            return (
              <div key={p.id} className={`rounded-2xl border bg-gradient-to-br p-5 flex flex-col gap-3 ${accent}`}>
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${badgeCls}`}>
                    {isGold ? <Crown className="w-3.5 h-3.5" /> : <Medal className="w-3.5 h-3.5" />}
                    Rank #{p.rank}
                  </span>
                  <span className="text-xs font-mono font-bold text-blue-300">{p.totalXp.toLocaleString()} XP</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-lg font-extrabold text-white shrink-0">
                    {p.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                      {p.displayName}
                      {user?.id === p.id && <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/25 text-blue-200">YOU</span>}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">@{p.username} · Lvl {p.level}</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E2942]/80 text-center text-[10.5px]">
                  <div>
                    <div className="font-mono font-bold text-emerald-300">{p.completedProblems}</div>
                    <div className="text-slate-500">Solved</div>
                  </div>
                  <div>
                    <div className="font-mono font-bold text-sky-300">{p.savedDesigns}</div>
                    <div className="text-slate-500">Designs</div>
                  </div>
                  <div>
                    <div className="font-mono font-bold text-amber-300">{p.currentStreak}d</div>
                    <div className="text-slate-500">Streak</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'xp', label: 'Overall XP', icon: Zap },
            { id: 'solved', label: 'Solved', icon: CheckCircle2 },
            { id: 'designs', label: 'Designs', icon: FolderKanban },
            { id: 'streak', label: 'Streak', icon: Flame },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSortBy(t.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition ${
                sortBy === t.id
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-[#0D1322] border-[#1E2942] text-slate-400 hover:text-white'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-[#0D1322] border border-[#1E2942] p-0.5 text-[11px]">
            <button onClick={() => setScope('all')} className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${scope === 'all' ? 'bg-violet-600 text-white' : 'text-slate-400'}`}>All</button>
            <button onClick={() => setScope('learners')} className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${scope === 'learners' ? 'bg-violet-600 text-white' : 'text-slate-400'}`}>Learners</button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search engineer..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-[#0D1322] border border-[#1E2942] text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none w-44"
            />
          </div>
        </div>
      </div>

      {/* Rankings Table */}
      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1120] text-slate-400 uppercase text-[10px] border-b border-[#1E2942]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Engineer</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Solved</th>
                <th className="px-4 py-3">Patterns</th>
                <th className="px-4 py-3">Designs</th>
                <th className="px-4 py-3">Interviews</th>
                <th className="px-4 py-3">Avg Score</th>
                <th className="px-4 py-3">Streak</th>
                <th className="px-4 py-3">Active Days</th>
                <th className="px-4 py-3">Last Seen</th>
                <th className="px-4 py-3 text-right">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2942]">
              {loading ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-slate-400">Loading live rankings...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-slate-400">No engineers match your filter yet.</td>
                </tr>
              ) : (
                rows.map((r) => {
                  const isMe = user?.id === r.id;
                  return (
                    <tr key={r.id} className={`transition ${isMe ? 'bg-blue-600/12 hover:bg-blue-600/18' : 'hover:bg-[#131C31]/50'}`}>
                      <td className="px-4 py-3 font-mono font-bold">
                        <span className={r.rank === 1 ? 'text-amber-300' : r.rank === 2 ? 'text-slate-200' : r.rank === 3 ? 'text-orange-300' : 'text-slate-500'}>
                          #{r.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500/80 to-violet-600/80 flex items-center justify-center text-[11px] font-bold text-white shrink-0">
                            {r.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center gap-1.5">
                              {r.displayName}
                              {isMe && <span className="px-1.5 py-0.5 rounded bg-blue-500/25 text-blue-200 text-[9px] font-bold">YOU</span>}
                              {r.role === 'ADMIN' && <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 text-[9px] font-bold">ADMIN</span>}
                            </div>
                            <div className="text-[10.5px] text-slate-400">@{r.username} · {r.title}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-violet-300">Lvl {r.level}</td>
                      <td className="px-4 py-3 font-mono text-emerald-300">{r.completedProblems}</td>
                      <td className="px-4 py-3 font-mono text-pink-300">{r.completedPatterns}/14</td>
                      <td className="px-4 py-3 font-mono text-sky-300">{r.savedDesigns}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">
                        <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3 text-slate-500" /> {r.interviewsCompleted}</span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-200">{r.avgScore > 0 ? `${r.avgScore}/100` : '—'}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-amber-300 font-semibold" title={`Max streak: ${r.longestStreak}d`}>
                          <Flame className="w-3.5 h-3.5" /> {r.currentStreak}d
                          {r.activeToday && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Active today (UTC)" />}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-emerald-300">{r.totalActiveDays ?? 0}</td>
                      <td className="px-4 py-3 text-[10.5px] text-slate-500 whitespace-nowrap">{relativeTime(r.lastActiveAt)}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-blue-300">{r.totalXp.toLocaleString()}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
