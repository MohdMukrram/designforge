import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Blocks, Network, ListChecks, Shapes, Map as MapIcon,
  Gauge, Mic, FolderKanban, BarChart3, Trophy, ShieldCheck, LogIn, LogOut,
  Flame, Zap, Menu, X, Cpu, PanelLeftClose, PanelLeftOpen, Video, User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/lld', icon: Blocks, label: 'LLD Lab' },
      { to: '/hld', icon: Network, label: 'HLD Lab' },
      { to: '/playground', icon: Shapes, label: 'Playground' },
    ],
  },
  {
    label: 'Practice & Learn',
    items: [
      { to: '/problems', icon: ListChecks, label: 'Problem Library' },
      { to: '/patterns', icon: Cpu, label: 'Design Patterns' },
      { to: '/roadmaps', icon: MapIcon, label: 'Roadmaps' },
      { to: '/simulator', icon: Gauge, label: 'Simulator' },
      { to: '/interview', icon: Mic, label: 'Interview Sim' },
      { to: '/interview-room', icon: Video, label: 'AI Interview Room' },
    ],
  },
  {
    label: 'Progress',
    items: [
      { to: '/designs', icon: FolderKanban, label: 'Saved Designs' },
      { to: '/analytics', icon: BarChart3, label: 'Analytics' },
      { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
      { to: '/profile', icon: User, label: 'Profile & Security' },
    ],
  },
];

export function Layout() {
  const { user, openAuthModal, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [health, setHealth] = useState<{ storageBackend?: string; aiProvider?: string } | null>(null);

  const isStudioRoute = ['/lld', '/hld', '/playground'].some((p) => location.pathname.startsWith(p));

  useEffect(() => {
    api<{ storageBackend: string; aiProvider: string }>('/health')
      .then(setHealth)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isStudioRoute) setCollapsed(true);
  }, [isStudioRoute]);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0A0F1D] border-r border-[#1E2942]/80">
      {/* Brand */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-[#1E2942]/80">
        <button onClick={() => navigate('/')} className="flex items-center gap-2.5 cursor-pointer min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
            <Network className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div className="text-left leading-tight truncate">
              <div className="text-sm font-extrabold tracking-tight text-white">DESIGN<span className="text-blue-400">FORGE</span></div>
              <div className="text-[10px] text-slate-400 font-medium">System Design Lab</div>
            </div>
          )}
        </button>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#131C31] cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1 text-slate-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{group.label}</div>}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-600/20 to-violet-600/15 text-blue-300 border border-blue-500/30 shadow-inner'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-[#131C31]/80 border border-transparent'
                    }`
                  }
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {user?.role === 'ADMIN' && (
          <div>
            {!collapsed && <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-violet-400">Admin</div>}
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-violet-600/20 text-violet-200 border border-violet-500/40'
                    : 'text-violet-300/80 hover:text-violet-100 hover:bg-violet-500/10 border border-transparent'
                }`
              }
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              {!collapsed && <span>Admin Console</span>}
            </NavLink>
          </div>
        )}
      </nav>

      {/* Bottom status / user */}
      <div className="p-2.5 border-t border-[#1E2942]/80 space-y-2">
        {!collapsed && health && (
          <div className="px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-[#1E2942] flex items-center justify-between text-[10px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {health.storageBackend === 'postgresql' ? 'PostgreSQL' : 'Local Persist'}
            </span>
            <span className="text-slate-500 font-mono">{health.aiProvider === 'rule-based-fallback' ? 'Rule AI' : 'LLM'}</span>
          </div>
        )}

        {user ? (
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#131C31]/70 border border-[#1E2942]">
            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
              title="Open Profile & Security"
            >
              <div className="w-7 h-7 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-xs font-bold text-white">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white truncate">{user.displayName}</div>
                  <div className="text-[10px] text-slate-400 truncate">Lvl {user.level} • {user.totalXp} XP</div>
                </div>
              )}
            </button>
            {!collapsed && (
              <button onClick={logout} title="Sign out" className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer">
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <button
            onClick={openAuthModal}
            className="w-full py-2 px-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            {!collapsed && <span>Sign In / Demo</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#070B14]">
      {/* Desktop sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${collapsed ? 'w-[62px]' : 'w-[228px]'}`}>
        {SidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-60 h-full shadow-2xl">{SidebarContent}</div>
          <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-14 shrink-0 px-4 lg:px-6 flex items-center justify-between border-b border-[#1E2942]/80 bg-[#0A0F1D]/90 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-[#131C31]">
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-300 font-medium">Interactive Lab</span>
              <span className="text-slate-600">/</span>
              <span className="text-slate-200 font-medium capitalize">
                {location.pathname === '/' ? 'Dashboard' : location.pathname.split('/')[1].replace(/-/g, ' ')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user && (
              <>
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold">
                  <Flame className="w-3.5 h-3.5" /> {user.currentStreak}d
                </div>
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-semibold">
                  <Zap className="w-3.5 h-3.5" /> {user.totalXp} XP
                </div>
              </>
            )}
            <button
              onClick={() => navigate('/interview-room')}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600/25 to-blue-600/25 hover:from-violet-600/40 hover:to-blue-600/40 border border-violet-500/40 text-xs font-semibold text-violet-100 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Video className="w-3.5 h-3.5 text-violet-300" />
              <span className="hidden sm:inline">AI Interview Room</span>
            </button>
            {!user && (
              <button
                onClick={openAuthModal}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Page body */}
        <main className={`flex-1 min-h-0 ${isStudioRoute ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
