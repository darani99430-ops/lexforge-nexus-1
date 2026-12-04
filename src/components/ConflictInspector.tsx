import { useState, useMemo } from 'react';
import { useApp } from '../state/AppContext';
import { Panel, Button, Badge, EmptyState } from './ui';
import type { ConflictClassification } from '../types';
import { CONFLICT_CLASSIFICATION_META, EVIDENCE_STATUSES } from '../types';
import { AlertTriangle, ChevronDown, ChevronRight, CircleDot } from 'lucide-react';

const CLASS_TONE = {
  'evidence-supported-incompatibility': 'coral',
  'potential-regulatory-tension': 'amber',
  'unverified-hypothesis': 'dim',
  'no-conflict-established': 'teal',
} as const;

export function ConflictInspector() {
  const { investigation, conflicts, requirements, sources, jurisdictionName, sourceById, requirementById, componentById, setWorkspace } = useApp();
  const [expanded, setExpanded] = useState<string | null>(conflicts[0]?.id ?? null);

  const grouped = useMemo(() => {
    const m = new Map<ConflictClassification, typeof conflicts>();
    for (const c of conflicts) m.set(c.classification, [...(m.get(c.classification) ?? []), c]);
    return m;
  }, [conflicts]);

  if (!investigation) {
    return (
      <EmptyState
        title="No investigation configured"
        description="Run an investigation first — the conflict inspector will populate from supplied evidence."
        action={<Button onClick={() => setWorkspace('setup')}>Go to Setup</Button>}
      />
    );
  }

  if (conflicts.length === 0) {
    return (
      <EmptyState
        title="No conflict analysis yet"
        description="Once requirements and evidence are in place, a deterministic analysis will surface potential tensions between requirement pairs."
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Conflict Investigation</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-dim">
            Deterministic pattern analysis over your supplied evidence. This is not legal research — classifications
            describe what the supplied excerpts do or do not establish, nothing more.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setWorkspace('architecture')}>
          Continue to Architecture Decisions
        </Button>
      </div>

      {/* classification legend */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(CONFLICT_CLASSIFICATION_META).map(([k, v]) => {
          const count = conflicts.filter((c) => c.classification === k).length;
          return (
            <Badge key={k} tone={v.tone}>
              {v.label} ({count})
            </Badge>
          );
        })}
      </div>

      {[...grouped.entries()].map(([classification, list]) => (
        <div key={classification} className="space-y-3">
          <p className="label-xs">{CONFLICT_CLASSIFICATION_META[classification].label}</p>
          {list.map((c) => {
            const rA = requirementById(c.reqA);
            const rB = requirementById(c.reqB);
            const isOpen = expanded === c.id;
            const allSourceIds = [...(rA?.sourceIds ?? []), ...(rB?.sourceIds ?? [])];
            const hasAnyEvidence = allSourceIds.length > 0;
            return (
              <Panel key={c.id} className="overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : c.id)}
                  className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-navy-600/40"
                  aria-expanded={isOpen}
                >
                  {isOpen ? <ChevronDown size={16} className="text-ink-faint" /> : <ChevronRight size={16} className="text-ink-faint" />}
                  <span className="mono text-xs text-ink-faint">{c.id}</span>
                  <span className="flex-1 truncate text-sm font-medium text-ink">
                    {rA?.label ?? c.reqA} <span className="text-coral">⇄</span> {rB?.label ?? c.reqB}
                  </span>
                  <Badge tone={CLASS_TONE[c.classification]}>{CONFLICT_CLASSIFICATION_META[c.classification].label}</Badge>
                  <Badge tone={c.severity === 'high' ? 'coral' : c.severity === 'medium' ? 'amber' : c.severity === 'low' ? 'dim' : 'dim'} mono>
                    severity: {c.severity}
                  </Badge>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-navy-500 bg-navy-800/60 p-5">
                    {/* requirement pair */}
                    <div className="grid gap-3 md:grid-cols-2">
                      {[rA, rB].map((r, i) =>
                        r ? (
                          <div key={r.id} className="rounded border border-navy-500 bg-navy-700 p-4">
                            <p className="mono text-xs text-ink-faint">Requirement {i === 0 ? 'A' : 'B'} · {jurisdictionName(r.jurisdiction)}</p>
                            <p className="mt-1 text-sm font-medium text-ink">{r.label}</p>
                            {r.sourceIds.length > 0 ? (
                              r.sourceIds.map((sid) => {
                                const s = sourceById(sid);
                                if (!s) return null;
                                return (
                                  <div key={sid} className="mt-2">
                                    <p className="mono text-xs text-ink-dim">
                                      {s.title}{s.sectionId ? ` · ${s.sectionId}` : ''} · {s.sourceType}
                                    </p>
                                    <blockquote className="mt-1 border-l-2 border-teal/50 pl-3 text-xs italic text-ink-dim">“{s.exactText}”</blockquote>
                                    <Badge tone={EVIDENCE_STATUSES[s.status].tone}>{EVIDENCE_STATUSES[s.status].label}</Badge>
                                  </div>
                                );
                              })
                            ) : (
                              <p className="mt-2 rounded border border-coral/30 bg-coral/5 p-2 text-xs text-coral">
                                {EVIDENCE_STATUSES['evidence-unavailable'].label}
                              </p>
                            )}
                          </div>
                        ) : null
                      )}
                    </div>

                    <DetailRow label="Why the requirements might interact" text={c.whyMightInteract} />
                    <DetailRow
                      label="Affected product component(s)"
                      text={c.affectedComponents.map((id) => componentById(id)?.name ?? id).join(', ') || 'Unspecified'}
                    />
                    <DetailRow label="Practical impact" text={c.practicalImpact} />
                    <DetailRow label="Proposed mitigation" text={c.proposedMitigation} />
                    <div className="rounded border border-amber/30 bg-amber/5 p-3">
                      <p className="label-xs mb-1 text-amber">Remaining uncertainty</p>
                      <p className="text-sm text-ink-dim">{c.remainingUncertainty}</p>
                    </div>

                    {!hasAnyEvidence && (
                      <p className="flex items-center gap-2 rounded border border-coral/30 bg-coral/5 p-3 text-xs text-coral">
                        <CircleDot size={12} /> No evidence supplied for either requirement. Evidence unavailable — verification required.
                      </p>
                    )}
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function DetailRow({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="label-xs mb-1">{label}</p>
      <p className="text-sm text-ink-dim">{text}</p>
    </div>
  );
}
