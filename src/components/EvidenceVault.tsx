import { useState, useMemo, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { Field, Button, Panel, Badge, EmptyState } from './ui';
import type { EvidenceSource, SourceType, EvidenceStatusKey } from '../types';
import { SOURCE_TYPES, EVIDENCE_STATUSES } from '../types';
import { Plus, Trash2, Search, Upload, FileText, Link2, Eye, X, AlertTriangle } from 'lucide-react';

export function EvidenceVault() {
  const { sources, jurisdictionName, addSource, removeSource, requirements, investigation, linkSourceToRequirement, setWorkspace } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [jFilter, setJFilter] = useState('');
  const [detail, setDetail] = useState<EvidenceSource | null>(null);
  const [removing, setRemoving] = useState<EvidenceSource | null>(null);

  // form state
  const [title, setTitle] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('Other pasted text');
  const [sectionId, setSectionId] = useState('');
  const [exactText, setExactText] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    return sources.filter((s) => {
      if (jFilter && s.jurisdiction !== jFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return s.title.toLowerCase().includes(q) || s.exactText.toLowerCase().includes(q);
    });
  }, [sources, search, jFilter]);

  const jurisdictions = useMemo(() => {
    const ids = new Set(sources.map((s) => s.jurisdiction));
    if (investigation) investigation.jurisdictions.forEach((j) => ids.add(j));
    return [...ids];
  }, [sources, investigation]);

  const usages = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const r of requirements) {
      for (const sid of r.sourceIds) {
        map.set(sid, [...(map.get(sid) ?? []), r.label]);
      }
    }
    return map;
  }, [requirements]);

  function handleAdd() {
    if (!title.trim() || !jurisdiction.trim() || !exactText.trim()) {
      setFormError('Document title, jurisdiction, and exact source text are required.');
      return;
    }
    addSource({
      title: title.trim(),
      jurisdiction: jurisdiction.trim(),
      sourceType,
      sectionId: sectionId.trim() || undefined,
      exactText: exactText,
      notes: notes.trim() || undefined,
      status: 'user-provided',
    });
    setTitle('');
    setSectionId('');
    setExactText('');
    setNotes('');
    setFormError('');
    setShowForm(false);
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setExactText(String(reader.result ?? ''));
      if (!title) setTitle(file.name.replace(/\.txt$/i, ''));
      setFormError('');
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function handleRemove() {
    if (!removing) return;
    removeSource(removing.id);
    setRemoving(null);
    if (detail?.id === removing.id) setDetail(null);
  }

  if (sources.length === 0 && !showForm) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <VaultHeader />
        <EmptyState
          title="No evidence sources yet"
          description="Add a source with its exact pasted text. Text you enter is labelled 'User-provided — not independently verified'. Nothing is uploaded to an external service."
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus size={14} /> Add source
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <VaultHeader
        action={
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? <X size={14} /> : <Plus size={14} />} {showForm ? 'Cancel' : 'Add source'}
          </Button>
        }
      />

      {showForm && (
        <Panel className="p-6">
          <h3 className="font-display text-base font-semibold text-ink">New evidence source</h3>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <Field label="Document title" required>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Regional records policy" />
            </Field>
            <Field label="Jurisdiction" required>
              <input type="text" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} placeholder="e.g. Novara Federation" />
            </Field>
            <Field label="Source type">
              <select value={sourceType} onChange={(e) => setSourceType(e.target.value as SourceType)}>
                {SOURCE_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Section identifier (if supplied)" hint="Only enter what the source itself shows.">
              <input type="text" value={sectionId} onChange={(e) => setSectionId(e.target.value)} placeholder="e.g. §4.1" />
            </Field>
            <div className="md:col-span-2">
              <Field
                label="Exact source text"
                required
                hint="Preserve the wording exactly. The workbench will not paraphrase or complete quotations."
              >
                <textarea rows={5} value={exactText} onChange={(e) => setExactText(e.target.value)} />
              </Field>
              <div className="mt-2 flex items-center gap-2">
                <input ref={fileInput} type="file" accept=".txt" className="hidden" onChange={handleFile} />
                <Button variant="secondary" onClick={() => fileInput.current?.click()}>
                  <Upload size={14} /> Upload .txt file
                </Button>
                {exactText && <span className="mono text-xs text-ink-faint">{exactText.length} chars loaded</span>}
              </div>
            </div>
            <div className="md:col-span-2">
              <Field label="Notes (optional)">
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Context, caveats, why you trust this source…" />
              </Field>
            </div>
          </div>
          {formError && (
            <p className="mt-3 rounded border border-coral/40 bg-coral/10 p-2 text-sm text-coral">{formError}</p>
          )}
          <div className="mt-5 flex justify-end">
            <Button onClick={handleAdd}>Add source</Button>
          </div>
        </Panel>
      )}

      {/* search + filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or text…"
            className="!pl-9"
            aria-label="Search sources"
          />
        </div>
        <select
          value={jFilter}
          onChange={(e) => setJFilter(e.target.value)}
          className="!w-auto min-w-[180px]"
          aria-label="Filter by jurisdiction"
        >
          <option value="">All jurisdictions</option>
          {jurisdictions.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </select>
        <span className="mono text-xs text-ink-faint">
          {filtered.length} of {sources.length} sources
        </span>
      </div>

      {/* source list */}
      <div className="space-y-3">
        {filtered.map((s) => {
          const st = EVIDENCE_STATUSES[s.status as EvidenceStatusKey] ?? EVIDENCE_STATUSES['user-provided'];
          const usedIn = usages.get(s.id) ?? [];
          return (
            <Panel key={s.id} className="p-4 transition-colors hover:border-navy-400">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText size={14} className="shrink-0 text-ink-faint" />
                    <h3 className="truncate font-display text-sm font-semibold text-ink">{s.title}</h3>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {s.fileName && <Badge tone="dim" mono>{s.fileName}</Badge>}
                  </div>
                  <p className="mono mt-1.5 text-xs text-ink-dim">
                    {s.jurisdiction} · {s.sourceType}
                    {s.sectionId ? ` · ${s.sectionId}` : ''}
                  </p>
                  <p className="mt-2 line-clamp-2 border-l-2 border-navy-500 pl-3 text-xs italic text-ink-dim">
                    “{s.exactText}”
                  </p>
                  {usedIn.length > 0 && (
                    <p className="mono mt-2 text-xs text-teal">Linked to {usedIn.length} requirement(s)</p>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <Button variant="ghost" onClick={() => setDetail(s)} title="View details">
                    <Eye size={14} />
                  </Button>
                  <Button variant="ghost" onClick={() => setRemoving(s)} title="Remove source">
                    <Trash2 size={14} className="text-coral" />
                  </Button>
                </div>
              </div>
            </Panel>
          );
        })}
        {filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-faint">No sources match the current search or filter.</p>
        )}
      </div>

      {/* detail modal */}
      {detail && (
        <SourceDetailModal
          source={detail}
          usage={usages.get(detail.id) ?? []}
          onClose={() => setDetail(null)}
          requirements={requirements.map((r) => ({ id: r.id, label: r.label }))}
          linkedIds={detail ? (usages.has(detail.id) ? requirements.filter((r) => r.sourceIds.includes(detail.id)).map((r) => r.id) : []) : []}
          onLink={(reqId) => linkSourceToRequirement(detail.id, reqId)}
        />
      )}

      {/* remove confirmation */}
      {removing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <Panel className="max-w-md p-6">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
              <AlertTriangle size={16} className="text-amber" /> Remove evidence source?
            </h3>
            <p className="mt-2 text-sm text-ink-dim">
              “{removing.title}” will be removed. Any requirement linked to it loses its supplied text and its status
              becomes <strong className="text-amber">Verification required</strong>. Conflicts referencing it will note
              the missing evidence.
            </p>
            {usages.get(removing.id)?.length ? (
              <ul className="mono mt-3 space-y-1 rounded border border-navy-500 bg-navy-800 p-3 text-xs text-ink-dim">
                {usages.get(removing.id)!.map((u) => (
                  <li key={u}>· {u}</li>
                ))}
              </ul>
            ) : (
              <p className="mono mt-3 text-xs text-ink-faint">This source is not linked to any requirement.</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRemoving(null)}>
                Keep source
              </Button>
              <Button variant="danger" onClick={handleRemove}>
                <Trash2 size={14} /> Remove
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}

function VaultHeader({ action }: { action?: React.ReactNode }) {
  const { sources, setWorkspace, investigation } = useApp();
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Evidence Vault</h1>
        <p className="mt-1 text-sm text-ink-dim">
          {sources.length} source(s) held in session memory only. Nothing is uploaded; data is lost when the tab closes.
          {investigation ? ` Investigating: ${investigation.title}.` : ''}
        </p>
      </div>
      <div className="flex gap-2">
        {investigation && (
          <Button variant="secondary" onClick={() => setWorkspace('explorer')}>
            Continue to Explorer
          </Button>
        )}
        {action}
      </div>
    </div>
  );
}

function SourceDetailModal({
  source,
  usage,
  onClose,
  requirements,
  linkedIds,
  onLink,
}: {
  source: EvidenceSource;
  usage: string[];
  onClose: () => void;
  requirements: { id: string; label: string }[];
  linkedIds: string[];
  onLink: (reqId: string) => void;
}) {
  const st = EVIDENCE_STATUSES[source.status as EvidenceStatusKey] ?? EVIDENCE_STATUSES['user-provided'];
  const available = requirements.filter((r) => !linkedIds.includes(r.id));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <Panel className="max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6" >
        <div onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-ink">{source.title}</h3>
              <p className="mono mt-1 text-xs text-ink-dim">
                {source.id} · {source.jurisdiction} · {source.sourceType}
                {source.sectionId ? ` · ${source.sectionId}` : ''}
              </p>
            </div>
            <Button variant="ghost" onClick={onClose} title="Close">
              <X size={16} />
            </Button>
          </div>

          <div className="mt-4">
            <Badge tone={st.tone}>{st.label}</Badge>
            <p className="mt-1.5 text-xs text-ink-faint">{st.description}</p>
          </div>

          <div className="mt-4">
            <p className="label-xs mb-1.5">Exact source text</p>
            <blockquote className="border-l-2 border-teal/50 bg-navy-800 p-4 text-sm italic text-ink">
              “{source.exactText}”
            </blockquote>
          </div>

          {source.notes && (
            <div className="mt-4">
              <p className="label-xs mb-1.5">Notes</p>
              <p className="text-sm text-ink-dim">{source.notes}</p>
            </div>
          )}

          <div className="mt-4">
            <p className="label-xs mb-1.5">Used in this investigation</p>
            {usage.length ? (
              <ul className="mono space-y-1 text-xs text-ink-dim">
                {usage.map((u, i) => (
                  <li key={i}>· {u}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-faint">Not linked to any requirement yet.</p>
            )}
          </div>

          {available.length > 0 && (
            <div className="mt-5 border-t border-navy-500 pt-4">
              <p className="label-xs mb-2 flex items-center gap-1.5">
                <Link2 size={12} /> Link this source to a requirement
              </p>
              <div className="flex flex-wrap gap-2">
                {available.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => onLink(r.id)}
                    className="rounded border border-navy-500 px-2.5 py-1.5 text-xs text-ink-dim transition-colors hover:border-teal hover:text-teal"
                  >
                    + {r.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
