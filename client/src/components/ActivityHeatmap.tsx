import React from 'react';
import { Flame, CalendarCheck2, Trophy } from 'lucide-react';

export interface StreakDayEntry {
  date: string;
  count: number;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  activeToday: boolean;
  lastActivityDate: string | null;
  activeDays: StreakDayEntry[];
  timezone?: string;
}

function cellColor(count: number): string {
  if (count <= 0) return 'bg-[#121B2E] border-[#1E2942]';
  if (count === 1) return 'bg-emerald-900/90 border-emerald-700/70';
  if (count <= 3) return 'bg-emerald-600 border-emerald-500';
  return 'bg-emerald-400 border-emerald-300';
}

export function ActivityHeatmap({ streak, compact = false }: { streak: StreakSummary; compact?: boolean }) {
  const days = streak.activeDays || [];
  // Group into columns of 7 days (weeks)
  const weeks: StreakDayEntry[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  return (
    <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-emerald-400" />
            Real Active Days (Last {days.length || 84} Days)
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            LeetCode-style UTC calendar streak — counted strictly from saved designs, evaluations, pattern checks, lessons &amp; interviews (never logins alone).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className={`px-2.5 py-1 rounded-lg border flex items-center gap-1 font-semibold ${
            streak.activeToday
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-[#070B14] border-[#1E2942] text-slate-400'
          }`}>
            {streak.activeToday ? 'Active today ✓' : 'No activity today yet'}
          </span>
        </div>
      </div>

      {/* Real Streak Stats */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-[#070B14] border border-[#1E2942] p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Flame className="w-3 h-3 text-amber-400" /> Current Streak
          </div>
          <div className="text-lg font-extrabold font-mono text-amber-300 mt-0.5">
            {streak.currentStreak} {streak.currentStreak === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="rounded-xl bg-[#070B14] border border-[#1E2942] p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Trophy className="w-3 h-3 text-violet-400" /> Max Streak
          </div>
          <div className="text-lg font-extrabold font-mono text-violet-300 mt-0.5">
            {streak.longestStreak} {streak.longestStreak === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="rounded-xl bg-[#070B14] border border-[#1E2942] p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Total Active Days</div>
          <div className="text-lg font-extrabold font-mono text-emerald-300 mt-0.5">
            {streak.totalActiveDays}
          </div>
        </div>
      </div>

      {/* 12-week heatmap */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1">
              {week.map((day) => (
                <div
                  key={day.date}
                  title={`${day.date} (UTC): ${day.count} ${day.count === 1 ? 'activity' : 'activities'}`}
                  className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} rounded-[3px] border transition-transform hover:scale-125 ${cellColor(day.count)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[10.5px] text-slate-500">
        <span>
          {streak.lastActivityDate ? `Last qualifying activity: ${streak.lastActivityDate} (UTC)` : 'Complete a design, problem, pattern check, or lesson to start your streak.'}
        </span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="w-2.5 h-2.5 rounded-[2px] bg-[#121B2E] border border-[#1E2942]" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-900/90 border border-emerald-700/70" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-600 border border-emerald-500" />
          <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-400 border border-emerald-300" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
