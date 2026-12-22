import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ReactFlow, Background, BackgroundVariant, Controls, ReactFlowProvider } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ArrowLeft, Share2 } from 'lucide-react';
import { api } from '../lib/api';
import { SavedDesign } from '../types';
import { nodeTypes, edgeTypes, DiagramSvgDefs } from '../components/canvas/CustomNodes';

export function SharedDesignPage() {
  const { token } = useParams();
  const [design, setDesign] = useState<SavedDesign | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    api<{ design: SavedDesign }>(`/designs/share/${token}`)
      .then((d) => setDesign(d.design))
      .catch((err) => setError(err.message || 'Shared design not found.'));
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#070B14] flex flex-col items-center justify-center text-center p-6 space-y-3">
        <p className="text-rose-400 text-sm">{error}</p>
        <Link to="/" className="text-blue-400 text-xs underline">Return to DesignForge</Link>
      </div>
    );
  }

  if (!design) {
    return <div className="min-h-screen bg-[#070B14] flex items-center justify-center text-slate-400 text-sm">Loading shared blueprint...</div>;
  }

  return (
    <div className="h-screen flex flex-col bg-[#070B14]">
      <header className="h-14 px-5 flex items-center justify-between border-b border-[#1E2942] bg-[#0A0F1D]">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-slate-400 hover:text-white flex items-center gap-1 text-xs">
            <ArrowLeft className="w-4 h-4" /> DesignForge
          </Link>
          <span className="text-slate-600">/</span>
          <span className="text-sm font-bold text-white flex items-center gap-1.5">
            <Share2 className="w-3.5 h-3.5 text-blue-400" /> {design.title}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-mono font-bold">{design.diagramType} · Read-only</span>
      </header>
      <div className="flex-1 relative">
        <DiagramSvgDefs />
        <ReactFlowProvider>
          <ReactFlow
            nodes={design.nodes}
            edges={design.edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            nodesConnectable={false}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} color="#1E2B48" />
            <Controls />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
    </div>
  );
}
