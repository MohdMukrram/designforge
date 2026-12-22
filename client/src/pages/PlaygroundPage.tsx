import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ArchComponentDef, SavedDesign } from '../types';
import { DiagramStudio } from '../components/canvas/DiagramStudio';
import { DynamicIcon } from '../components/IconMap';

const CAT_ORDER = ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING', 'STORAGE', 'INFRASTRUCTURE'] as const;

const STARTER_NODES = [
  { id: 'pg-1', type: 'archNode', position: { x: 60, y: 160 }, data: { label: 'Web Client', componentType: 'web-client', category: 'CLIENTS', icon: 'Globe', color: '#38BDF8', subtitle: 'SPA / Browser' } },
  { id: 'pg-2', type: 'archNode', position: { x: 320, y: 160 }, data: { label: 'API Gateway', componentType: 'api-gateway', category: 'NETWORK', icon: 'Network', color: '#A78BFA', subtitle: 'Auth + Routing', config: { replicas: 2 } } },
  { id: 'pg-3', type: 'archNode', position: { x: 580, y: 160 }, data: { label: 'Core Service', componentType: 'microservice', category: 'APPLICATION', icon: 'Boxes', color: '#2563EB', subtitle: 'Stateless', config: { replicas: 3 } } },
  { id: 'pg-4', type: 'archNode', position: { x: 840, y: 80 }, data: { label: 'Redis Cache', componentType: 'redis', category: 'DATABASE', icon: 'Flame', color: '#EF4444', subtitle: 'Hot reads', config: { replicas: 2 } } },
  { id: 'pg-5', type: 'archNode', position: { x: 840, y: 240 }, data: { label: 'PostgreSQL', componentType: 'postgresql', category: 'DATABASE', icon: 'Database', color: '#10B981', subtitle: 'Primary + Replica', config: { replicas: 2 } } },
];

const STARTER_EDGES = [
  { id: 'pe-1', source: 'pg-1', target: 'pg-2', type: 'archEdge', label: 'HTTPS', data: { protocol: 'HTTPS', label: 'HTTPS' } },
  { id: 'pe-2', source: 'pg-2', target: 'pg-3', type: 'archEdge', label: 'REST', data: { protocol: 'REST', label: 'REST' } },
  { id: 'pe-3', source: 'pg-3', target: 'pg-4', type: 'archEdge', label: 'Database', data: { protocol: 'Database', label: 'read-through' } },
  { id: 'pe-4', source: 'pg-3', target: 'pg-5', type: 'archEdge', label: 'Database', data: { protocol: 'Database', label: 'SQL' } },
];

export function PlaygroundPage() {
  const [params] = useSearchParams();
  const designParam = params.get('design');
  const roomParam = params.get('room') || 'designforge-public-sandbox';
  const { user, openAuthModal, refreshUser } = useAuth();

  const [components, setComponents] = useState<ArchComponentDef[]>([]);
  const [title, setTitle] = useState('Untitled Architecture');
  const [nodes, setNodes] = useState<any[]>(STARTER_NODES);
  const [edges, setEdges] = useState<any[]>(STARTER_EDGES);
  const [savedDesign, setSavedDesign] = useState<SavedDesign | null>(null);
  const [filter, setFilter] = useState('');
  const [resetVersion, setResetVersion] = useState(0);

  useEffect(() => {
    api<{ components: ArchComponentDef[] }>('/components').then((d) => setComponents(d.components)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!designParam) return;
    api<{ design: SavedDesign }>(`/designs/${designParam}`)
      .then((d) => {
        setSavedDesign(d.design);
        setTitle(d.design.title);
        setNodes(d.design.nodes || []);
        setEdges(d.design.edges || []);
        setResetVersion((v) => v + 1);
      })
      .catch(() => {});
  }, [designParam]);

  const handleSave = async (payload: any): Promise<SavedDesign | null> => {
    if (!user) {
      openAuthModal();
      return null;
    }
    const res = await api<{ design: SavedDesign }>('/designs', {
      method: 'POST',
      body: JSON.stringify({
        id: savedDesign?.id,
        title,
        diagramType: 'ARCHITECTURE',
        nodes: payload.nodes,
        edges: payload.edges,
        viewport: payload.viewport,
        isPublic: payload.isPublic ?? false,
      }),
    });
    setSavedDesign(res.design);
    await refreshUser();
    return res.design;
  };

  const onDragStart = (e: React.DragEvent, comp: ArchComponentDef) => {
    e.dataTransfer.setData(
      'application/designforge-node',
      JSON.stringify({
        type: 'archNode',
        data: {
          label: comp.label,
          componentType: comp.type,
          category: comp.category,
          icon: comp.icon,
          color: comp.color,
          subtitle: comp.category,
          description: comp.description,
          config: { ...comp.defaultProps },
        },
      })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const palette = (
    <div className="p-2.5 space-y-3">
      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Blueprint Name</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
        />
      </div>

      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Search components..."
        className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-[11px] text-white placeholder-slate-500"
      />

      <button
        onClick={() => { setNodes([]); setEdges([]); setSavedDesign(null); setResetVersion((v) => v + 1); }}
        className="w-full py-1.5 rounded-lg bg-[#131C31] hover:bg-rose-500/20 border border-[#1E2942] text-[11px] text-slate-300 cursor-pointer"
      >
        Clear Canvas
      </button>

      {CAT_ORDER.map((cat) => {
        const items = components.filter((c) => c.category === cat && (!filter || c.label.toLowerCase().includes(filter.toLowerCase())));
        if (!items.length) return null;
        return (
          <div key={cat} className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-0.5">{cat}</div>
            {items.map((comp) => (
              <div
                key={comp.id}
                draggable
                onDragStart={(e) => onDragStart(e, comp)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#070B14] border border-[#1E2942] hover:border-blue-500/50 cursor-grab text-[11.5px] text-slate-200"
              >
                <span className="w-5 h-5 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: `${comp.color}1F`, color: comp.color }}>
                  <DynamicIcon name={comp.icon} className="w-3.5 h-3.5" />
                </span>
                <span className="truncate font-medium">{comp.label}</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="h-full w-full overflow-hidden">
      <DiagramStudio
        mode="HLD"
        diagramType="ARCHITECTURE"
        title={title}
        initialNodes={nodes}
        initialEdges={edges}
        resetKey={`${designParam || 'playground'}:${resetVersion}`}
        palette={palette}
        onSave={handleSave}
        savedDesign={savedDesign}
        collaborationRoom={savedDesign ? `design-${savedDesign.id}` : roomParam}
        userName={user?.displayName || 'Guest Engineer'}
      />
    </div>
  );
}
