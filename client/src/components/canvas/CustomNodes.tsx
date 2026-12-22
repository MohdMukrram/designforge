import React, { memo } from 'react';
import {
  Handle, Position, NodeProps, EdgeProps, BaseEdge, EdgeLabelRenderer, getSmoothStepPath,
} from '@xyflow/react';
import { DynamicIcon } from '../IconMap';
import { DiagramNodeData, DiagramEdgeData } from '../../types';

// ==================== HLD ARCHITECTURE NODE ====================
export const ArchNode = memo(({ data, selected }: NodeProps) => {
  const d = data as DiagramNodeData;
  const accent = d.color || '#3B82F6';
  const replicas = d.config?.replicas;

  return (
    <div
      className={`group relative min-w-[168px] max-w-[220px] rounded-xl bg-[#0F172A]/95 backdrop-blur border transition-all shadow-lg ${
        d.failed
          ? 'border-rose-500 shadow-rose-500/20'
          : selected
          ? 'border-blue-400 ring-2 ring-blue-500/30 shadow-blue-500/20'
          : 'border-[#233252] hover:border-slate-500'
      }`}
    >
      {/* Accent bar */}
      <div className="h-1 w-full rounded-t-xl" style={{ backgroundColor: d.failed ? '#F43F5C' : accent }} />

      <div className="p-2.5 flex items-start gap-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
          style={{ backgroundColor: `${accent}18`, borderColor: `${accent}44`, color: accent }}
        >
          <DynamicIcon name={d.icon} className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-semibold text-white leading-snug truncate">{d.label}</div>
          <div className="text-[10px] text-slate-400 truncate mt-0.5">{d.subtitle || d.category || 'Component'}</div>
        </div>
      </div>

      {/* Footer metadata */}
      {(replicas !== undefined || d.utilization !== undefined || d.config?.protocol) && (
        <div className="px-2.5 pb-2 pt-0.5 flex items-center justify-between gap-2 text-[10px]">
          {replicas !== undefined && (
            <span className="px-1.5 py-0.5 rounded bg-[#131C31] border border-[#1E2942] text-slate-300 font-mono">
              x{String(replicas)}
            </span>
          )}
          {d.config?.algorithm && (
            <span className="truncate text-slate-400">{String(d.config.algorithm)}</span>
          )}
          {typeof d.utilization === 'number' && (
            <span className={`font-mono font-semibold ${d.utilization > 85 ? 'text-rose-400' : d.utilization > 65 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {d.utilization}%
            </span>
          )}
        </div>
      )}

      {/* Handles on all 4 sides */}
      <Handle type="target" position={Position.Left} id="l-t" />
      <Handle type="source" position={Position.Right} id="r-s" />
      <Handle type="target" position={Position.Top} id="t-t" />
      <Handle type="source" position={Position.Bottom} id="b-s" />
    </div>
  );
});

// ==================== UML CLASS / OBJECT / SEQUENCE / ACTIVITY / STATE NODE ====================
export const UmlNode = memo(({ data, selected }: NodeProps) => {
  const d = data as DiagramNodeData;
  const kind = d.umlKind || 'class';
  const accent = d.color || (kind === 'interface' ? '#8B5CF6' : kind === 'abstract' ? '#0EA5E9' : kind === 'enum' ? '#F59E0B' : '#3B82F6');

  if (kind === 'group') {
    return (
      <div
        className={`w-full h-full min-w-[260px] min-h-[160px] rounded-xl border-2 border-dashed p-3 ${
          selected ? 'border-blue-400 bg-blue-500/5' : 'border-[#2D3F66] bg-[#0B1120]/40'
        }`}
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{d.label || 'Group / Boundary'}</div>
      </div>
    );
  }

  if (kind === 'start') {
    return (
      <div className={`w-10 h-10 rounded-full bg-emerald-500 border-4 ${selected ? 'border-white' : 'border-emerald-300/50'} shadow-lg shadow-emerald-500/30`}>
        <Handle type="source" position={Position.Bottom} id="b-s" />
        <Handle type="source" position={Position.Right} id="r-s" />
      </div>
    );
  }

  if (kind === 'end') {
    return (
      <div className={`w-10 h-10 rounded-full border-4 flex items-center justify-center ${selected ? 'border-white' : 'border-rose-400'} bg-[#070B14]`}>
        <div className="w-5 h-5 rounded-full bg-rose-500" />
        <Handle type="target" position={Position.Top} id="t-t" />
        <Handle type="target" position={Position.Left} id="l-t" />
      </div>
    );
  }

  if (kind === 'decision') {
    return (
      <div className="relative flex items-center justify-center w-28 h-24">
        <div
          className={`w-20 h-20 rotate-45 rounded-md border-2 bg-[#0F172A] shadow-lg ${
            selected ? 'border-blue-400' : 'border-amber-400/80'
          }`}
        />
        <div className="absolute text-[10px] font-semibold text-amber-200 text-center px-1 leading-tight max-w-[90px]">{d.label}</div>
        <Handle type="target" position={Position.Top} id="t-t" />
        <Handle type="source" position={Position.Bottom} id="b-s" />
        <Handle type="source" position={Position.Right} id="r-s" />
        <Handle type="target" position={Position.Left} id="l-t" />
      </div>
    );
  }

  if (kind === 'lifeline') {
    return (
      <div className="flex flex-col items-center min-w-[130px]">
        <div className={`w-full px-3 py-2 rounded-lg border-2 text-center bg-[#0F172A] shadow-md ${selected ? 'border-blue-400' : 'border-violet-500/70'}`}>
          <div className="text-[10px] text-violet-300 font-mono">{d.stereotype || '<<actor>>'}</div>
          <div className="text-xs font-bold text-white">{d.label}</div>
        </div>
        <div className="w-0.5 h-44 border-l-2 border-dashed border-slate-600/80" />
        <Handle type="target" position={Position.Left} id="l-t" />
        <Handle type="source" position={Position.Right} id="r-s" />
        <Handle type="target" position={Position.Top} id="t-t" />
        <Handle type="source" position={Position.Bottom} id="b-s" />
      </div>
    );
  }

  if (kind === 'state' || kind === 'action') {
    return (
      <div
        className={`min-w-[150px] px-4 py-2.5 ${kind === 'state' ? 'rounded-2xl' : 'rounded-lg'} border-2 bg-[#0F172A] shadow-lg ${
          selected ? 'border-blue-400 ring-2 ring-blue-500/20' : 'border-sky-500/60'
        }`}
      >
        <div className="text-[10px] uppercase tracking-wider text-sky-400 font-semibold">{kind === 'state' ? 'State' : 'Action'}</div>
        <div className="text-xs font-bold text-white mt-0.5">{d.label}</div>
        {d.subtitle && <div className="text-[10px] text-slate-400 mt-1">{d.subtitle}</div>}
        <Handle type="target" position={Position.Top} id="t-t" />
        <Handle type="source" position={Position.Bottom} id="b-s" />
        <Handle type="target" position={Position.Left} id="l-t" />
        <Handle type="source" position={Position.Right} id="r-s" />
      </div>
    );
  }

  // Standard UML Class / Interface / Abstract / Enum / Object
  const attributes = d.attributes || [];
  const constructors = d.constructors || [];
  const methods = d.methods || [];

  return (
    <div
      className={`min-w-[205px] max-w-[280px] rounded-xl overflow-hidden border bg-[#0D1426] shadow-xl transition ${
        selected ? 'border-blue-400 ring-2 ring-blue-500/30' : 'border-[#263659]'
      }`}
    >
      {/* Header */}
      <div className="px-3 py-2 text-center border-b border-[#263659]" style={{ backgroundColor: `${accent}22` }}>
        {(d.stereotype || kind !== 'class') && (
          <div className="text-[10px] font-mono tracking-wide" style={{ color: accent }}>
            {d.stereotype || `<<${kind}>>`}
          </div>
        )}
        <div className={`text-xs font-bold text-white ${kind === 'abstract' ? 'italic' : ''} ${kind === 'object' ? 'underline' : ''}`}>
          {d.label}
        </div>
      </div>

      {/* Attributes */}
      <div className="px-3 py-2 border-b border-[#1E2942] min-h-[26px]">
        {attributes.length === 0 ? (
          <div className="text-[10px] italic text-slate-500">no attributes</div>
        ) : (
          <div className="space-y-0.5 font-mono text-[10.5px] text-slate-300">
            {attributes.map((a, i) => (
              <div key={i} className="truncate">{a}</div>
            ))}
          </div>
        )}
      </div>

      {/* Constructors (if any) */}
      {constructors.length > 0 && (
        <div className="px-3 py-1.5 border-b border-[#1E2942] bg-[#0B1120]/60">
          <div className="space-y-0.5 font-mono text-[10px] text-cyan-300/90">
            {constructors.map((c, i) => (
              <div key={i} className="truncate">+ {c}</div>
            ))}
          </div>
        </div>
      )}

      {/* Methods */}
      <div className="px-3 py-2 min-h-[26px]">
        {methods.length === 0 ? (
          <div className="text-[10px] italic text-slate-500">no methods</div>
        ) : (
          <div className="space-y-0.5 font-mono text-[10.5px] text-blue-200/95">
            {methods.map((m, i) => (
              <div key={i} className="truncate">{m}</div>
            ))}
          </div>
        )}
      </div>

      <Handle type="target" position={Position.Top} id="t-t" />
      <Handle type="source" position={Position.Bottom} id="b-s" />
      <Handle type="target" position={Position.Left} id="l-t" />
      <Handle type="source" position={Position.Right} id="r-s" />
    </div>
  );
});

// ==================== CUSTOM HLD EDGE ====================
export function ArchEdge({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected,
}: EdgeProps) {
  const d = (data || {}) as DiagramEdgeData;
  const [edgePath, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const proto = d.protocol || d.label || 'HTTPS';
  const isAsync = ['async', 'event-driven', 'kafka', 'queue', 'messaging'].some((k) => proto.toLowerCase().includes(k));
  const strokeColor = selected ? '#38BDF8' : isAsync ? '#F59E0B' : proto.toLowerCase().includes('db') || proto.toLowerCase().includes('database') ? '#10B981' : '#64748B';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.6 : 1.8,
          strokeDasharray: isAsync ? '6 4' : undefined,
        }}
        markerEnd={`url(#arrow-${isAsync ? 'amber' : 'blue'})`}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
            zIndex: 20,
          }}
          className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-medium border shadow-sm transition cursor-pointer ${
            selected
              ? 'bg-blue-600 text-white border-blue-400'
              : 'bg-[#0B1120]/95 text-slate-300 border-[#263659] hover:border-blue-400'
          }`}
        >
          {d.label || proto}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

// ==================== CUSTOM UML EDGE ====================
export function UmlEdge({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected,
}: EdgeProps) {
  const d = (data || {}) as DiagramEdgeData;
  const [edgePath, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const rel = d.relation || 'association';
  const dashed = rel === 'implementation' || rel === 'dependency' || rel === 'return';
  const strokeColor = selected
    ? '#60A5FA'
    : rel === 'inheritance' || rel === 'implementation'
    ? '#A78BFA'
    : rel === 'composition'
    ? '#38BDF8'
    : rel === 'aggregation'
    ? '#34D399'
    : '#64748B';

  const markerId =
    rel === 'inheritance' || rel === 'implementation'
      ? 'uml-triangle'
      : rel === 'composition'
      ? 'uml-comp'
      : rel === 'aggregation'
      ? 'uml-agg'
      : 'arrow-blue';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.6 : 1.9,
          strokeDasharray: dashed ? '5 4' : undefined,
        }}
        markerEnd={`url(#${markerId})`}
      />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
            zIndex: 20,
          }}
          className="px-1.5 py-0.5 rounded bg-[#0B1120]/95 border border-[#263659] text-[9.5px] font-mono text-slate-300 shadow"
        >
          {d.sourceCardinality ? `${d.sourceCardinality} ` : ''}
          {d.label || rel}
          {d.targetCardinality ? ` ${d.targetCardinality}` : ''}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export const nodeTypes = {
  archNode: ArchNode,
  umlNode: UmlNode,
};

export const edgeTypes = {
  archEdge: ArchEdge,
  umlEdge: UmlEdge,
};

export function DiagramSvgDefs() {
  return (
    <svg style={{ position: 'absolute', width: 0, height: 0 }}>
      <defs>
        <marker id="arrow-blue" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#64748B" />
        </marker>
        <marker id="arrow-amber" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="#F59E0B" />
        </marker>
        <marker id="uml-triangle" markerWidth="14" markerHeight="14" refX="11" refY="7" orient="auto">
          <path d="M 1 1 L 12 7 L 1 13 z" fill="#070B14" stroke="#A78BFA" strokeWidth="1.5" />
        </marker>
        <marker id="uml-comp" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto">
          <path d="M 1 7 L 6.5 2 L 12 7 L 6.5 12 z" fill="#38BDF8" stroke="#38BDF8" strokeWidth="1" />
        </marker>
        <marker id="uml-agg" markerWidth="14" markerHeight="14" refX="12" refY="7" orient="auto">
          <path d="M 1 7 L 6.5 2 L 12 7 L 6.5 12 z" fill="#070B14" stroke="#34D399" strokeWidth="1.5" />
        </marker>
      </defs>
    </svg>
  );
}
