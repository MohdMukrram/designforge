import React, { useEffect, useState } from 'react';
import { X, Shield, Sparkles, Loader2, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getStrength(pw: string): { label: string; score: number; color: string } {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: 'Weak', score: 25, color: 'bg-rose-500' };
  if (score === 2) return { label: 'Fair', score: 50, color: 'bg-amber-500' };
  if (score === 3) return { label: 'Good', score: 75, color: 'bg-blue-500' };
  return { label: 'Strong', score: 100, color: 'bg-emerald-500' };
}

export function AuthModal() {
  const { authModalOpen, closeAuthModal, login, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const strength = getStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'signup') {
      if (username.trim().length < 3) {
        setError('Username must be at least 3 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await signup({ email, username, password, displayName: displayName || username });
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (role: 'user' | 'admin') => {
    setMode('login');
    setError('');
    setConfirmPassword('');
    if (role === 'user') {
      setEmail('demo@designforge.dev');
      setPassword('DesignForge@123');
    } else {
      setEmail('admin@designforge.dev');
      setPassword('AdminForge@123');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={closeAuthModal}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'login' ? 'Sign in to DesignForge' : 'Create your DesignForge account'}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-[#1E2942] bg-[#0D1322] p-6 shadow-2xl"
      >
        <button onClick={closeAuthModal} aria-label="Close modal" className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{mode === 'login' ? 'Welcome Back' : 'Create Your Account'}</h2>
            <p className="text-xs text-slate-400">Persist designs, XP, interviews, and progress</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#070B14] p-1 my-4 border border-[#1E2942]">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${mode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(''); }}
            className={`py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${mode === 'signup' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Alex Chen" className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Username *</label>
                <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="alex_arch" className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email *</label>
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password *</label>
            <div className="relative">
              <input
                required
                type={showPw ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] pl-3 pr-10 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {mode === 'signup' && password.length > 0 && (
              <div className="mt-1.5 space-y-1">
                <div className="h-1 rounded-full bg-[#1E2942] overflow-hidden">
                  <div className={`h-full transition-all ${strength.color}`} style={{ width: `${strength.score}%` }} />
                </div>
                <div className="text-[10px] text-slate-400">Strength: <span className="font-semibold text-slate-200">{strength.label}</span></div>
              </div>
            )}
          </div>
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Confirm Password *</label>
              <input
                required
                type={showPw ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-sm font-semibold text-white transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-4 pt-3.5 border-t border-[#1E2942] space-y-2.5">
          <p className="text-[11px] text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-violet-400" /> Demo quick fill</span>
            <Link to="/admin/login" onClick={closeAuthModal} className="text-violet-300 hover:underline font-medium">Admin Portal →</Link>
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => fillDemo('user')} className="text-xs py-1.5 px-2.5 rounded-lg border border-[#1E2942] bg-[#131C31] hover:border-blue-500/50 text-slate-200 transition cursor-pointer">
              Fill Learner Demo
            </button>
            <button type="button" onClick={() => fillDemo('admin')} className="text-xs py-1.5 px-2.5 rounded-lg border border-violet-500/30 bg-violet-500/10 hover:border-violet-400 text-violet-200 transition cursor-pointer">
              Fill Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
