import React, { useEffect, useState } from 'react';
import {
  User, Lock, CheckCircle2, AlertCircle, LogOut, ShieldCheck, Flame, Zap,
  Activity, FolderKanban, Bookmark, Award, Code2, Video, Trophy, ExternalLink,
  Globe, Clock, AlertTriangle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { DynamicIcon } from '../components/IconMap';
import { ActivityHeatmap, StreakSummary } from '../components/ActivityHeatmap';

interface ActivityData {
  summary: {
    designsCount: number;
    submissionsCount: number;
    interviewsCompleted: number;
    totalInterviews: number;
    problemsCompleted: number;
    totalProblems: number;
    lessonsCompleted: number;
    patternsCompleted: number;
    totalPatterns: number;
    bookmarksCount: number;
    avgScore: number;
    achievementsUnlocked: number;
    achievementsTotal: number;
    currentStreak?: number;
    longestStreak?: number;
    totalActiveDays?: number;
    activeToday?: boolean;
    rank: number | null;
    totalUsers: number;
  };
  streak?: StreakSummary;
  recentHistory: any[];
  recentDesigns: any[];
  recentSubmissions: any[];
  recentInterviews: any[];
  xpTransactions: any[];
  achievements: any[];
  bookmarks: any[];
  completedPatterns: string[];
  weakConcepts: string[];
}

export function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'activity' | 'designs' | 'submissions' | 'achievements' | 'settings'>('activity');
  const [activityFilter, setActivityFilter] = useState<string>('ALL');
  const [activity, setActivity] = useState<ActivityData | null>(null);
  const [loadingAct, setLoadingAct] = useState(false);

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [title, setTitle] = useState(user?.title || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [editorLang, setEditorLang] = useState(user?.preferences?.editorLang || 'typescript');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || '');
    setTitle(user.title || '');
    setBio(user.bio || '');
    setEditorLang(user.preferences?.editorLang || 'typescript');

    setLoadingAct(true);
    api<ActivityData>('/profile/activity')
      .then(setActivity)
      .catch(() => {})
      .finally(() => setLoadingAct(false));
  }, [user]);

  if (!user) {
    return (
      <div className="p-10 max-w-lg mx-auto text-center space-y-4">
        <User className="w-10 h-10 text-blue-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Sign in to view your profile &amp; activity</h1>
        <p className="text-sm text-slate-400">Track all your saved designs, submissions, interviews, XP history, and account security in one place.</p>
        <button onClick={() => navigate('/login')} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white cursor-pointer">
          Go to Login
        </button>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      await api('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, title, bio, editorLang }),
      });
      await refreshUser();
      setProfileMsg('Profile saved successfully.');
    } catch (err: any) {
      setProfileErr(err.message || 'Could not update profile.');
    }
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (newPassword.length < 6) {
      setPwErr('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('New passwords do not match.');
      return;
    }
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg('Password updated cleanly.');
    } catch (err: any) {
      setPwErr(err.message || 'Failed to update password.');
    }
  };

  const summary = activity?.summary;
  const levelProgressPct = Math.min(100, Math.round(((user.totalXp % 500) / 500) * 100));
  const filteredHistory = (activity?.recentHistory || []).filter(
    (h) => activityFilter === 'ALL' || h.activityType === activityFilter
  );

  return (
    <div className="p-5 lg:p-7 max-w-6xl mx-auto space-y-6">
      {/* Profile Header */}
      <div className="rounded-2xl border border-[#1E2942] bg-gradient-to-br from-[#0F1B35] via-[#0D1322] to-[#15112B] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-2xl font-extrabold text-white shadow-lg shadow-blue-600/20">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-white">{user.displayName}</h1>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${user.role === 'ADMIN' ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30' : 'bg-blue-500/15 text-blue-300'}`}>
                  {user.role}
                </span>
                {summary && summary.rank !== null && (
                  <button
                    onClick={() => navigate('/leaderboard')}
                    className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Trophy className="w-3 h-3" /> Rank #{summary.rank} / {summary.totalUsers}
                  </button>
                )}
              </div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">@{user.username} · {user.email}</div>
              {user.bio && <p className="text-xs text-slate-300 mt-1 max-w-xl">{user.bio}</p>}
              <div className="flex flex-wrap items-center gap-3 text-xs mt-2">
                <span className="text-amber-300 flex items-center gap-1 font-semibold"><Flame className="w-3.5 h-3.5" /> {user.currentStreak}d streak (Best: {user.longestStreak}d)</span>
                <span className="text-blue-300 flex items-center gap-1 font-semibold"><Zap className="w-3.5 h-3.5" /> {user.totalXp.toLocaleString()} XP · Level {user.level}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user.role === 'ADMIN' && (
              <button onClick={() => navigate('/admin')} className="px-3.5 py-2 rounded-xl bg-violet-600/20 border border-violet-500/40 text-xs font-semibold text-violet-200 flex items-center gap-1.5 cursor-pointer">
                <ShieldCheck className="w-4 h-4" /> Admin Panel
              </button>
            )}
            <button
              onClick={async () => { await logout(); navigate('/login'); }}
              className="px-3.5 py-2 rounded-xl bg-[#131C31] hover:bg-rose-500/20 border border-[#1E2942] text-xs font-semibold text-slate-200 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>

        {/* XP Progress Bar */}
        <div className="pt-2 border-t border-[#1E2942]/80">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Level {user.level} Progress</span>
            <span className="font-mono text-blue-300">{user.totalXp % 500} / 500 XP to Level {user.level + 1}</span>
          </div>
          <div className="h-2 rounded-full bg-[#070B14] overflow-hidden border border-[#1E2942]">
            <div className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all" style={{ width: `${levelProgressPct}%` }} />
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Solved', value: `${summary?.problemsCompleted ?? user.completedProblems.length}/${summary?.totalProblems ?? 35}`, color: 'text-emerald-300' },
          { label: 'Designs', value: String(summary?.designsCount ?? 0), color: 'text-sky-300' },
          { label: 'Patterns', value: `${summary?.patternsCompleted ?? 0}/${summary?.totalPatterns ?? 14}`, color: 'text-pink-300' },
          { label: 'Interviews', value: String(summary?.interviewsCompleted ?? 0), color: 'text-violet-300' },
          { label: 'Avg Score', value: summary?.avgScore ? `${summary.avgScore}/100` : '—', color: 'text-amber-300' },
          { label: 'Badges', value: `${summary?.achievementsUnlocked ?? 0}/${summary?.achievementsTotal ?? 8}`, color: 'text-blue-300' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-[#1E2942] bg-[#0D1322] p-3.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">{k.label}</div>
            <div className={`text-lg font-extrabold font-mono mt-0.5 ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#1E2942] pb-2">
        {[
          { id: 'activity', label: 'All Activity', icon: Activity },
          { id: 'designs', label: `Designs & Bookmarks (${(summary?.designsCount || 0) + (summary?.bookmarksCount || 0)})`, icon: FolderKanban },
          { id: 'submissions', label: `Evaluations & Interviews (${(summary?.submissionsCount || 0) + (summary?.totalInterviews || 0)})`, icon: Code2 },
          { id: 'achievements', label: 'Badges & XP Ledger', icon: Award },
          { id: 'settings', label: 'Settings & Security', icon: Lock },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
              tab === t.id ? 'bg-blue-600 text-white' : 'bg-[#0D1322] border border-[#1E2942] text-slate-400 hover:text-white'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ALL ACTIVITY */}
      {tab === 'activity' && (
        <div className="space-y-4">
          {activity?.streak && <ActivityHeatmap streak={activity.streak} />}

          {(activity?.weakConcepts || []).length > 0 && (
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-amber-300 font-bold flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Focus Areas:</span>
              {activity!.weakConcepts.map((wc) => (
                <span key={wc} className="px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-200">{wc}</span>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">Complete Activity Timeline</h2>
              <div className="flex flex-wrap gap-1">
                {['ALL', 'DESIGN_SAVED', 'LLD_EVAL', 'HLD_EVAL', 'PATTERN', 'CODE_RUN', 'INTERVIEW', 'LESSON', 'SIMULATION'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setActivityFilter(f)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                      activityFilter === f ? 'bg-violet-600 text-white' : 'bg-[#070B14] border border-[#1E2942] text-slate-400 hover:text-white'
                    }`}
                  >
                    {f === 'ALL' ? 'All' : f.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            {loadingAct ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading your activity...</div>
            ) : filteredHistory.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No activity recorded in this category yet. Start saving designs, solving problems, or completing pattern checks!
              </div>
            ) : (
              <div className="space-y-2">
                {filteredHistory.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#070B14] border border-[#1E2942] text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-white">{h.title}</div>
                      <div className="text-[10.5px] text-slate-400 flex items-center gap-2 mt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#131C31] font-mono text-[9.5px] text-blue-300">{h.activityType}</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(h.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      {h.score !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">{h.score}/100</span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-semibold">+{h.xpEarned} XP</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DESIGNS & BOOKMARKS */}
      {tab === 'designs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2"><FolderKanban className="w-4 h-4 text-sky-400" /> My Saved Designs</h2>
              <button onClick={() => navigate('/designs')} className="text-[11px] text-blue-400 hover:underline cursor-pointer">Manage all →</button>
            </div>
            {(activity?.recentDesigns || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No designs saved yet.</p>
            ) : (
              <div className="space-y-2">
                {activity!.recentDesigns.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => navigate(`/playground?design=${d.id}`)}
                    className="w-full text-left p-3 rounded-xl bg-[#070B14] border border-[#1E2942] hover:border-blue-500/50 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                        {d.title}
                        {d.isPublic ? <Globe className="w-3 h-3 text-emerald-400" /> : <Lock className="w-3 h-3 text-slate-500" />}
                      </div>
                      <div className="text-[10.5px] text-slate-400 font-mono mt-0.5">{d.diagramType} · {d.nodeCount}N · {d.edgeCount}E · v{d.versionsCount}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Bookmark className="w-4 h-4 text-amber-400" /> Bookmarked Problems</h2>
            {(activity?.bookmarks || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No bookmarked problems yet.</p>
            ) : (
              <div className="space-y-2">
                {activity!.bookmarks.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => navigate(`/${b.category.toLowerCase()}/${b.slug}`)}
                    className="w-full text-left p-3 rounded-xl bg-[#070B14] border border-[#1E2942] hover:border-amber-500/40 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{b.title}</div>
                      <div className="text-[10.5px] text-slate-400">{b.category} · {b.difficulty}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SUBMISSIONS & INTERVIEWS */}
      {tab === 'submissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Code2 className="w-4 h-4 text-emerald-400" /> Evaluations &amp; Submissions</h2>
            {(activity?.recentSubmissions || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No evaluated submissions yet.</p>
            ) : (
              <div className="space-y-2">
                {activity!.recentSubmissions.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{s.problemTitle}</div>
                      <div className="text-[10.5px] text-slate-400">{s.category}{s.language ? ` · ${s.language}` : ''} · {new Date(s.createdAt).toLocaleString()}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded font-mono font-bold ${s.score >= 70 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                      {s.score}/100
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Video className="w-4 h-4 text-violet-400" /> Mock Interview History</h2>
            {(activity?.recentInterviews || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No mock interviews yet.</p>
            ) : (
              <div className="space-y-2">
                {activity!.recentInterviews.map((i) => (
                  <div key={i.id} className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{i.title}</div>
                      <div className="text-[10.5px] text-slate-400">
                        {i.kind === 'AI_ROOM' ? 'AI Interview Room' : 'Text Interview Sim'} · {i.category} · {i.status} · {new Date(i.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded font-mono bg-violet-500/15 text-violet-300">
                      {i.score !== undefined ? `${i.score}/100` : i.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ACHIEVEMENTS & XP LEDGER */}
      {tab === 'achievements' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Award className="w-4 h-4 text-amber-400" /> Achievements &amp; Badges</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(activity?.achievements || []).map((a) => (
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

          <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Zap className="w-4 h-4 text-blue-400" /> XP Ledger</h2>
            {(activity?.xpTransactions || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No XP transactions yet.</p>
            ) : (
              <div className="space-y-1.5">
                {activity!.xpTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#070B14] border border-[#1E2942] text-xs">
                    <div>
                      <div className="font-medium text-white">{tx.reason}</div>
                      <div className="text-[10px] text-slate-500">{tx.source} · {new Date(tx.createdAt).toLocaleString()}</div>
                    </div>
                    <span className="font-mono font-bold text-emerald-300">+{tx.amount} XP</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SETTINGS & SECURITY */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form onSubmit={saveProfile} className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3.5 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><User className="w-4 h-4 text-blue-400" /> Profile &amp; Preferences</h2>
            <div>
              <label className="block text-slate-300 mb-1">Display Name</label>
              <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Role / Job Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Preferred Coding Language</label>
              <select value={editorLang} onChange={(e) => setEditorLang(e.target.value as any)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white">
                <option value="typescript">TypeScript</option>
                <option value="python">Python</option>
                <option value="java">Java</option>
                <option value="cpp">C++</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Bio</label>
              <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white" />
            </div>
            {profileMsg && <div className="text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> {profileMsg}</div>}
            {profileErr && <div className="text-rose-300 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> {profileErr}</div>}
            <button type="submit" className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold text-white cursor-pointer">Save Changes</button>
          </form>

          <form onSubmit={updatePassword} className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 space-y-3.5 text-xs">
            <h2 className="text-sm font-bold text-white flex items-center gap-2"><Lock className="w-4 h-4 text-violet-400" /> Security &amp; Password</h2>
            <div>
              <label className="block text-slate-300 mb-1">Current Password</label>
              <input required type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">New Password</label>
              <input required type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Confirm New Password</label>
              <input required type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-white" />
            </div>
            {pwMsg && <div className="text-emerald-300 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> {pwMsg}</div>}
            {pwErr && <div className="text-rose-300 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> {pwErr}</div>}
            <button type="submit" className="w-full py-2 rounded-lg bg-violet-600 hover:bg-violet-500 font-semibold text-white cursor-pointer">Update Password</button>
          </form>
        </div>
      )}
    </div>
  );
}
