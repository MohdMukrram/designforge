import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bookmark, CheckCircle2, Clock, Flame, Blocks, Network, ArrowRight } from 'lucide-react';
import { api } from '../lib/api';
import { ProblemSummary } from '../types';
import { useAuth } from '../context/AuthContext';

export function ProblemsPage() {
  const navigate = useNavigate();
  const { bookmarks, toggleBookmark, user } = useAuth();
  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [category, setCategory] = useState<'ALL' | 'LLD' | 'HLD'>('ALL');
  const [difficulty, setDifficulty] = useState<'ALL' | 'EASY' | 'MEDIUM' | 'HARD'>('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const qs = new URLSearchParams();
    if (category !== 'ALL') qs.set('category', category);
    if (difficulty !== 'ALL') qs.set('difficulty', difficulty);
    if (search.trim()) qs.set('search', search.trim());
    api<{ problems: ProblemSummary[] }>(`/problems?${qs.toString()}`)
      .then((d) => setProblems(d.problems))
      .catch(() => {});
  }, [category, difficulty, search, user]);

  return (
    <div className="p-5 lg:p-7 max-w-[1400px] mx-auto space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">System Design Problem Library</h1>
          <p className="text-sm text-slate-400 mt-1">15 Low Level Design (LLD) and 20 High Level Design (HLD) interview-grade challenges.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problems or tags..."
              className="pl-9 pr-3 py-2 rounded-xl bg-[#0D1322] border border-[#1E2942] text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none w-56"
            />
          </div>
          <div className="flex rounded-xl bg-[#0D1322] border border-[#1E2942] p-0.5">
            {(['ALL', 'LLD', 'HLD'] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${category === c ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {c}
              </button>
            ))}
          </div>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as any)}
            className="rounded-xl bg-[#0D1322] border border-[#1E2942] px-3 py-2 text-xs text-slate-200 focus:outline-none cursor-pointer"
          >
            <option value="ALL">All Difficulties</option>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {problems.map((p) => {
          const isSaved = bookmarks.includes(p.id) || p.bookmarked;
          return (
            <div
              key={p.id}
              className="group rounded-2xl border border-[#1E2942] bg-[#0D1322] hover:border-blue-500/45 p-4 flex flex-col justify-between transition"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
                      p.category === 'LLD' ? 'bg-violet-500/15 text-violet-300 border border-violet-500/25' : 'bg-blue-500/15 text-blue-300 border border-blue-500/25'
                    }`}>
                      {p.category === 'LLD' ? <Blocks className="w-3 h-3" /> : <Network className="w-3 h-3" />}
                      {p.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                      p.difficulty === 'EASY' ? 'bg-emerald-500/15 text-emerald-300' : p.difficulty === 'MEDIUM' ? 'bg-amber-500/15 text-amber-300' : 'bg-rose-500/15 text-rose-300'
                    }`}>
                      {p.difficulty}
                    </span>
                    {p.isDailyChallenge && (
                      <span className="px-1.5 py-0.5 rounded-md bg-orange-500/15 text-orange-300 text-[10px] font-semibold flex items-center gap-0.5">
                        <Flame className="w-3 h-3" /> Daily
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => toggleBookmark(p.id)}
                    className={`p-1 rounded-md cursor-pointer ${isSaved ? 'text-amber-400' : 'text-slate-500 hover:text-slate-300'}`}
                    title="Bookmark problem"
                  >
                    <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-400' : ''}`} />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white group-hover:text-blue-300 transition">{p.title}</h3>
                  {p.completed && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">{p.statement}</p>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {p.tags.slice(0, 4).map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-md bg-[#070B14] border border-[#1E2942] text-[10px] text-slate-300">{t}</span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#1E2942]">
                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {p.estimatedMins}m</span>
                  <span className="font-mono text-blue-300">+{p.xpReward} XP</span>
                </div>
                <button
                  onClick={() => navigate(`/${p.category.toLowerCase()}/${p.slug}`)}
                  className="px-3 py-1.5 rounded-lg bg-[#131C31] hover:bg-blue-600 text-xs font-semibold text-slate-100 flex items-center gap-1 transition cursor-pointer"
                >
                  Practice <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
