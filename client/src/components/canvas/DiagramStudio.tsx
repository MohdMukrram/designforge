import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ReactFlow, Background, BackgroundVariant, Controls, MiniMap,
  addEdge, useNodesState, useEdgesState, Connection, Edge, Node,
  ReactFlowProvider, useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Undo2, Redo2, Copy, Trash2, Save, Download, Share2, History,
  Code2, FolderPlus, Check, Users, X, PanelLeft, PanelRight,
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { nodeTypes, edgeTypes, DiagramSvgDefs } from './CustomNodes';
import { DiagramNodeData, DiagramEdgeData, DiagramType, SavedDesign } from '../../types';
import { diagramToMermaid, exportElementToPng, exportElementToSvg, exportJson } from '../../lib/exportDiagram';
import { API_BASE_URL } from '../../lib/api';

const PROTOCOLS = ['HTTPS', 'HTTP/HTTPS', 'REST', 'gRPC', 'WebSocket', 'TCP', 'Async', 'Database', 'Event-driven'];
const UML_RELATIONS = ['association', 'inheritance', 'implementation', 'composition', 'aggregation', 'dependency', 'message', 'async', 'sync', 'return'];

export interface DiagramStudioProps {
  mode: 'HLD' | 'LLD';
  diagramType: DiagramType;
  title: string;
  initialNodes: Node<DiagramNodeData>[];
  initialEdges: Edge<DiagramEdgeData>[];
  palette: React.ReactNode;
  rightExtraTab?: { id: string; label: string; content: React.ReactNode };
  bottomDrawer?: React.ReactNode;
  resetKey?: string;
  hideMiniMap?: boolean;
  forceRightTab?: { tab: string; nonce: number };
  onChange?: (nodes: Node<DiagramNodeData>[], edges: Edge<DiagramEdgeData>[]) => void;
  onSave?: (payload: { nodes: Node<DiagramNodeData>[]; edges: Edge<DiagramEdgeData>[]; viewport: { x: number; y: number; zoom: number }; versionLabel?: string; isPublic?: boolean }) => Promise<SavedDesign | null>;
  savedDesign?: SavedDesign | null;
  collaborationRoom?: string;
  userName?: string;
  toolbarExtra?: React.ReactNode;
}

function DiagramStudioInner(props: DiagramStudioProps) {
  const {
    mode, diagramType, title, initialNodes, initialEdges, palette,
    rightExtraTab, bottomDrawer, resetKey, hideMiniMap, forceRightTab,
    onChange, onSave, savedDesign, collaborationRoom, userName, toolbarExtra,
  } = props;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, getViewport, setViewport, fitView } = useReactFlow();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<DiagramNodeData>>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge<DiagramEdgeData>>(initialEdges);

  // Sync external diagram changes ONLY when resetKey changes (never on parent echo from onChange!)
  const prevResetKeyRef = useRef<string | undefined>(resetKey);
  useEffect(() => {
    if (resetKey !== undefined && resetKey === prevResetKeyRef.current) return;
    prevResetKeyRef.current = resetKey;
    setNodes(initialNodes);
    setEdges(initialEdges);
    setPast([]);
    setFuture([]);
    setTimeout(() => fitView({ padding: 0.22 }), 80);
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Notify parent
  useEffect(() => {
    onChange?.(nodes, edges);
  }, [nodes, edges]); // eslint-disable-line react-hooks/exhaustive-deps

  // Undo / Redo history
  const [past, setPast] = useState<{ nodes: Node<DiagramNodeData>[]; edges: Edge<DiagramEdgeData>[] }[]>([]);
  const [future, setFuture] = useState<{ nodes: Node<DiagramNodeData>[]; edges: Edge<DiagramEdgeData>[] }[]>([]);
  const clipboardRef = useRef<Node<DiagramNodeData>[]>([]);

  const pushHistory = useCallback(() => {
    setPast((p) => [...p.slice(-24), { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }]);
    setFuture([]);
  }, [nodes, edges]);

  const undo = useCallback(() => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    const snapshot = { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) };
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [snapshot, ...f.slice(0, 24)]);
    setNodes(prev.nodes);
    setEdges(prev.edges);
  }, [past, nodes, edges, setNodes, setEdges]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    const snapshot = { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) };
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-24), snapshot]);
    setNodes(next.nodes);
    setEdges(next.edges);
  }, [future, nodes, edges, setNodes, setEdges]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<string>(rightExtraTab ? rightExtraTab.id : 'inspector');
  useEffect(() => {
    if (forceRightTab) {
      setRightTab(forceRightTab.tab);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setRightDrawerOpen(true);
      }
    }
  }, [forceRightTab?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [showMermaid, setShowMermaid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [roomPeers, setRoomPeers] = useState<string[]>([]);
  const [paletteDrawerOpen, setPaletteDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const showToast = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text: msg, tone });
    setTimeout(() => setToast(null), 3200);
  };

  // Optional live collaboration via Socket.IO
  useEffect(() => {
    if (!collaborationRoom) return;
    const sock = API_BASE_URL
      ? io(API_BASE_URL, { path: '/socket.io', transports: ['websocket', 'polling'] })
      : io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    socketRef.current = sock;
    sock.on('connect', () => {
      sock.emit('join-room', { roomId: collaborationRoom, userName: userName || 'Engineer' });
    });
    sock.on('room-presence', (data: { users: string[] }) => {
      setRoomPeers(data.users || []);
    });
    sock.on('diagram-sync', (data: { nodes: Node<DiagramNodeData>[]; edges: Edge<DiagramEdgeData>[] }) => {
      if (Array.isArray(data.nodes)) setNodes(data.nodes);
      if (Array.isArray(data.edges)) setEdges(data.edges);
    });
    return () => {
      sock.disconnect();
      socketRef.current = null;
    };
  }, [collaborationRoom, userName, setNodes, setEdges]);

  const broadcastSync = useCallback((nextNodes: Node<DiagramNodeData>[], nextEdges: Edge<DiagramEdgeData>[]) => {
    if (collaborationRoom && socketRef.current?.connected) {
      socketRef.current.emit('diagram-update', { roomId: collaborationRoom, nodes: nextNodes, edges: nextEdges });
    }
  }, [collaborationRoom]);

  const onConnect = useCallback(
    (connection: Connection) => {
      pushHistory();
      const newEdge: Edge<DiagramEdgeData> = {
        ...connection,
        id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: mode === 'LLD' ? 'umlEdge' : 'archEdge',
        animated: false,
        data:
          mode === 'LLD'
            ? { relation: diagramType === 'SEQUENCE' ? 'message' : 'association', label: diagramType === 'SEQUENCE' ? 'call()' : 'uses' }
            : { protocol: 'HTTPS', label: 'HTTPS', direction: 'uni' },
      };
      setEdges((eds) => {
        const updated = addEdge(newEdge, eds);
        broadcastSync(nodes, updated);
        return updated;
      });
    },
    [mode, diagramType, pushHistory, setEdges, broadcastSync, nodes]
  );

  // Drag & drop from palette
  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData('application/designforge-node');
      if (!raw) return;
      try {
        const payload = JSON.parse(raw) as { type: string; data: DiagramNodeData };
        const pos = screenToFlowPosition({ x: event.clientX, y: event.clientY });
        pushHistory();
        const newNode: Node<DiagramNodeData> = {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          type: payload.type,
          position: pos,
          data: payload.data,
          ...(payload.data.umlKind === 'group' ? { style: { width: 320, height: 210, zIndex: -1 } } : {}),
        };
        setNodes((nds) => {
          const updated = [...nds, newNode];
          broadcastSync(updated, edges);
          return updated;
        });
        setSelectedNodeId(newNode.id);
        setSelectedEdgeId(null);
        setRightTab('inspector');
      } catch {
        // ignore invalid drop payload
      }
    },
    [screenToFlowPosition, pushHistory, setNodes, broadcastSync, edges]
  );

  const deleteSelected = useCallback(() => {
    const selNodes = nodes.filter((n) => n.selected || n.id === selectedNodeId);
    const selEdges = edges.filter((e) => e.selected || e.id === selectedEdgeId);
    if (selNodes.length === 0 && selEdges.length === 0) return;
    pushHistory();
    const dropNodeIds = new Set(selNodes.map((n) => n.id));
    const dropEdgeIds = new Set(selEdges.map((e) => e.id));
    setNodes((nds) => nds.filter((n) => !dropNodeIds.has(n.id)));
    setEdges((eds) => eds.filter((e) => !dropEdgeIds.has(e.id) && !dropNodeIds.has(e.source) && !dropNodeIds.has(e.target)));
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, [nodes, edges, selectedNodeId, selectedEdgeId, pushHistory, setNodes, setEdges]);

  const copySelected = useCallback(() => {
    const sel = nodes.filter((n) => n.selected || n.id === selectedNodeId);
    if (sel.length === 0) return;
    clipboardRef.current = JSON.parse(JSON.stringify(sel));
    showToast(`Copied ${sel.length} node(s)`);
  }, [nodes, selectedNodeId]);

  const pasteClipboard = useCallback(() => {
    if (clipboardRef.current.length === 0) return;
    pushHistory();
    const clones: Node<DiagramNodeData>[] = clipboardRef.current.map((n) => ({
      ...JSON.parse(JSON.stringify(n)),
      id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      position: { x: n.position.x + 40, y: n.position.y + 40 },
      selected: false,
    }));
    setNodes((nds) => [...nds, ...clones]);
    showToast(`Pasted ${clones.length} node(s)`);
  }, [pushHistory, setNodes]);

  const addGroupBox = () => {
    pushHistory();
    const grp: Node<DiagramNodeData> = {
      id: `grp-${Date.now()}`,
      type: 'umlNode',
      position: { x: 120, y: 120 },
      style: { width: 340, height: 220, zIndex: -1 },
      data: { label: mode === 'HLD' ? 'VPC / Service Boundary' : 'Package / Module', umlKind: 'group' },
    };
    setNodes((nds) => [grp, ...nds]);
    setSelectedNodeId(grp.id);
    setRightTab('inspector');
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        copySelected();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        pasteClipboard();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, copySelected, pasteClipboard, deleteSelected]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);

  const updateSelectedNodeData = (patch: Partial<DiagramNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n)));
  };

  const updateSelectedEdgeData = (patch: Partial<DiagramEdgeData>) => {
    if (!selectedEdgeId) return;
    setEdges((eds) =>
      eds.map((e) => {
        if (e.id !== selectedEdgeId) return e;
        const nextData = { ...(e.data || {}), ...patch };
        return { ...e, animated: Boolean(nextData.animated), label: nextData.label || nextData.protocol || nextData.relation, data: nextData };
      })
    );
  };

  const handleSave = async (isPublic?: boolean): Promise<SavedDesign | null> => {
    if (!onSave) return null;
    setSaving(true);
    try {
      const vp = getViewport();
      const res = await onSave({ nodes, edges, viewport: vp, isPublic });
      if (res) showToast(`Saved v${res.versions?.length || 1} to your account`, 'ok');
      return res;
    } catch (err: any) {
      showToast(err.message || 'Save failed — please sign in and retry', 'err');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleShareCopy = async () => {
    let token = savedDesign?.isPublic ? savedDesign.shareToken : undefined;
    if (!token) {
      const saved = await handleSave(true);
      token = saved?.shareToken;
    }
    if (!token) {
      showToast('Sign in & save first to generate a share link', 'err');
      return;
    }
    const url = `${window.location.origin}/share/${token}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Public share link copied to clipboard!', 'ok');
  };

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-[#070B14]">
      <DiagramSvgDefs />

      {/* Top Studio Toolbar */}
      <div className="h-11 shrink-0 px-3 flex items-center justify-between gap-2 border-b border-[#1E2942] bg-[#0B1120]">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setPaletteDrawerOpen((v) => !v)}
            title="Toggle Components Palette"
            className="md:hidden p-1.5 rounded-md bg-[#131C31] border border-[#1E2942] text-slate-200 hover:text-white cursor-pointer"
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-bold text-white truncate max-w-[200px]">{title}</span>
          <span className="hidden md:inline px-1.5 py-0.5 rounded bg-[#131C31] border border-[#1E2942] text-[10px] font-mono text-blue-300">
            {nodes.length}N · {edges.length}E
          </span>
          {collaborationRoom && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] text-emerald-300">
              <Users className="w-3 h-3" /> {Math.max(1, roomPeers.length)} live
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button onClick={undo} disabled={past.length === 0} title="Undo (Ctrl+Z)" className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] disabled:opacity-35 cursor-pointer">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={redo} disabled={future.length === 0} title="Redo (Ctrl+Y)" className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] disabled:opacity-35 cursor-pointer">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-[#1E2942] mx-1" />
          <button onClick={addGroupBox} title="Add Boundary / Group" className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] cursor-pointer">
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button onClick={copySelected} title="Copy selected (Ctrl+C)" className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] cursor-pointer">
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button onClick={deleteSelected} title="Delete selected (Del)" className="p-1.5 rounded-md text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-[#1E2942] mx-1" />
          <button onClick={() => setShowMermaid(true)} title="View Mermaid code" className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] cursor-pointer">
            <Code2 className="w-3.5 h-3.5" />
          </button>
          {savedDesign && savedDesign.versions?.length > 0 && (
            <button onClick={() => setShowVersions((s) => !s)} title="Version History" className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] cursor-pointer">
              <History className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="relative">
            <button
              onClick={() => setShowExportMenu((m) => !m)}
              className="px-2 py-1 rounded-md text-xs text-slate-200 hover:bg-[#131C31] border border-[#1E2942] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export</span>
            </button>
            {showExportMenu && (
              <div className="absolute right-0 mt-1 w-36 rounded-lg bg-[#0F172A] border border-[#1E2942] shadow-2xl py-1 z-30">
                <button
                  onClick={async () => {
                    setShowExportMenu(false);
                    if (wrapperRef.current) await exportElementToPng(wrapperRef.current, `${title.toLowerCase().replace(/\s+/g, '-')}.png`);
                    showToast('Exported PNG');
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-blue-600/20 cursor-pointer"
                >
                  Export PNG
                </button>
                <button
                  onClick={async () => {
                    setShowExportMenu(false);
                    if (wrapperRef.current) await exportElementToSvg(wrapperRef.current, `${title.toLowerCase().replace(/\s+/g, '-')}.svg`);
                    showToast('Exported SVG');
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-blue-600/20 cursor-pointer"
                >
                  Export SVG
                </button>
                <button
                  onClick={() => {
                    setShowExportMenu(false);
                    exportJson({ title, diagramType, nodes, edges }, `${title.toLowerCase().replace(/\s+/g, '-')}.json`);
                    showToast('Exported JSON');
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-200 hover:bg-blue-600/20 cursor-pointer"
                >
                  Export JSON
                </button>
              </div>
            )}
          </div>
          <button
            onClick={handleShareCopy}
            title="Copy public share link"
            className="p-1.5 rounded-md text-slate-300 hover:bg-[#131C31] border border-[#1E2942] cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          {onSave && (
            <button
              onClick={() => handleSave()}
              disabled={saving}
              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
            </button>
          )}
          <button
            onClick={() => setRightDrawerOpen((v) => !v)}
            title="Open Question Brief, Inspector & Score"
            className="lg:hidden px-2 py-1 rounded-md bg-violet-600/20 border border-violet-500/40 text-violet-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <PanelRight className="w-3.5 h-3.5" /> {rightExtraTab ? 'Brief' : 'Edit'}
          </button>
          {toolbarExtra}
        </div>
      </div>

      {/* Main 3-column Studio Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left Palette (desktop docked) */}
        <div className="w-[218px] shrink-0 border-r border-[#1E2942] bg-[#0B1120] overflow-y-auto hidden md:block">
          {palette}
        </div>

        {/* Left Palette Slide-over Drawer (compact screens) */}
        {paletteDrawerOpen && (
          <div className="absolute inset-0 z-40 md:hidden flex">
            <div className="w-[240px] h-full bg-[#0B1120] border-r border-[#1E2942] shadow-2xl overflow-y-auto relative">
              <button
                onClick={() => setPaletteDrawerOpen(false)}
                className="absolute top-2 right-2 p-1 rounded bg-[#131C31] text-slate-300 hover:text-white cursor-pointer z-10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              {palette}
            </div>
            <div className="flex-1 bg-black/55 backdrop-blur-[1px]" onClick={() => setPaletteDrawerOpen(false)} />
          </div>
        )}

        {/* Center Canvas + Optional Bottom Drawer */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div ref={wrapperRef} className="flex-1 relative min-h-0">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeDragStart={pushHistory}
              onConnect={onConnect}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeClick={(_, n) => {
                setSelectedNodeId(n.id);
                setSelectedEdgeId(null);
                setRightTab('inspector');
              }}
              onEdgeClick={(_, e) => {
                setSelectedEdgeId(e.id);
                setSelectedNodeId(null);
                setRightTab('inspector');
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
              fitView
              fitViewOptions={{ padding: 0.25 }}
              deleteKeyCode={null}
              snapToGrid
              snapGrid={[16, 16]}
              defaultViewport={{ x: 0, y: 0, zoom: 0.9 }}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#1E2B48" />
              <Controls position="bottom-left" />
              {!hideMiniMap && (
                <MiniMap
                  position="bottom-right"
                  nodeColor={(n) => String((n.data as DiagramNodeData)?.color || '#3B82F6')}
                  maskColor="rgba(7, 11, 20, 0.72)"
                />
              )}
            </ReactFlow>

            {toast && (
              <div className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full text-white text-xs font-medium shadow-xl flex items-center gap-1.5 ${
                toast.tone === 'err' ? 'bg-rose-600/95' : 'bg-emerald-600/95'
              }`}>
                {toast.tone === 'err' ? <X className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                {toast.text}
              </div>
            )}

            {/* Version History Drawer */}
            {showVersions && savedDesign && (
              <div className="absolute top-3 right-3 z-30 w-64 max-h-72 overflow-y-auto rounded-xl bg-[#0F172A] border border-[#1E2942] shadow-2xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-white">Version History</span>
                  <button onClick={() => setShowVersions(false)} className="text-slate-400 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                </div>
                <div className="space-y-1.5">
                  {[...savedDesign.versions].reverse().map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        pushHistory();
                        setNodes(v.nodes);
                        setEdges(v.edges);
                        if (v.viewport) setViewport(v.viewport);
                        showToast(`Restored v${v.version}`);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg bg-[#0B1120] hover:bg-blue-600/15 border border-[#1E2942] text-xs cursor-pointer"
                    >
                      <div className="font-semibold text-blue-300">v{v.version} — {v.label}</div>
                      <div className="text-[10px] text-slate-500">{new Date(v.createdAt).toLocaleString()}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {bottomDrawer}
        </div>

        {/* Right Inspector / Extra Tab (desktop docked) */}
        <div className="w-[276px] shrink-0 border-l border-[#1E2942] bg-[#0B1120] flex flex-col min-h-0 overflow-hidden hidden lg:flex">
          <div className="flex border-b border-[#1E2942] shrink-0">
            <button
              onClick={() => setRightTab('inspector')}
              className={`flex-1 py-2 text-xs font-semibold transition cursor-pointer ${
                rightTab === 'inspector' ? 'text-blue-300 border-b-2 border-blue-500 bg-blue-500/5' : 'text-slate-400 hover:text-white'
              }`}
            >
              Inspector
            </button>
            {rightExtraTab && (
              <button
                onClick={() => setRightTab(rightExtraTab.id)}
                className={`flex-1 py-2 text-xs font-semibold transition cursor-pointer ${
                  rightTab === rightExtraTab.id ? 'text-violet-300 border-b-2 border-violet-500 bg-violet-500/5' : 'text-slate-400 hover:text-white'
                }`}
              >
                {rightExtraTab.label}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {rightTab === 'inspector' ? (
              selectedNode ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white uppercase tracking-wider text-[10px]">Node Properties</span>
                    <button onClick={deleteSelected} className="text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer">
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Label</label>
                    <input
                      value={selectedNode.data.label || ''}
                      onChange={(e) => updateSelectedNodeData({ label: e.target.value })}
                      className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Subtitle / Role</label>
                    <input
                      value={selectedNode.data.subtitle || ''}
                      onChange={(e) => updateSelectedNodeData({ subtitle: e.target.value })}
                      className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  {mode === 'LLD' && (
                    <>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">UML Kind</label>
                        <select
                          value={selectedNode.data.umlKind || 'class'}
                          onChange={(e) => {
                            const k = e.target.value as DiagramNodeData['umlKind'];
                            updateSelectedNodeData({
                              umlKind: k,
                              stereotype: k === 'interface' ? '<<interface>>' : k === 'abstract' ? '<<abstract>>' : k === 'enum' ? '<<enum>>' : undefined,
                            });
                          }}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="class">Class</option>
                          <option value="interface">Interface</option>
                          <option value="abstract">Abstract Class</option>
                          <option value="enum">Enum</option>
                          <option value="object">Object Instance</option>
                          <option value="lifeline">Sequence Lifeline</option>
                          <option value="action">Activity Action</option>
                          <option value="decision">Activity Decision</option>
                          <option value="state">State Machine State</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Attributes (one per line)</label>
                        <textarea
                          rows={3}
                          value={(selectedNode.data.attributes || []).join('\n')}
                          onChange={(e) => updateSelectedNodeData({ attributes: e.target.value.split('\n').filter(Boolean) })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 font-mono text-[11px] text-slate-200 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Constructors (one per line)</label>
                        <textarea
                          rows={2}
                          value={(selectedNode.data.constructors || []).join('\n')}
                          onChange={(e) => updateSelectedNodeData({ constructors: e.target.value.split('\n').filter(Boolean) })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 font-mono text-[11px] text-cyan-300 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Methods (one per line)</label>
                        <textarea
                          rows={4}
                          value={(selectedNode.data.methods || []).join('\n')}
                          onChange={(e) => updateSelectedNodeData({ methods: e.target.value.split('\n').filter(Boolean) })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 font-mono text-[11px] text-blue-200 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </>
                  )}

                  {mode === 'HLD' && (
                    <>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Replicas / Nodes</label>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={Number(selectedNode.data.config?.replicas ?? 2)}
                          onChange={(e) =>
                            updateSelectedNodeData({
                              config: { ...(selectedNode.data.config || {}), replicas: Math.max(1, Number(e.target.value)) },
                            })
                          }
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Notes / Rationale</label>
                        <textarea
                          rows={3}
                          value={selectedNode.data.description || ''}
                          onChange={(e) => updateSelectedNodeData({ description: e.target.value })}
                          placeholder="Why is this component here? Scaling/failover plan..."
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>
              ) : selectedEdge ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white uppercase tracking-wider text-[10px]">Connection Properties</span>
                    <button onClick={deleteSelected} className="text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer">
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Label</label>
                    <input
                      value={selectedEdge.data?.label || ''}
                      onChange={(e) => updateSelectedEdgeData({ label: e.target.value })}
                      className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  {mode === 'HLD' ? (
                    <>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Protocol</label>
                        <select
                          value={selectedEdge.data?.protocol || 'HTTPS'}
                          onChange={(e) => updateSelectedEdgeData({ protocol: e.target.value, label: e.target.value, animated: ['Async', 'Event-driven'].includes(e.target.value) })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        >
                          {PROTOCOLS.map((p) => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                      <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedEdge.data?.animated)}
                          onChange={(e) => updateSelectedEdgeData({ animated: e.target.checked })}
                        />
                        Animate async data flow
                      </label>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">UML Relationship</label>
                        <select
                          value={selectedEdge.data?.relation || 'association'}
                          onChange={(e) => updateSelectedEdgeData({ relation: e.target.value as DiagramEdgeData['relation'], label: e.target.value })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        >
                          {UML_RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Source Card.</label>
                          <input
                            value={selectedEdge.data?.sourceCardinality || ''}
                            onChange={(e) => updateSelectedEdgeData({ sourceCardinality: e.target.value })}
                            placeholder="1"
                            className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1 text-xs text-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Target Card.</label>
                          <input
                            value={selectedEdge.data?.targetCardinality || ''}
                            onChange={(e) => updateSelectedEdgeData({ targetCardinality: e.target.value })}
                            placeholder="*"
                            className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1 text-xs text-white font-mono"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="text-center py-10 px-2">
                  <div className="text-xs font-semibold text-slate-300 mb-1">Select a node or edge</div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Drag items from the left palette onto the canvas. Connect handles to wire relationships. Use <span className="font-mono text-slate-400">Ctrl+Z/Y</span> to undo/redo and <span className="font-mono text-slate-400">Del</span> to remove.
                  </p>
                </div>
              )
            ) : (
              rightExtraTab?.content
            )}
          </div>
        </div>

        {/* Right Slide-over Drawer (compact screens / Antigravity browser pane) */}
        {rightDrawerOpen && (
          <div className="absolute inset-0 z-40 lg:hidden flex justify-end">
            <div className="flex-1 bg-black/55 backdrop-blur-[1px]" onClick={() => setRightDrawerOpen(false)} />
            <div className="w-[320px] max-w-[92vw] h-full bg-[#0B1120] border-l border-[#1E2942] shadow-2xl flex flex-col min-h-0 overflow-hidden">
              <div className="flex items-center border-b border-[#1E2942] shrink-0">
                <button
                  onClick={() => setRightTab('inspector')}
                  className={`flex-1 py-2 text-xs font-semibold transition cursor-pointer ${
                    rightTab === 'inspector' ? 'text-blue-300 border-b-2 border-blue-500 bg-blue-500/5' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Inspector
                </button>
                {rightExtraTab && (
                  <button
                    onClick={() => setRightTab(rightExtraTab.id)}
                    className={`flex-1 py-2 text-xs font-semibold transition cursor-pointer ${
                      rightTab === rightExtraTab.id ? 'text-violet-300 border-b-2 border-violet-500 bg-violet-500/5' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {rightExtraTab.label}
                  </button>
                )}
                <button onClick={() => setRightDrawerOpen(false)} className="px-2.5 text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3">
                {rightTab === 'inspector' ? (
                  selectedNode ? (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white uppercase tracking-wider text-[10px]">Node Properties</span>
                        <button onClick={deleteSelected} className="text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer">
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Label</label>
                        <input
                          value={selectedNode.data.label || ''}
                          onChange={(e) => updateSelectedNodeData({ label: e.target.value })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Subtitle / Role</label>
                        <input
                          value={selectedNode.data.subtitle || ''}
                          onChange={(e) => updateSelectedNodeData({ subtitle: e.target.value })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      {mode === 'LLD' ? (
                        <>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">UML Kind</label>
                            <select
                              value={selectedNode.data.umlKind || 'class'}
                              onChange={(e) => {
                                const k = e.target.value as DiagramNodeData['umlKind'];
                                updateSelectedNodeData({
                                  umlKind: k,
                                  stereotype: k === 'interface' ? '<<interface>>' : k === 'abstract' ? '<<abstract>>' : k === 'enum' ? '<<enum>>' : undefined,
                                });
                              }}
                              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                            >
                              <option value="class">Class</option>
                              <option value="interface">Interface</option>
                              <option value="abstract">Abstract Class</option>
                              <option value="enum">Enum</option>
                              <option value="object">Object Instance</option>
                              <option value="lifeline">Sequence Lifeline</option>
                              <option value="action">Activity Action</option>
                              <option value="decision">Activity Decision</option>
                              <option value="state">State Machine State</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Attributes (one per line)</label>
                            <textarea
                              rows={3}
                              value={(selectedNode.data.attributes || []).join('\n')}
                              onChange={(e) => updateSelectedNodeData({ attributes: e.target.value.split('\n').filter(Boolean) })}
                              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 font-mono text-[11px] text-slate-200"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Constructors (one per line)</label>
                            <textarea
                              rows={2}
                              value={(selectedNode.data.constructors || []).join('\n')}
                              onChange={(e) => updateSelectedNodeData({ constructors: e.target.value.split('\n').filter(Boolean) })}
                              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 font-mono text-[11px] text-cyan-300"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Methods (one per line)</label>
                            <textarea
                              rows={3}
                              value={(selectedNode.data.methods || []).join('\n')}
                              onChange={(e) => updateSelectedNodeData({ methods: e.target.value.split('\n').filter(Boolean) })}
                              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 font-mono text-[11px] text-blue-200"
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Replicas / Nodes</label>
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={Number(selectedNode.data.config?.replicas ?? 2)}
                              onChange={(e) =>
                                updateSelectedNodeData({
                                  config: { ...(selectedNode.data.config || {}), replicas: Math.max(1, Number(e.target.value)) },
                                })
                              }
                              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Notes / Rationale</label>
                            <textarea
                              rows={3}
                              value={selectedNode.data.description || ''}
                              onChange={(e) => updateSelectedNodeData({ description: e.target.value })}
                              className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2 py-1.5 text-xs text-slate-200"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  ) : selectedEdge ? (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white uppercase tracking-wider text-[10px]">Connection Properties</span>
                        <button onClick={deleteSelected} className="text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer">
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Label</label>
                        <input
                          value={selectedEdge.data?.label || ''}
                          onChange={(e) => updateSelectedEdgeData({ label: e.target.value })}
                          className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      {mode === 'HLD' ? (
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Protocol</label>
                          <select
                            value={selectedEdge.data?.protocol || 'HTTPS'}
                            onChange={(e) => updateSelectedEdgeData({ protocol: e.target.value, label: e.target.value, animated: ['Async', 'Event-driven'].includes(e.target.value) })}
                            className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                          >
                            {PROTOCOLS.map((p) => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">UML Relationship</label>
                          <select
                            value={selectedEdge.data?.relation || 'association'}
                            onChange={(e) => updateSelectedEdgeData({ relation: e.target.value as DiagramEdgeData['relation'], label: e.target.value })}
                            className="w-full rounded-lg bg-[#070B14] border border-[#1E2942] px-2.5 py-1.5 text-xs text-white"
                          >
                            {UML_RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                          </select>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-xs text-slate-400">Select a node or edge on the canvas to edit it.</div>
                  )
                ) : (
                  rightExtraTab?.content
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mermaid Code Export Modal */}
      {showMermaid && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#1E2942] bg-[#0D1322] p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-white">Generated Mermaid Diagram</h3>
              <button onClick={() => setShowMermaid(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <pre className="p-3 rounded-xl bg-[#070B14] border border-[#1E2942] font-mono text-xs text-blue-200 overflow-x-auto max-h-80">
              {diagramToMermaid(nodes, edges, mode === 'LLD' ? 'CLASS' : 'ARCHITECTURE')}
            </pre>
            <div className="mt-3 flex justify-end gap-2">
              <button
                onClick={async () => {
                  await navigator.clipboard?.writeText(diagramToMermaid(nodes, edges, mode === 'LLD' ? 'CLASS' : 'ARCHITECTURE'));
                  showToast('Mermaid code copied!');
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
              >
                Copy Mermaid
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function DiagramStudio(props: DiagramStudioProps) {
  return (
    <ReactFlowProvider>
      <DiagramStudioInner {...props} />
    </ReactFlowProvider>
  );
}
