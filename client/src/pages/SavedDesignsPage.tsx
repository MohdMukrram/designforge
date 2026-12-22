import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderKanban, Plus, Share2, Trash2, ExternalLink, Lock, Check } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SavedDesign } from '../types';

export function SavedDesignsPage() {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [designs, setDesigns] = useState<SavedDesign[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = () => {
    if (!user) return;
    api<{ designs: SavedDesign[] }>('/designs').then((d) => setDesigns(d.designs)).catch(() => {});
  };

  useEffect(() => { load(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (id: string) => {
    await api(`/designs/${id}`, { method: 'DELETE' });
    setDesigns((d) => d.filter((x) => x.id !== id));
  };

  const copyShare = async (d: SavedDesign) => {
    const url = `${window.location.origin}/share/${d.shareToken}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(d.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (!user) {
    return (
      <div className="p-10 max-w-lg mx-auto text-center space-y-4">
        <Lock className="w-10 h-10 text-blue-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Sign in to view your saved blueprints</h1>
        <p className="text-sm text-slate-400">Your designs, version history, and shareable links are persisted to your account.</p>
        <button onClick={openAuthModal} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white cursor-pointer">Sign In / Try Demo</button>
      </div>
    );
  }

  return (
    <div className="p-5 lg:p-7 max-w-[1360px] mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-sky-400" /> Saved Designs
          </h1>
          <p className="text-sm text-slate-400 mt-1">Manage your versioned HLD architectures and UML class blueprints.</p>
        </div>
        <button
          onClick={() => navigate('/playground')}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Blueprint
        </button>
      </div>

      {designs.length === 0 ? (
        <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-10 text-center space-y-3">
          <p className="text-slate-300 text-sm">You haven&apos;t saved any designs yet.</p>
          <button onClick={() => navigate('/playground')} className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-semibold text-white cursor-pointer">Open Playground</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {designs.map((d) => (
            <div key={d.id} className="rounded-2xl border border-[#1E2942] bg-[#0D1322] hover:border-blue-500/40 p-4 flex flex-col justify-between transition">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-mono font-bold">{d.diagramType}</span>
                  <span className="text-[10px] text-slate-500">v{d.versions?.length || 1}</span>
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
                  title="Copy share link"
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
