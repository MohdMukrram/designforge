import { toPng, toSvg } from 'html-to-image';

export async function exportElementToPng(element: HTMLElement, filename = 'designforge-diagram.png'): Promise<void> {
  const dataUrl = await toPng(element, {
    backgroundColor: '#070B14',
    pixelRatio: 2,
    filter: (node) => {
      if (!(node instanceof HTMLElement)) return true;
      return !node.classList.contains('react-flow__controls') && !node.classList.contains('react-flow__minimap') && !node.dataset.exportIgnore;
    },
  });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

export async function exportElementToSvg(element: HTMLElement, filename = 'designforge-diagram.svg'): Promise<void> {
  const dataUrl = await toSvg(element, {
    backgroundColor: '#070B14',
    filter: (node) => {
      if (!(node instanceof HTMLElement)) return true;
      return !node.classList.contains('react-flow__controls') && !node.classList.contains('react-flow__minimap') && !node.dataset.exportIgnore;
    },
  });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

export function exportJson(payload: unknown, filename = 'designforge-diagram.json'): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function diagramToMermaid(nodes: any[], edges: any[], mode: 'CLASS' | 'ARCHITECTURE'): string {
  if (mode === 'CLASS') {
    const lines = ['classDiagram'];
    for (const n of nodes) {
      const safeId = String(n.data?.label || n.id).replace(/[^a-zA-Z0-9_]/g, '_');
      lines.push(`  class ${safeId} {`);
      if (n.data?.umlKind === 'interface') lines.push('    <<interface>>');
      if (n.data?.umlKind === 'abstract') lines.push('    <<abstract>>');
      if (n.data?.umlKind === 'enum') lines.push('    <<enumeration>>');
      for (const a of n.data?.attributes || []) lines.push(`    ${a}`);
      for (const m of n.data?.methods || []) lines.push(`    ${m}`);
      lines.push('  }');
    }
    const labelMap = new Map(nodes.map((n) => [n.id, String(n.data?.label || n.id).replace(/[^a-zA-Z0-9_]/g, '_')]));
    for (const e of edges) {
      const s = labelMap.get(e.source) || e.source;
      const t = labelMap.get(e.target) || e.target;
      const rel = e.data?.relation || 'association';
      const arrow =
        rel === 'inheritance' ? '--|>' :
        rel === 'implementation' ? '..|>' :
        rel === 'composition' ? '*--' :
        rel === 'aggregation' ? 'o--' :
        rel === 'dependency' ? '..>' : '-->';
      lines.push(`  ${s} ${arrow} ${t} : ${e.data?.label || rel}`);
    }
    return lines.join('\n');
  }

  const lines = ['flowchart LR'];
  for (const n of nodes) {
    const safeId = n.id.replace(/[^a-zA-Z0-9_]/g, '_');
    const lbl = String(n.data?.label || n.id).replace(/"/g, "'");
    lines.push(`  ${safeId}["${lbl}"]`);
  }
  for (const e of edges) {
    const s = e.source.replace(/[^a-zA-Z0-9_]/g, '_');
    const t = e.target.replace(/[^a-zA-Z0-9_]/g, '_');
    const proto = String(e.data?.protocol || e.label || 'HTTP').replace(/"/g, "'");
    lines.push(`  ${s} -->|"${proto}"| ${t}`);
  }
  return lines.join('\n');
}
