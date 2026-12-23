import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderKanban, Plus, Share2, Trash2, ExternalLink, Lock, Check, Globe, AlertCircle } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SavedDesign } from '../types';

export function SavedDesignsPage() {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const flash = (ok: boolean, text: string) => {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 2800);
  };

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const d = await api<{ designs: SavedDesign[] }>('/designs');
      setDesigns(d.designs || []);
    } catch (err: any) {
      setError(err.message || 'Could not load your saved designs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
    else setDesigns([]);
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (id: string) => {
    try {
      await api(`/designs/${id}`, { method: 'DELETE' });
      setDesigns((d) => d.filter((x) => x.id !== id));
      flash(true, 'Blueprint deleted.');
    } catch (err: any) {
      flash(false, err.message || 'Failed to delete blueprint.');
    }
  };

  const toggleVisibility = async (d: SavedDesign) => {
    try {
      const res = await api<{ design: SavedDesign }>(`/designs/${d.id}/visibility`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: !d.isPublic }),
      });
      setDesigns((prev) => prev.map((x) => (x.id === d.id ? res.design : x)));
      flash(true, res.design.isPublic ? 'Design is now public & shareable.' : 'Design set to private.');
    } catch (err: any) {
      flash(false, err.message || 'Failed to update visibility.');
    }
  };

  const copyShare = async (d: SavedDesign) => {
    try {
      let target = d;
      if (!d.isPublic) {
        const res = await api<{ design: SavedDesign }>(`/designs/${d.id}/visibility`, {
          method: 'PATCH',
          body: JSON.stringify({ isPublic: true }),
        });
        target = res.design;
        setDesigns((prev) => prev.map((x) => (x.id === d.id ? res.design : x)));
      }
      const url = `${window.location.origin}/share/${target.shareToken}`;
      await navigator.clipboard?.writeText(url).catch(() => {});
      setCopiedId(target.id);
      flash(true, 'Public share link copied!');
      setTimeout(() => setCopiedId(null), 1800);
    } catch (err: any) {
      flash(false, err.message || 'Could not generate share link.');
    }
  };

  if (!user) {
    return (
      <div className="p-10 max-w-lg mx-auto text-center space-y-4">
        <Lock className="w-10 h-10 text-blue-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Sign in to view your saved blueprints</h1>
        <p className="text-sm text-slate-400">Your designs, version history, and shareable links are securely tied to your account.</p>
        <button onClick={openAuthModal} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white cursor-pointer">Sign In / Create Account</button>
      </div>
    );
  }

  return (
    <div className="p-5 lg:p-7 max-w-[1360px] mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-sky-400" /> Saved Designs
          </h1>
          <p className="text-sm text-slate-400 mt-1">Your private versioned HLD architectures and UML class blueprints ({designs.length} saved).</p>
        </div>
        <button
          onClick={() => navigate('/playground')}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Blueprint
        </button>
      </div>

      {toast && (
        <div className={`px-4 py-2.5 rounded-xl border text-xs font-medium ${toast.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
          {toast.text}
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-10 text-center text-sm text-slate-400">
          Loading your blueprints...
        </div>
      ) : designs.length === 0 ? (
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-10 text-center space-y-3">
          <p className="text-slate-300 text-sm">You haven&apos;t saved any designs yet.</p>
          <button onClick={() => navigate('/playground')} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer">Open Playground</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {designs.map((d) => (
            <div key={d.id} className="rounded-2xl border border-[#1E2942] bg-[#0D1322] hover:border-blue-500/40 p-4 flex flex-col justify-between transition">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-mono font-bold">{d.diagramType}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleVisibility(d)}
                      title="Toggle public/private visibility"
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer border ${
                        d.isPublic
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-[#131C31] border-[#1E2942] text-slate-400 hover:text-white'
                      }`}
                    >
                      {d.isPublic ? <><Globe className="w-2.5 h-2.5" /> Public</> : <><Lock className="w-2.5 h-2.5" /> Private</>}
                    </button>
                    <span className="text-[10px] text-slate-500 font-mono">v{d.versions?.length || 1}</span>
                  </div>
                </div>
                <h3 className="text-sm font-bold text-white">{d.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2">{d.description || d.notes || 'Interactive system blueprint.'}</p>
                <div className="text-[11px] text-slate-500 font-mono">
                  {d.nodes.length} nodes · {d.edges.length} edges · {new Date(d.updatedAt).toLocaleDateString()}
                </div>
              </div>

              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#1E2942]">
                <button
                  onClick={() => navigate(`/playground?design=${d.id}`)}
                  className="flex-1 py-1.5 rounded-lg bg-[#131C31] hover:bg-blue-600 text-xs font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open
                </button>
                <button
                  onClick={() => copyShare(d)}
                  title="Make public & copy share link"
                  className="p-1.5 rounded-lg bg-[#131C31] hover:bg-violet-600/30 border border-[#1E2942] text-slate-300 cursor-pointer"
                >
                  {copiedId === d.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => remove(d.id)}
                  title="Delete blueprint"
                  className="p-1.5 rounded-lg bg-[#131C31] hover:bg-rose-500/20 border border-[#1E2942] text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
