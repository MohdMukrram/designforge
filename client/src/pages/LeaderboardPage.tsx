import React, { useEffect, useState } from 'react';
import { Trophy, Flame } from 'lucide-react';
import { api } from '../lib/api';

export function LeaderboardPage() {
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => {
    api<{ leaderboard: any[] }>('/leaderboard').then((d) => setRows(d.leaderboard)).catch(() => {});
  }, []);

  return (
    <div className="p-5 lg:p-7 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Trophy className="w-6 h-6 text-amber-400" /> Global Leaderboard
        </h1>
        <p className="text-sm text-slate-400 mt-1">Top architects ranked by earned XP, streak consistency, and evaluated solutions.</p>
      </div>

      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1120] text-slate-400 uppercase text-[10px] border-b border-[#1E2942]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Engineer</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Solved</th>
                <th className="px-4 py-3">Lessons</th>
                <th className="px-4 py-3">Streak</th>
                <th className="px-4 py-3 text-right">Total XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2942]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#131C31]/50 transition">
                  <td className="px-4 py-3 font-mono font-bold">
                    <span className={r.rank === 1 ? 'text-amber-300' : r.rank === 2 ? 'text-slate-200' : r.rank === 3 ? 'text-orange-300' : 'text-slate-500'}>
                      #{r.rank}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{r.displayName}</div>
                    <div className="text-[10.5px] text-slate-400">@{r.username} · {r.title}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-violet-300">Lvl {r.level}</td>
                  <td className="px-4 py-3 font-mono text-emerald-300">{r.completedProblems}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{r.completedLessons}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold"><Flame className="w-3.5 h-3.5" /> {r.currentStreak}d</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-blue-300">{r.totalXp.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
