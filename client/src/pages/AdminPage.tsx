import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, LayoutDashboard, Users, ListChecks, Layers, Video, Activity,
  Plus, Flame, Trash2, Search, LogOut, ArrowLeft, CheckCircle2, AlertCircle,
  Ban, UserCheck, Menu, X, RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type AdminTab = 'overview' | 'users' | 'problems' | 'interviews' | 'content' | 'system';

export function AdminPage() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [mobileNav, setMobileNav] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [probSearch, setProbSearch] = useState('');
  const [probCat, setProbCat] = useState<'ALL' | 'LLD' | 'HLD'>('ALL');
  const [form, setForm] = useState({
    title: '', category: 'HLD', difficulty: 'MEDIUM', statement: '', xpReward: 180, tags: 'Scalability,Cache',
  });

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  };

  const load = async () => {
    setBusy(true);
    try {
      const res = await api('/admin/overview');
      setData(res);
    } catch (err: any) {
      notify('err', err.message || 'Failed to load admin overview.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) {
      navigate('/admin/login', { replace: true });
      return;
    }
    if (user?.role === 'ADMIN') load();
  }, [user, loading, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return (data?.users || []).filter(
      (u: any) => !q || `${u.displayName} ${u.email} ${u.username} ${u.role}`.toLowerCase().includes(q)
    );
  }, [data?.users, userSearch]);

  const filteredProblems = useMemo(() => {
    const q = probSearch.trim().toLowerCase();
    return (data?.problems || []).filter(
      (p: any) => (probCat === 'ALL' || p.category === probCat) && (!q || `${p.title} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q))
    );
  }, [data?.problems, probSearch, probCat]);

  if (loading) {
    return <div className="min-h-screen bg-[#070B14] flex items-center justify-center text-slate-400 text-sm">Verifying admin session...</div>;
  }

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-[#0D1322] p-7 text-center space-y-4">
          <ShieldCheck className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-xl font-extrabold text-white">403 — Administrator Access Required</h1>
          <p className="text-xs text-slate-400">
            Your current account (<span className="font-mono text-slate-200">{user?.email || 'guest'}</span>) does not have <strong className="text-white">ADMIN</strong> privileges.
          </p>
          <div className="flex justify-center gap-2.5 pt-1">
            <Link to="/" className="px-4 py-2 rounded-xl bg-[#131C31] border border-[#1E2942] text-xs font-semibold text-white">Back to User Panel</Link>
            <Link to="/admin/login" className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white">Admin Sign In</Link>
          </div>
        </div>
      </div>
    );
  }

  const createProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/admin/problems', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          tags: form.tags.split(',').map((s) => s.trim()).filter(Boolean),
          xpReward: Number(form.xpReward),
        }),
      });
      setForm({ title: '', category: 'HLD', difficulty: 'MEDIUM', statement: '', xpReward: 180, tags: 'Scalability,Cache' });
      notify('ok', 'New problem published successfully.');
      await load();
    } catch (err: any) {
      notify('err', err.message || 'Could not publish problem.');
    }
  };

  const deleteProblem = async (id: string, title: string) => {
    try {
      await api(`/admin/problems/${id}`, { method: 'DELETE' });
      notify('ok', `Deleted problem "${title}".`);
      await load();
    } catch (err: any) {
      notify('err', err.message || 'Failed to delete problem.');
    }
  };

  const toggleDaily = async (id: string) => {
    try {
      await api(`/admin/problems/${id}/daily`, { method: 'PATCH' });
      notify('ok', 'Daily challenge status updated.');
      await load();
    } catch (err: any) {
      notify('err', err.message || 'Failed to toggle daily challenge.');
    }
  };

  const updateUser = async (id: string, patch: { role?: string; isActive?: boolean }) => {
    try {
      await api(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify(patch) });
      notify('ok', 'User account updated.');
      await load();
    } catch (err: any) {
      notify('err', err.message || 'Failed to update user.');
    }
  };

  const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Users & RBAC', icon: Users },
    { id: 'problems', label: 'Problems & Daily', icon: ListChecks },
    { id: 'interviews', label: 'AI Interviews', icon: Video },
    { id: 'content', label: 'Patterns & Topics', icon: Layers },
    { id: 'system', label: 'System Health', icon: Activity },
  ];

  const Sidebar = (
    <div className="h-full flex flex-col bg-[#0C0818] border-r border-violet-500/20">
      <div className="h-14 px-4 flex items-center justify-between border-b border-violet-500/20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold text-white">ADMIN<span className="text-violet-400">CONSOLE</span></div>
            <div className="text-[10px] text-violet-300/70">DesignForge Ops</div>
          </div>
        </div>
        <button onClick={() => setMobileNav(false)} className="lg:hidden text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            onClick={() => { setTab(item.id); setMobileNav(false); }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              tab === item.id
                ? 'bg-violet-600/25 text-violet-100 border border-violet-500/40'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <item.icon className="w-4 h-4 shrink-0" /> {item.label}
          </button>
        ))}
      </nav>

      <div className="p-3 border-t border-violet-500/20 space-y-2">
        <button
          onClick={() => navigate('/')}
          className="w-full py-2 px-3 rounded-xl bg-[#131C31] hover:bg-[#1D2A4A] text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Switch to User App
        </button>
        <button
          onClick={async () => { await logout(); navigate('/admin/login'); }}
          className="w-full py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs font-semibold text-rose-300 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#07060F] overflow-hidden">
      <aside className="hidden lg:block w-[236px] shrink-0">{Sidebar}</aside>

      {mobileNav && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-60 h-full shadow-2xl">{Sidebar}</div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileNav(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-14 shrink-0 px-4 lg:px-6 border-b border-violet-500/20 bg-[#0C0818]/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileNav(true)} className="lg:hidden p-1.5 text-slate-300"><Menu className="w-5 h-5" /></button>
            <span className="text-sm font-bold text-white capitalize">{NAV_ITEMS.find((n) => n.id === tab)?.label}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button onClick={load} disabled={busy} className="p-1.5 rounded-lg bg-[#161028] border border-violet-500/25 text-violet-200 hover:bg-violet-600/20 cursor-pointer" title="Refresh data">
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            </button>
            <span className="hidden sm:inline text-xs text-slate-400 font-mono">{user.email}</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5 lg:p-7 space-y-5">
          {toast && (
            <div className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              toast.type === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
            }`}>
              {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {toast.text}
            </div>
          )}

          {tab === 'overview' && data && (
            <div className="space-y-5 max-w-7xl">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {[
                  { label: 'Total Users', value: data.stats.users, sub: `${data.stats.activeUsers} active · ${data.stats.suspendedUsers} suspended` },
                  { label: 'Problems Library', value: data.stats.problems, sub: `${data.stats.lldProblems} LLD · ${data.stats.hldProblems} HLD · ${data.stats.dailyChallenges} daily` },
                  { label: 'AI Interview Rooms', value: data.stats.aiRoomSessions, sub: `Avg score: ${data.stats.avgRoomScore}/100` },
                  { label: 'Saved Designs / Subs', value: `${data.stats.designs} / ${data.stats.submissions}`, sub: `${data.stats.patterns} design patterns` },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-4">
                    <div className="text-[10.5px] uppercase tracking-wider text-violet-300/70">{k.label}</div>
                    <div className="text-2xl font-extrabold font-mono text-white mt-1">{k.value}</div>
                    <div className="text-[11px] text-slate-400 mt-1">{k.sub}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-5 space-y-2.5 text-xs">
                  <div className="flex justify-between items-center"><h2 className="text-sm font-bold text-white">Recent Users</h2><button onClick={() => setTab('users')} className="text-violet-300 cursor-pointer">Manage →</button></div>
                  {data.users.slice(0, 5).map((u: any) => (
                    <div key={u.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#07060F] border border-violet-500/15">
                      <div><div className="font-semibold text-white">{u.displayName}</div><div className="text-[10.5px] text-slate-400 font-mono">{u.email}</div></div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.role === 'ADMIN' ? 'bg-violet-500/20 text-violet-300' : 'bg-blue-500/15 text-blue-300'}`}>{u.role}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-5 space-y-2.5 text-xs">
                  <div className="flex justify-between items-center"><h2 className="text-sm font-bold text-white">System Runtime</h2><button onClick={() => setTab('system')} className="text-violet-300 cursor-pointer">Details →</button></div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400 text-[10px]">Storage</div><div className="font-mono font-bold text-emerald-300 mt-0.5">{data.system.storageBackend}</div></div>
                    <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400 text-[10px]">Environment</div><div className="font-mono font-bold text-blue-300 mt-0.5">{data.system.nodeEnv}</div></div>
                    <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400 text-[10px]">Uptime</div><div className="font-mono font-bold text-white mt-0.5">{data.system.uptimeSecs}s</div></div>
                    <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400 text-[10px]">Memory RSS</div><div className="font-mono font-bold text-amber-300 mt-0.5">{data.system.memoryMb} MB</div></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-4 max-w-7xl">
              <div className="relative w-full max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search users by name, email, role..." className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#100C1E] border border-violet-500/25 text-xs text-white focus:outline-none focus:border-violet-400" />
              </div>
              <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0C0818] text-violet-300/70 uppercase text-[10px] border-b border-violet-500/20">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">XP / Level</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-500/15">
                    {filteredUsers.map((u: any) => (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3 font-semibold text-white">{u.displayName} <span className="text-slate-500 font-normal">@{u.username}</span></td>
                        <td className="px-4 py-3 text-slate-300 font-mono">{u.email}</td>
                        <td className="px-4 py-3 font-mono text-blue-300">{u.totalXp} XP (Lvl {u.level})</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                            {u.isActive ? 'ACTIVE' : 'SUSPENDED'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            disabled={u.id === user.id}
                            onChange={(e) => updateUser(u.id, { role: e.target.value })}
                            className="rounded-lg bg-[#07060F] border border-violet-500/25 px-2 py-1 text-xs text-white disabled:opacity-50"
                          >
                            <option value="USER">USER</option>
                            <option value="MODERATOR">MODERATOR</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            disabled={u.id === user.id}
                            onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                              u.isActive ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                            }`}
                          >
                            {u.isActive ? <><Ban className="w-3 h-3" /> Suspend</> : <><UserCheck className="w-3 h-3" /> Activate</>}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'problems' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl">
              <form onSubmit={createProblem} className="lg:col-span-4 rounded-2xl border border-violet-500/20 bg-[#100C1E] p-5 space-y-3 h-fit text-xs">
                <h2 className="text-sm font-bold text-white flex items-center gap-1.5"><Plus className="w-4 h-4 text-violet-400" /> Publish Problem</h2>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Problem title" className="w-full rounded-lg bg-[#07060F] border border-violet-500/25 px-3 py-2 text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-lg bg-[#07060F] border border-violet-500/25 px-2.5 py-2 text-white">
                    <option value="HLD">HLD</option>
                    <option value="LLD">LLD</option>
                  </select>
                  <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} className="rounded-lg bg-[#07060F] border border-violet-500/25 px-2.5 py-2 text-white">
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
                <textarea required rows={3} value={form.statement} onChange={(e) => setForm({ ...form, statement: e.target.value })} placeholder="Problem statement..." className="w-full rounded-lg bg-[#07060F] border border-violet-500/25 px-3 py-2 text-white" />
                <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="Tags (comma-separated)" className="w-full rounded-lg bg-[#07060F] border border-violet-500/25 px-3 py-2 text-white" />
                <input type="number" min={20} max={1000} value={form.xpReward} onChange={(e) => setForm({ ...form, xpReward: Number(e.target.value) })} className="w-full rounded-lg bg-[#07060F] border border-violet-500/25 px-3 py-2 text-white" />
                <button type="submit" className="w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 font-semibold text-white cursor-pointer">Publish Problem</button>
              </form>

              <div className="lg:col-span-8 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <input value={probSearch} onChange={(e) => setProbSearch(e.target.value)} placeholder="Filter problems..." className="flex-1 min-w-[200px] rounded-xl bg-[#100C1E] border border-violet-500/25 px-3 py-2 text-xs text-white" />
                  <select value={probCat} onChange={(e) => setProbCat(e.target.value as any)} className="rounded-xl bg-[#100C1E] border border-violet-500/25 px-3 py-2 text-xs text-white">
                    <option value="ALL">All Tracks</option>
                    <option value="LLD">LLD</option>
                    <option value="HLD">HLD</option>
                  </select>
                </div>
                <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-3 space-y-2 max-h-[600px] overflow-y-auto">
                  {filteredProblems.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#07060F] border border-violet-500/15 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{p.title}</div>
                        <div className="text-[10.5px] text-slate-400 mt-0.5">{p.category} · {p.difficulty} · +{p.xpReward} XP</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => toggleDaily(p.id)} className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${p.isDailyChallenge ? 'bg-amber-500/20 border-amber-500/40 text-amber-200' : 'bg-[#161028] border-violet-500/25 text-slate-400'}`}>
                          <Flame className="w-3 h-3" /> {p.isDailyChallenge ? 'Daily' : 'Set Daily'}
                        </button>
                        <button onClick={() => deleteProblem(p.id, p.title)} className="p-1.5 rounded-lg bg-[#161028] hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 cursor-pointer" title="Delete problem">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'interviews' && (
            <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] overflow-x-auto max-w-7xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0C0818] text-violet-300/70 uppercase text-[10px] border-b border-violet-500/20">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Problem</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Mistakes</th>
                    <th className="px-4 py-3">Tokens Used</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-500/15">
                  {(data?.recentRooms || []).length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">No AI Interview Room sessions recorded yet.</td></tr>
                  ) : (
                    data.recentRooms.map((r: any) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-slate-300">{r.userEmail}</td>
                        <td className="px-4 py-3 font-semibold text-white">{r.problemTitle}</td>
                        <td className="px-4 py-3 text-blue-300">{r.interviewType} · {r.difficulty}</td>
                        <td className="px-4 py-3 font-mono text-emerald-300">{r.score !== undefined ? `${r.score}/100` : r.status}</td>
                        <td className="px-4 py-3 font-mono text-amber-300">{r.mistakeCount}</td>
                        <td className="px-4 py-3 font-mono text-slate-400">{r.tokensUsed}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'content' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs max-w-6xl">
              <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-4 space-y-2">
                <h2 className="text-sm font-bold text-white">Design Patterns ({data?.patterns?.length || 0})</h2>
                {(data?.patterns || []).map((p: any) => (
                  <div key={p.id} className="flex justify-between p-2 rounded-lg bg-[#07060F] border border-violet-500/15">
                    <span className="font-semibold text-white">{p.name}</span>
                    <span className="text-slate-400">{p.category} · {p.difficulty}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-4 space-y-2">
                <h2 className="text-sm font-bold text-white">Roadmap Topics ({data?.topics?.length || 0})</h2>
                {(data?.topics || []).map((t: any) => (
                  <div key={t.id} className="flex justify-between p-2 rounded-lg bg-[#07060F] border border-violet-500/15">
                    <span className="font-semibold text-white">{t.name}</span>
                    <span className="text-slate-400">{t.track} · {t.modulesCount} module(s)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'system' && data && (
            <div className="rounded-2xl border border-violet-500/20 bg-[#100C1E] p-6 max-w-3xl space-y-3 text-xs">
              <h2 className="text-sm font-bold text-white">Server &amp; Security Diagnostics</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400">Storage Backend</div><div className="font-mono font-bold text-emerald-300 mt-1">{data.system.storageBackend}</div></div>
                <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400">NODE_ENV</div><div className="font-mono font-bold text-blue-300 mt-1">{data.system.nodeEnv}</div></div>
                <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400">Process Uptime</div><div className="font-mono font-bold text-white mt-1">{data.system.uptimeSecs} seconds</div></div>
                <div className="p-3 rounded-xl bg-[#07060F] border border-violet-500/15"><div className="text-slate-400">Memory Usage (RSS)</div><div className="font-mono font-bold text-amber-300 mt-1">{data.system.memoryMb} MB</div></div>
              </div>
              <p className="text-[11px] text-slate-400 pt-1">Auth endpoints are protected by rate limiting, bcrypt password hashing, JWT verification, strict RBAC role guards, and self-lockout protection.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
