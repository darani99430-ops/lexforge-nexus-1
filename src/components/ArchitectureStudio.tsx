import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { Panel, Button, Badge, EmptyState } from './ui';
import type { DecisionStatus, ArchitectureOption } from '../types';
import { CheckCircle2, AlertCircle, HelpCircle, ChevronDown, ChevronRight } from 'lucide-react';

const STATUS_META: Record<DecisionStatus, { tone: 'teal' | 'amber' | 'dim'; icon: typeof CheckCircle2 }> = {
  'Accepted': { tone: 'teal', icon: CheckCircle2 },
  'Needs Review': { tone: 'amber', icon: AlertCircle },
  'Proposed': { tone: 'dim', icon: HelpCircle },
};

export function ArchitectureStudio() {
  const { decisions, conflicts, investigation, updateDecisionStatus, selectDecisionOption, requirementById, componentById, setWorkspace } = useApp();
  const [open, setOpen] = useState<string | null>(decisions[0]?.id ?? null);

  if (!investigation) {
    return (
      <EmptyState
        title="No investigation configured"
        description="Architecture decision records appear here once an investigation has been run."
        action={<Button onClick={() => setWorkspace('setup')}>Go to Setup</Button>}
      />
    );
  }

  if (decisions.length === 0) {
    return (
      <EmptyState
        title="No architecture decisions yet"
        description="Run the conflict analysis first — proposed mitigations become architecture decision records here."
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Architecture Decision Studio</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-dim">
            Proposed engineering mitigations as decision records. Accepting a record reflects an engineering choice, not a
            legal finding — nothing here makes a mitigation compliant.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setWorkspace('simulator')}>
          Continue to Amendment Simulator
        </Button>
      </div>

      {decisions.map((adr) => {
        const meta = STATUS_META[adr.status];
        const Icon = meta.icon;
        const isOpen = open === adr.id;
        return (
          <Panel key={adr.id} className="overflow-hidden">
            <button
              onClick={() => setOpen(isOpen ? null : adr.id)}
              className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-navy-600/40"
              aria-expanded={isOpen}
            >
              {isOpen ? <ChevronDown size={16} className="text-ink-faint" /> : <ChevronRight size={16} className="text-ink-faint" />}
              <span className="mono text-xs text-ink-faint">{adr.id}</span>
              <span className="flex-1 truncate text-sm font-medium text-ink">{adr.title}</span>
              <Badge tone={meta.tone}>
                <Icon size={11} className="mr-1" /> {adr.status}
              </Badge>
              <span className="mono hidden text-xs text-ink-faint md:inline">conflicts: {adr.relatedConflictIds.join(', ')}</span>
            </button>

            {isOpen && (
              <div className="space-y-5 border-t border-navy-500 bg-navy-800/60 p-5">
                {/* status control */}
                <div className="flex flex-wrap items-center gap-3">
                  <p className="label-xs">Decision status</p>
                  <div className="flex gap-2">
                    {(['Proposed', 'Needs Review', 'Accepted'] as DecisionStatus[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => updateDecisionStatus(adr.id, s)}
                        className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                          adr.status === s
                            ? 'border-teal bg-teal/10 text-teal'
                            : 'border-navy-500 text-ink-dim hover:border-navy-400 hover:text-ink'
                        }`}
                        aria-pressed={adr.status === s}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                {/* options comparison */}
                {adr.options.length > 1 && (
                  <div>
                    <p className="label-xs mb-2">Compare alternatives ({adr.options.length} options)</p>
                    <div className="flex flex-wrap gap-2">
                      {adr.options.map((o) => (
                        <button
                          key={o.id}
                          onClick={() => selectDecisionOption(adr.id, o.id)}
                          className={`rounded border px-3 py-1.5 text-xs transition-colors ${
                            adr.selectedOptionId === o.id
                              ? 'border-teal bg-teal/10 text-teal'
                              : 'border-navy-500 text-ink-dim hover:border-navy-400 hover:text-ink'
                          }`}
                        >
                          {o.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {adr.options
                  .filter((o) => o.id === adr.selectedOptionId)
                  .map((o) => (
                    <OptionDetails key={o.id} option={o} requirementById={requirementById} componentById={componentById} />
                  ))}

                <p className="rounded border border-navy-500 bg-navy-700 p-3 text-xs text-ink-faint">
                  Accepting this record means the engineering team chose to pursue it. It does not mean the approach was
                  reviewed against actual legal texts, or that it achieves compliance.
                </p>
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}

function OptionDetails({
  option,
  requirementById,
  componentById,
}: {
  option: ArchitectureOption;
  requirementById: (id: string) => { label: string } | undefined;
  componentById: (id: string) => { name: string } | undefined;
}) {
  const bullets = (items: string[], icon: React.ReactNode, color: string) => (
    <ul className="space-y-1.5">
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-ink-dim">
          <span className={`mt-0.5 shrink-0 ${color}`}>{icon}</span>
          {t}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-4">
      <div className="rounded border border-teal/30 bg-teal/5 p-4">
        <p className="label-xs mb-1 text-teal">Technical approach — {option.name}</p>
        <p className="text-sm text-ink">{option.technicalApproach}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DetailBlock
          title="Requirements this aims to preserve"
          body={
            <ul className="space-y-1 text-sm text-ink-dim">
              {option.preservesRequirements.map((rid, i) => (
                <li key={i}>· {requirementById(rid)?.label ?? rid}</li>
              ))}
            </ul>
          }
        />
        <DetailBlock title="How it could reduce the identified incompatibility" body={<p className="text-sm text-ink-dim">{option.reducesConflictHow}</p>} />
        <DetailBlock
          title="Components affected"
          body={
            <p className="text-sm text-ink-dim">
              {option.affectedComponents.map((id) => componentById(id)?.name ?? id).join(', ')}
            </p>
          }
        />
        <DetailBlock title="Implementation steps" body={<ol className="list-decimal space-y-1 pl-4 text-sm text-ink-dim">{option.implementationSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <DetailBlock title="Operational trade-offs" body={bullets(option.tradeoffs, <span>−</span>, 'text-amber')} />
        <DetailBlock title="Security & privacy implications" body={bullets(option.securityPrivacyImplications, <span>◆</span>, 'text-coral')} />
        <DetailBlock
          title="Questions requiring legal review"
          body={bullets(option.legalReviewQuestions, <HelpCircle size={12} />, 'text-teal')}
        />
      </div>
    </div>
  );
}

function DetailBlock({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <div className="rounded border border-navy-500 bg-navy-700 p-4">
      <p className="label-xs mb-2">{title}</p>
      {body}
    </div>
  );
}
