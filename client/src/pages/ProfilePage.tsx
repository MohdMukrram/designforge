import React, { useState } from 'react';
import { User, Lock, CheckCircle2, AlertCircle, LogOut, ShieldCheck, Flame, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function ProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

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

  if (!user) {
    return (
      <div className="p-10 max-w-lg mx-auto text-center space-y-4">
        <User className="w-10 h-10 text-blue-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Sign in to manage your account</h1>
        <button onClick={() => navigate('/login')} className="px-5 py-2.5 rounded-xl bg-blue-600 text-sm font-semibold text-white cursor-pointer">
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

  return (
    <div className="p-5 lg:p-7 max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-2xl font-extrabold text-white">
            {user.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-white">{user.displayName}</h1>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${user.role === 'ADMIN' ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30' : 'bg-blue-500/15 text-blue-300'}`}>
                {user.role}
              </span>
            </div>
            <div className="text-xs text-slate-400 font-mono mt-0.5">@{user.username} · {user.email}</div>
            <div className="flex items-center gap-3 text-xs mt-2">
              <span className="text-amber-300 flex items-center gap-1 font-semibold"><Flame className="w-3.5 h-3.5" /> {user.currentStreak}d streak</span>
              <span className="text-blue-300 flex items-center gap-1 font-semibold"><Zap className="w-3.5 h-3.5" /> {user.totalXp} XP (Lvl {user.level})</span>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Profile Form */}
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

        {/* Change Password Form */}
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
    </div>
  );
}
