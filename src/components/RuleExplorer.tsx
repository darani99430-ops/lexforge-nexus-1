import { useMemo, useState, useEffect, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { Panel, Button, Badge, EmptyState } from './ui';
import type { NodeKind, GraphNode, GraphEdge, RelationshipType } from '../types';
import { RELATIONSHIP_META, EVIDENCE_STATUSES } from '../types';
import { List, Network, X, AlertTriangle, ShieldCheck, CircleDot, FileText } from 'lucide-react';

const NODE_COLORS: Record<NodeKind, string> = {
  requirement: '#70D6C3',
  source: '#A8B5C9',
  jurisdiction: '#E8B86D',
  component: '#9BE3D6',
  conflict: '#E47777',
  mitigation: '#3FA995',
};

const NODE_LABELS: Record<NodeKind, string> = {
  requirement: 'Requirement',
  source: 'Source document',
  jurisdiction: 'Jurisdiction',
  component: 'Product component',
  conflict: 'Potential conflict',
  mitigation: 'Architecture mitigation',
};

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
}

function layout(
  nodes: GraphNode[],
  edges: GraphEdge[],
  width: number,
  height: number
): PositionedNode[] {
  // deterministic layout: group by kind into horizontal bands
  const bandOrder: NodeKind[] = ['jurisdiction', 'source', 'requirement', 'conflict', 'mitigation', 'component'];
  const bands = new Map<NodeKind, GraphNode[]>();
  for (const k of bandOrder) bands.set(k, []);
  for (const n of nodes) bands.get(n.kind)?.push(n);

  const result: PositionedNode[] = [];
  const kinds = bandOrder.filter((k) => (bands.get(k)?.length ?? 0) > 0);
  kinds.forEach((k, bandIdx) => {
    const list = bands.get(k)!;
    const y = kinds.length === 1 ? height / 2 : (bandIdx / (kinds.length - 1)) * (height - 80) + 40;
    list.forEach((n, i) => {
      const x = list.length === 1 ? width / 2 : ((i + 0.5) / list.length) * width;
      result.push({ ...n, x, y });
    });
  });
  return result;
}

export function RuleExplorer() {
  const { investigation, sources, requirements, conflicts, decisions, edges, analysisRun, jurisdictionName, sourceById, requirementById, conflictById, componentById, setWorkspace } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<'graph' | 'list'>('graph');
  const [jFilter, setJFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [unresolvedOnly, setUnresolvedOnly] = useState(false);
  const [runClicks, setRunClicks] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);

  // build graph nodes from state
  const nodes: GraphNode[] = useMemo(() => {
    if (!investigation) return [];
    const out: GraphNode[] = [];
    for (const j of investigation.jurisdictions) {
      out.push({ id: j, kind: 'jurisdiction', label: j });
    }
    for (const r of requirements) {
      out.push({ id: r.id, kind: 'requirement', label: r.label, meta: jurisdictionName(r.jurisdiction) });
    }
    for (const s of sources) {
      out.push({ id: s.id, kind: 'source', label: s.title, meta: s.jurisdiction });
    }
    for (const c of conflicts) {
      out.push({ id: c.id, kind: 'conflict', label: `Conflict ${c.id}`, meta: c.classification });
    }
    for (const d of decisions) {
      out.push({ id: d.id, kind: 'mitigation', label: d.title, meta: d.status });
    }
    // components referenced by conflicts
    const compIds = new Set(conflicts.flatMap((c) => c.affectedComponents));
    for (const id of compIds) {
      const c = componentById(id);
      if (c) out.push({ id: c.id, kind: 'component', label: c.name, meta: c.description });
    }
    return out;
  }, [investigation, requirements, sources, conflicts, decisions, componentById, jurisdictionName]);

  const filtered = useMemo(() => {
    let ns = nodes;
    let es = edges;
    if (jFilter) {
      const allowed = new Set<string>();
      // jurisdictions matching
      for (const n of ns) if (n.kind === 'jurisdiction' && n.id === jFilter) allowed.add(n.id);
      // requirements + sources in that jurisdiction
      for (const r of requirements) if (r.jurisdiction === jFilter) { allowed.add(r.id); for (const sid of r.sourceIds) allowed.add(sid); }
      for (const s of sources) if (s.jurisdiction === jFilter) allowed.add(s.id);
      // conflicts touching allowed requirements
      for (const c of conflicts) {
        if (allowed.has(c.reqA) || allowed.has(c.reqB)) {
          allowed.add(c.id);
          allowed.add(c.reqA);
          allowed.add(c.reqB);
        }
      }
      // mitigations addressing those conflicts
      for (const d of decisions) if (d.relatedConflictIds.some((cid) => allowed.has(cid))) allowed.add(d.id);
      // components of those conflicts
      for (const c of conflicts) if (allowed.has(c.id)) c.affectedComponents.forEach((id) => allowed.add(id));
      ns = ns.filter((n) => allowed.has(n.id));
      es = es.filter((e) => allowed.has(e.source) && allowed.has(e.target));
    }
    if (typeFilter) {
      ns = ns.filter((n) => n.kind === typeFilter);
      const ids = new Set(ns.map((n) => n.id));
      es = es.filter((e) => ids.has(e.source) && ids.has(e.target));
    }
    if (unresolvedOnly) {
      const unresolvedIds = new Set(conflicts.filter((c) => c.classification !== 'no-conflict-established').map((c) => c.id));
      es = es.filter((e) => e.type === 'potentially-conflicts-with' || unresolvedIds.has(e.source) || unresolvedIds.has(e.target) || e.resolved !== true);
      const connected = new Set<string>();
      es.forEach((e) => { connected.add(e.source); connected.add(e.target); });
      ns = ns.filter((n) => n.kind === 'jurisdiction' || connected.has(n.id));
    }
    return { nodes: ns, edges: es };
  }, [nodes, edges, jFilter, typeFilter, unresolvedOnly, requirements, sources, conflicts, decisions]);

  const selectedNode = filtered.nodes.find((n) => n.id === selected) ?? null;

  useEffect(() => {
    if (selected && !filtered.nodes.some((n) => n.id === selected)) setSelected(null);
  }, [filtered, selected]);

  const W = 1100;
  const H = 560;
  const positioned = useMemo(
    () => layout(filtered.nodes, filtered.edges, W - 160, H - 80),
    [filtered]
  );
  const posMap = useMemo(() => {
    const m = new Map<string, PositionedNode>();
    positioned.forEach((p) => m.set(p.id, p));
    return m;
  }, [positioned]);

  if (!investigation) {
    return (
      <EmptyState
        title="No investigation configured"
        description="Set up an investigation first, then the rule explorer will map requirements, sources, and conflicts."
        action={<Button onClick={() => setWorkspace('setup')}>Go to Setup</Button>}
      />
    );
  }

  const runAnalysis = () => {
    // force re-derive
    setRunClicks((c) => c + 1);
    // trigger re-run via context
    // runInvestigationAnalysis is exposed but we call it indirectly through loadDemo path
    // Here, call it explicitly:
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
  };

  const nodeSize = (kind: NodeKind) => (kind === 'jurisdiction' ? 26 : kind === 'conflict' ? 20 : 16);

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Rule Explorer</h1>
          <p className="mt-1 text-sm text-ink-dim">
            Select a node to inspect it. Lines show how jurisdictions, requirements, evidence, conflicts, and mitigations relate.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setView(view === 'graph' ? 'list' : 'graph')}>
            {view === 'graph' ? <List size={14} /> : <Network size={14} />}
            {view === 'graph' ? 'List view' : 'Graph view'}
          </Button>
        </div>
      </div>

      {/* filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select value={jFilter} onChange={(e) => setJFilter(e.target.value)} className="!w-auto min-w-[180px]" aria-label="Filter by jurisdiction">
          <option value="">All jurisdictions</option>
          {investigation.jurisdictions.map((j) => (
            <option key={j} value={j}>{j}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="!w-auto min-w-[180px]" aria-label="Filter by node type">
          <option value="">All node types</option>
          {Object.entries(NODE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-ink-dim">
          <input
            type="checkbox"
            checked={unresolvedOnly}
            onChange={(e) => setUnresolvedOnly(e.target.checked)}
            className="h-4 w-4 rounded border-navy-500 bg-navy-800"
          />
          Only unresolved relationships
        </label>
        <span className="mono text-xs text-ink-faint">{filtered.nodes.length} nodes · {filtered.edges.length} links</span>
      </div>

      {/* legend */}
      <div className="flex flex-wrap gap-4 text-xs text-ink-dim">
        {Object.entries(NODE_LABELS).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: NODE_COLORS[k as NodeKind] }} />
            {v}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-px w-4" style={{ backgroundColor: RELATIONSHIP_META['potentially-conflicts-with'].color }} /> Tension
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-px w-4" style={{ backgroundColor: RELATIONSHIP_META['supports'].color }} /> Supported
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-px w-4" style={{ backgroundColor: RELATIONSHIP_META['mitigated-by'].color }} /> Resolved decision
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        {/* canvas */}
        <Panel className="overflow-hidden p-0">
          {view === 'graph' ? (
            filtered.nodes.length === 0 ? (
              <div className="flex h-[560px] items-center justify-center text-sm text-ink-faint">
                No nodes match the current filters.
              </div>
            ) : (
              <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-[560px] w-full" role="img" aria-label="Regulatory requirement relationship graph">
                {/* edges */}
                {filtered.edges.map((e) => {
                  const a = posMap.get(e.source);
                  const b = posMap.get(e.target);
                  if (!a || !b) return null;
                  const color = RELATIONSHIP_META[e.type].color;
                  const dashed = e.type === 'potentially-conflicts-with' && !e.resolved;
                  const mx = (a.x + b.x) / 2;
                  const my = (a.y + b.y) / 2 - 30;
                  return (
                    <g key={e.id}>
                      <path
                        d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={e.type === 'potentially-conflicts-with' ? 2 : 1.25}
                        strokeDasharray={dashed ? '5,4' : undefined}
                        opacity={e.type === 'potentially-conflicts-with' ? 0.85 : 0.4}
                      />
                      {e.type === 'potentially-conflicts-with' && (
                        <text x={mx} y={my - 4} textAnchor="middle" className="mono" fill={color} fontSize={9}>
                          tension
                        </text>
                      )}
                    </g>
                  );
                })}
                {/* nodes */}
                {positioned.map((n) => {
                  const isSel = selected === n.id;
                  const size = nodeSize(n.kind);
                  return (
                    <g
                      key={n.id}
                      onClick={() => setSelected(n.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelected(n.id); }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${NODE_LABELS[n.kind]}: ${n.label}`}
                      className="cursor-pointer"
                    >
                      {isSel && (
                        <circle cx={n.x} cy={n.y} r={size + 7} fill="none" stroke="#F4F6FA" strokeWidth={1.5} strokeDasharray="3,3" />
                      )}
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={size}
                        fill={isSel ? NODE_COLORS[n.kind] : '#1D2939'}
                        stroke={NODE_COLORS[n.kind]}
                        strokeWidth={2}
                      />
                      <text
                        x={n.x}
                        y={n.y + size + 14}
                        textAnchor="middle"
                        fill={isSel ? '#F4F6FA' : '#A8B5C9'}
                        fontSize={10.5}
                        className="mono"
                      >
                        {n.label.length > 34 ? n.label.slice(0, 33) + '…' : n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )
          ) : (
            <RelationshipList
              nodes={filtered.nodes}
              edges={filtered.edges}
              selected={selected}
              onSelect={setSelected}
            />
          )}
        </Panel>

        {/* detail panel */}
        <Panel className="max-h-[640px] overflow-y-auto p-5">
          <NodeDetail nodeId={selectedNode?.id ?? null} />
        </Panel>
      </div>

      {runClicks > 0 && <p className="mono text-xs text-ink-faint">Graph refreshed.</p>}
    </div>
  );
}

function RelationshipList({
  nodes,
  edges,
  selected,
  onSelect,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const grouped = useMemo(() => {
    const m = new Map<NodeKind, GraphNode[]>();
    for (const n of nodes) m.set(n.kind, [...(m.get(n.kind) ?? []), n]);
    return m;
  }, [nodes]);

  return (
    <div className="max-h-[560px] overflow-y-auto p-5">
      <p className="label-xs mb-3">Node list (accessible alternative)</p>
      {[...grouped.entries()].map(([kind, list]) => (
        <div key={kind} className="mb-4">
          <p className="mono mb-1.5 text-xs font-semibold" style={{ color: NODE_COLORS[kind] }}>
            {NODE_LABELS[kind]} ({list.length})
          </p>
          <ul className="space-y-1">
            {list.map((n) => {
              const rels = edges.filter((e) => e.source === n.id || e.target === n.id);
              return (
                <li key={n.id}>
                  <button
                    onClick={() => onSelect(n.id)}
                    className={`w-full rounded px-3 py-2 text-left text-sm transition-colors ${
                      selected === n.id ? 'bg-navy-600 text-ink' : 'text-ink-dim hover:bg-navy-600/60 hover:text-ink'
                    }`}
                  >
                    <span className="font-medium">{n.label}</span>
                    <span className="mono ml-2 text-xs text-ink-faint">{rels.length} link(s)</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function NodeDetail({ nodeId }: { nodeId: string | null }) {
  const {
    requirementById,
    sourceById,
    conflictById,
    componentById,
    decisions,
    edges,
    jurisdictionName,
  } = useApp();

  if (!nodeId) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-16 text-center">
        <CircleDot size={24} className="mb-3 text-ink-faint" />
        <p className="text-sm text-ink-dim">Select a node to see its details, evidence, and relationships.</p>
      </div>
    );
  }

  const node = edges.length >= 0 ? nodeId : nodeId;
  // determine what kind it is by probing
  const req = requirementById(nodeId);
  const src = sourceById(nodeId);
  const conflict = conflictById(nodeId);
  const comp = componentById(nodeId);
  const adr = decisions.find((d) => d.id === nodeId);

  const outgoing = edges.filter((e) => e.source === nodeId);
  const incoming = edges.filter((e) => e.target === nodeId);

  return (
    <div>
      {req && (
        <div>
          <p className="label-xs mb-2 flex items-center gap-1.5">
            <ShieldCheck size={12} className="text-teal" /> Requirement
          </p>
          <h3 className="font-display text-base font-semibold text-ink">{req.label}</h3>
          <p className="mono mt-1 text-xs text-ink-dim">
            {req.id} · {jurisdictionName(req.jurisdiction)} · {req.kind}
          </p>
          <div className="mt-3">
            <Badge tone={req.confidence === 'evidence-backed' ? 'teal' : 'amber'}>
              {req.confidence === 'evidence-backed' ? 'Evidence-backed' : EVIDENCE_STATUSES['verification-required'].label}
            </Badge>
          </div>
          <p className="mt-3 text-sm text-ink-dim">{req.description}</p>
          {req.sourceIds.length > 0 ? (
            <div className="mt-4 space-y-3">
              <p className="label-xs">Supplied excerpt(s)</p>
              {req.sourceIds.map((sid) => {
                const s = sourceById(sid);
                if (!s) return null;
                return (
                  <div key={sid} className="rounded border border-navy-500 bg-navy-800 p-3">
                    <p className="mono text-xs text-ink-dim">
                      {s.title}
                      {s.sectionId ? ` · ${s.sectionId}` : ''}
                    </p>
                    <blockquote className="mt-2 border-l-2 border-teal/50 pl-3 text-xs italic text-ink">“{s.exactText}”</blockquote>
                    <Badge tone={EVIDENCE_STATUSES[s.status].tone}>{EVIDENCE_STATUSES[s.status].label}</Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded border border-coral/30 bg-coral/5 p-3 text-xs text-coral">
              {EVIDENCE_STATUSES['evidence-unavailable'].label} — no excerpt was supplied for this requirement.
            </p>
          )}
        </div>
      )}

      {!req && src && (
        <div>
          <p className="label-xs mb-2 flex items-center gap-1.5">
            <FileText size={12} /> Source document
          </p>
          <h3 className="font-display text-base font-semibold text-ink">{src.title}</h3>
          <p className="mono mt-1 text-xs text-ink-dim">{src.id} · {src.jurisdiction} · {src.sourceType}{src.sectionId ? ` · ${src.sectionId}` : ''}</p>
          <div className="mt-3">
            <Badge tone={EVIDENCE_STATUSES[src.status].tone}>{EVIDENCE_STATUSES[src.status].label}</Badge>
          </div>
          <blockquote className="mt-4 border-l-2 border-teal/50 bg-navy-800 p-3 text-sm italic text-ink">“{src.exactText}”</blockquote>
          {src.notes && <p className="mt-3 text-xs text-ink-faint">{src.notes}</p>}
        </div>
      )}

      {!req && !src && conflict && (
        <div>
          <p className="label-xs mb-2 flex items-center gap-1.5">
            <AlertTriangle size={12} className="text-coral" /> Potential conflict
          </p>
          <h3 className="font-display text-base font-semibold text-ink">Conflict {conflict.id}</h3>
          <p className="mono mt-1 text-xs text-ink-dim">{conflict.id} · {conflict.classification.replace(/-/g, ' ')}</p>
          <div className="mt-3">
            <Badge tone={conflict.classification === 'potential-regulatory-tension' ? 'amber' : 'dim'}>
              {conflict.classification.replace(/-/g, ' ')}
            </Badge>
          </div>
          <p className="mt-3 text-sm text-ink-dim">{conflict.whyMightInteract}</p>
          <div className="mt-4 space-y-2">
            <p className="label-xs">Requirements involved</p>
            {[conflict.reqA, conflict.reqB].map((rid) => {
              const r = requirementById(rid);
              return r ? (
                <div key={rid} className="rounded border border-navy-500 bg-navy-800 p-3">
                  <p className="text-sm font-medium text-ink">{r.label}</p>
                  <p className="mono mt-0.5 text-xs text-ink-faint">{jurisdictionName(r.jurisdiction)}</p>
                  {r.sourceIds.length > 0 ? (
                    r.sourceIds.map((sid) => {
                      const s = sourceById(sid);
                      return s ? (
                        <blockquote key={sid} className="mt-2 border-l-2 border-amber/50 pl-3 text-xs italic text-ink-dim">“{s.exactText}”</blockquote>
                      ) : null;
                    })
                  ) : (
                    <p className="mt-1.5 text-xs text-coral">{EVIDENCE_STATUSES['evidence-unavailable'].label}</p>
                  )}
                </div>
              ) : null;
            })}
          </div>
          <p className="mt-4 text-sm text-ink-dim"><span className="font-medium text-ink">Affected components:</span> {conflict.affectedComponents.map((id) => componentById(id)?.name ?? id).join(', ')}</p>
        </div>
      )}

      {!req && !src && !conflict && comp && (
        <div>
          <p className="label-xs mb-2">Product component</p>
          <h3 className="font-display text-base font-semibold text-ink">{comp.name}</h3>
          <p className="mt-2 text-sm text-ink-dim">{comp.description}</p>
        </div>
      )}

      {!req && !src && !conflict && !comp && adr && (
        <div>
          <p className="label-xs mb-2">Architecture mitigation</p>
          <h3 className="font-display text-base font-semibold text-ink">{adr.title}</h3>
          <p className="mono mt-1 text-xs text-ink-dim">{adr.id} · {adr.status}</p>
          <div className="mt-3">
            <Badge tone={adr.status === 'Accepted' ? 'teal' : adr.status === 'Needs Review' ? 'amber' : 'dim'}>{adr.status}</Badge>
          </div>
          <p className="mt-3 text-sm text-ink-dim">
            Selected approach: {adr.options.find((o) => o.id === adr.selectedOptionId)?.name ?? 'None selected'}
          </p>
          <p className="mt-3 text-xs text-ink-faint">Addresses conflicts: {adr.relatedConflictIds.join(', ')}</p>
        </div>
      )}

      {!req && !src && !conflict && !comp && !adr && (
        <div>
          <p className="label-xs mb-2">Jurisdiction</p>
          <h3 className="font-display text-base font-semibold text-ink">{nodeId}</h3>
          <p className="mt-2 text-sm text-ink-dim">Operating jurisdiction supplied during investigation setup.</p>
        </div>
      )}

      {/* relationships */}
      {(outgoing.length > 0 || incoming.length > 0) && (
        <div className="mt-5 border-t border-navy-500 pt-4">
          <p className="label-xs mb-2">Relationships</p>
          <ul className="space-y-1.5">
            {outgoing.map((e) => (
              <li key={e.id} className="mono text-xs text-ink-dim">
                → {RELATIONSHIP_META[e.type].label}
                {e.resolved ? ' (resolved)' : ''}
              </li>
            ))}
            {incoming.map((e) => (
              <li key={e.id} className="mono text-xs text-ink-dim">
                ← {RELATIONSHIP_META[e.type].label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
