import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Network, ShieldCheck, Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function calcStrength(pw: string) {
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  if (s <= 1) return { label: 'Weak', pct: 25, cls: 'bg-rose-500' };
  if (s === 2) return { label: 'Fair', pct: 50, cls: 'bg-amber-500' };
  if (s === 3) return { label: 'Good', pct: 75, cls: 'bg-blue-500' };
  return { label: 'Strong', pct: 100, cls: 'bg-emerald-500' };
}

export function LoginPage({ portal = 'user', initialMode = 'login' }: { portal?: 'user' | 'admin'; initialMode?: 'login' | 'signup' }) {
  const navigate = useNavigate();
  const { login, signup } = useAuth();
  const isAdminPortal = portal === 'admin';

  const [mode, setMode] = useState<'login' | 'signup'>(isAdminPortal ? 'login' : initialMode);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const strength = calcStrength(password);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (username.trim().length < 3) {
        setError('Username must be at least 3 characters.');
        return;
      }
      if (!/^[a-zA-Z0-9_.-]+$/.test(username.trim())) {
        setError('Username can only use letters, numbers, dots, underscores, or hyphens.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPw) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const loggedUser = await login(email, password, isAdminPortal ? 'admin' : undefined);
        if (isAdminPortal || loggedUser.role === 'ADMIN') navigate('/admin', { replace: true });
        else navigate('/', { replace: true });
      } else {
        await signup({ email, username, password, displayName: displayName || username });
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B14] grid grid-cols-1 lg:grid-cols-12">
      {/* Left branding panel */}
      <div className={`hidden lg:flex lg:col-span-6 relative overflow-hidden flex-col justify-between p-12 border-r border-[#1E2942] ${
        isAdminPortal ? 'bg-gradient-to-br from-[#1B1038] via-[#0B1120] to-[#070B14]' : 'bg-gradient-to-br from-[#0F2042] via-[#0B1120] to-[#12102C]'
      }`}>
        <div className={`absolute -top-32 -left-32 w-96 h-96 rounded-full blur-3xl pointer-events-none ${isAdminPortal ? 'bg-violet-600/20' : 'bg-blue-600/20'}`} />
        <div className="relative flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg ${
            isAdminPortal ? 'bg-gradient-to-br from-violet-500 to-fuchsia-600' : 'bg-gradient-to-br from-blue-500 to-violet-600'
          }`}>
            {isAdminPortal ? <ShieldCheck className="w-5 h-5 text-white" /> : <Network className="w-5 h-5 text-white" />}
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight text-white">DESIGN<span className={isAdminPortal ? 'text-violet-400' : 'text-blue-400'}>FORGE</span></div>
            <div className="text-[11px] text-slate-400">{isAdminPortal ? 'Administrator Operations Portal' : 'Interactive System Design Practice Lab'}</div>
          </div>
        </div>

        <div className="relative space-y-5 max-w-md">
          <h1 className="text-4xl font-extrabold tracking-tight text-white leading-tight">
            {isAdminPortal ? 'Manage Users, Problems & Platform Health' : 'Master LLD, HLD & System Design Interviews'}
          </h1>
          <div className="space-y-3 text-sm text-slate-300">
            {(isAdminPortal
              ? ['Role-Based Access Control (RBAC) enforcement', 'Publish LLD/HLD problems & toggle Daily Challenges', 'Inspect AI Interview Room usage & system health']
              : ['Interactive LLD UML Canvas & HLD Architecture Studio', 'AI Interview Room with Live Whiteboard & Country Accents', 'Real-time validation, chaos simulator & personalized XP']
            ).map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${isAdminPortal ? 'text-violet-400' : 'text-emerald-400'}`} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-xs text-slate-500">
          {isAdminPortal ? 'Protected portal • Admin credentials required' : 'Secure JWT authentication • Rate-limited endpoints'}
        </div>
      </div>

      {/* Right auth form */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>

          <div className="space-y-1">
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider border ${
              isAdminPortal ? 'bg-violet-500/15 border-violet-500/30 text-violet-300' : 'bg-blue-500/15 border-blue-500/30 text-blue-300'
            }`}>
              {isAdminPortal ? 'Admin Console Sign-In' : 'Learner Portal'}
            </div>
            <h2 className="text-2xl font-extrabold text-white pt-1">
              {isAdminPortal ? 'Sign in as Administrator' : mode === 'login' ? 'Sign in to your account' : 'Create your free account'}
            </h2>
            <p className="text-xs text-slate-400">
              {isAdminPortal ? 'Restricted area — only ADMIN role accounts are accepted.' : 'Start practicing LLD, HLD, and AI mock interviews.'}
            </p>
          </div>

          {!isAdminPortal && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#0D1322] p-1 border border-[#1E2942]">
              <button type="button" onClick={() => { setMode('login'); setError(''); }} className={`py-2 text-xs font-semibold rounded-lg cursor-pointer ${mode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>Login</button>
              <button type="button" onClick={() => { setMode('signup'); setError(''); }} className={`py-2 text-xs font-semibold rounded-lg cursor-pointer ${mode === 'signup' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>Sign Up</button>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === 'signup' && !isAdminPortal && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
                  <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Alex Chen" className="w-full rounded-xl bg-[#0D1322] border border-[#1E2942] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Username *</label>
                  <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="alex_dev" className="w-full rounded-xl bg-[#0D1322] border border-[#1E2942] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email Address *</label>
              <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={isAdminPortal ? 'admin@designforge.dev' : 'you@example.com'} className="w-full rounded-xl bg-[#0D1322] border border-[#1E2942] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password *</label>
              <div className="relative">
                <input required type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-xl bg-[#0D1322] border border-[#1E2942] pl-3.5 pr-10 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
                <button type="button" onClick={() => setShowPw((s) => !s)} aria-label="Toggle password visibility" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'signup' && password.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 rounded-full bg-[#1E2942] overflow-hidden">
                    <div className={`h-full transition-all ${strength.cls}`} style={{ width: `${strength.pct}%` }} />
                  </div>
                  <div className="text-[11px] text-slate-400">Password strength: <span className="font-semibold text-white">{strength.label}</span></div>
                </div>
              )}
            </div>

            {mode === 'signup' && !isAdminPortal && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Confirm Password *</label>
                <input required type={showPw ? 'text' : 'password'} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} placeholder="Re-enter password" className="w-full rounded-xl bg-[#0D1322] border border-[#1E2942] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none" />
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                isAdminPortal
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500'
                  : 'bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500'
              }`}
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {isAdminPortal ? 'Sign In to Admin Panel' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          {/* Portal switch + demo fill */}
          <div className="pt-4 border-t border-[#1E2942] space-y-3 text-xs">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('login');
                if (isAdminPortal) {
                  setEmail('admin@designforge.dev');
                  setPassword('AdminForge@123');
                } else {
                  setEmail('demo@designforge.dev');
                  setPassword('DesignForge@123');
                }
              }}
              className="w-full py-2 rounded-xl bg-[#0D1322] hover:bg-[#131C31] border border-[#1E2942] text-slate-300 font-medium cursor-pointer"
            >
              Fill Local {isAdminPortal ? 'Admin' : 'Learner'} Demo Credentials
            </button>
            <div className="text-center text-slate-400">
              {isAdminPortal ? (
                <Link to="/login" className="text-blue-400 hover:underline">← Go to User Login</Link>
              ) : (
                <Link to="/admin/login" className="text-violet-400 hover:underline">Administrator? Sign in to Admin Portal →</Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
