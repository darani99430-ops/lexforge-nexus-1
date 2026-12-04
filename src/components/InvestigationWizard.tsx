import { useState, useCallback } from 'react';
import { useApp } from '../state/AppContext';
import { Field, Button, Panel } from './ui';
import type { Investigation, EvidenceSource, RequirementKind } from '../types';
import { uid } from '../engine';
import { Play, RotateCcw, ChevronRight, FileText, Info } from 'lucide-react';

const DEMO_EXCERPTS = `// Illustrative demo excerpts — NOT real law.
[Fictional internal policy — Novara region]
"Customer account records originating in the Novara region must remain within the designated regional infrastructure and must not be transferred outside the region."

[Fictional internal directive — Veridia]
"Authorized members of the central security function must be able to access audit events produced in all operating regions."`;

const COMMON_INDUSTRIES = [
  'Enterprise SaaS — B2B platform',
  'FinTech',
  'HealthTech',
  'E-commerce',
  'Telecom',
  'Other',
];

export function InvestigationWizard() {
  const { investigation, setInvestigation, addSource, addRequirement, setWorkspace, loadDemo } = useApp();
  const [title, setTitle] = useState(investigation?.title ?? '');
  const [feature, setFeature] = useState(investigation?.featureDescription ?? '');
  const [industry, setIndustry] = useState(investigation?.industry ?? COMMON_INDUSTRIES[0]);
  const [jurisdictionInputs, setJurisdictionInputs] = useState<string[]>(
    investigation?.jurisdictions ?? ['', '']
  );
  const [dataCategories, setDataCategories] = useState<string>(
    investigation?.dataCategories.join(', ') ?? ''
  );
  const [processingLocations, setProcessingLocations] = useState<string>(
    investigation?.processingLocations.join(', ') ?? ''
  );
  const [crossBorder, setCrossBorder] = useState(investigation?.crossBorderNeeds ?? '');
  const [objectives, setObjectives] = useState(investigation?.objectives ?? '');
  const [excerpts, setExcerpts] = useState(investigation?.pastedExcerpts ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const validate = useCallback(() => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Investigation title is required.';
    if (!feature.trim() || feature.trim().length < 20)
      e.feature = 'Describe the proposed feature or technical specification (at least 20 characters).';
    const jurs = jurisdictionInputs.map((j) => j.trim()).filter(Boolean);
    if (jurs.length < 2) e.jurisdictions = 'At least two operating jurisdictions are required.';
    if (!dataCategories.trim()) e.dataCategories = 'Name at least one data category.';
    if (!crossBorder.trim()) e.crossBorder = 'Describe cross-border access requirements, or state "none".';
    setErrors(e);
    return Object.keys(e).length === 0;
  }, [title, feature, jurisdictionInputs, dataCategories, crossBorder]);

  const handleSubmit = useCallback(() => {
    if (!validate()) return;
    setSubmitting(true);
    // brief loading state for perceived work
    setTimeout(() => {
      const jurs = jurisdictionInputs.map((j) => j.trim()).filter(Boolean);
      const inv: Investigation = {
        title: title.trim(),
        featureDescription: feature.trim(),
        industry,
        jurisdictions: jurs,
        dataCategories: dataCategories.split(',').map((s) => s.trim()).filter(Boolean),
        processingLocations: processingLocations.split(',').map((s) => s.trim()).filter(Boolean),
        crossBorderNeeds: crossBorder.trim(),
        objectives: objectives.trim(),
        pastedExcerpts: excerpts.trim(),
        createdAt: new Date().toISOString(),
      };
      setInvestigation(inv);

      // derive requirements from pasted excerpts (illustrative pattern-match)
      const reqKinds: RequirementKind[] = ['data-residency', 'audit-access', 'deletion', 'breach-notification', 'access-control'];
      const kindWords: Record<RequirementKind, string[]> = {
        'data-residency': ['resid', 'region', 'within the region', 'not be transferred'],
        'audit-access': ['audit', 'log', 'central'],
        deletion: ['delet', 'retention', 'erase'],
        'breach-notification': ['breach', 'notif'],
        'access-control': ['access', 'least privilege', 'authoriz'],
      };
      jurs.forEach((j, i) => {
        const text = excerpts.trim();
        const matched = reqKinds.filter((k) =>
          kindWords[k].some((w) => text.toLowerCase().includes(w))
        );
        const kinds = matched.length ? matched : (['other'] as RequirementKind[]);
        kinds.forEach((k, ki) => {
          addRequirement({
            label: `${k.replace(/-/g, ' ')} expectation (${j})`,
            jurisdiction: j,
            kind: k,
            description: text
              ? 'Derived from a pasted excerpt. Review the linked evidence source.'
              : 'Assumed requirement. No supplied evidence text yet.',
            sourceIds: [],
            confidence: 'assumed',
          });
        });
      });

      // if user pasted excerpts, create evidence sources (one per jurisdiction with text)
      if (excerpts.trim()) {
        const blocks = excerpts.split(/\n\s*\n/).filter((b) => b.trim());
        blocks.forEach((block, bi) => {
          const j = jurs[bi % jurs.length];
          addSource({
            title: `Pasted excerpt ${bi + 1}`,
            jurisdiction: j,
            sourceType: 'Other pasted text',
            exactText: block.trim(),
            status: 'user-provided',
          });
        });
      }

      setSubmitting(false);
      setWorkspace('evidence');
    }, 400);
  }, [validate, title, feature, industry, jurisdictionInputs, dataCategories, processingLocations, crossBorder, objectives, excerpts, setInvestigation, addRequirement, addSource, setWorkspace]);

  const handleReset = useCallback(() => {
    setTitle('');
    setFeature('');
    setIndustry(COMMON_INDUSTRIES[0]);
    setJurisdictionInputs(['', '']);
    setDataCategories('');
    setProcessingLocations('');
    setCrossBorder('');
    setObjectives('');
    setExcerpts('');
    setErrors({});
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ink">Investigation Setup</h1>
        <p className="mt-1 text-sm text-ink-dim">
          Configure a cross-jurisdiction regulatory investigation for a proposed product feature. This is a structured
          thinking tool, not a legal research service.
        </p>
      </div>

      <Panel className="border-amber/30 bg-amber/5 p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="mt-0.5 shrink-0 text-amber" />
          <div className="flex-1">
            <p className="text-sm text-ink">
              Want to see a worked example first? Load an illustrative investigation.
            </p>
            <Button variant="secondary" className="mt-3" onClick={loadDemo}>
              <FileText size={14} /> Load illustrative investigation
            </Button>
          </div>
        </div>
      </Panel>

      <Panel className="p-6">
        <div className="space-y-6">
          <Field label="Investigation title" required error={errors.title}>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cross-border audit visibility for regional customer records"
              aria-invalid={!!errors.title}
            />
          </Field>

          <Field
            label="Proposed product feature or technical specification"
            required
            hint="Describe what the engineering team wants to build and how data flows."
            error={errors.feature}
          >
            <textarea
              rows={4}
              value={feature}
              onChange={(e) => setFeature(e.target.value)}
              placeholder="e.g. A centralized security console that reads audit events from regional data stores."
              aria-invalid={!!errors.feature}
            />
          </Field>

          <Field label="Industry or product category">
            <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
              {COMMON_INDUSTRIES.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </Field>

          <Field
            label="Operating jurisdictions"
            required
            hint="Name at least two. Use the names your team uses — these are labels, not verified legal territories."
            error={errors.jurisdictions}
          >
            <div className="space-y-2">
              {jurisdictionInputs.map((j, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    value={j}
                    onChange={(e) => {
                      const next = [...jurisdictionInputs];
                      next[i] = e.target.value;
                      setJurisdictionInputs(next);
                    }}
                    placeholder={`Jurisdiction ${i + 1}`}
                  />
                  {jurisdictionInputs.length > 2 && (
                    <Button
                      variant="ghost"
                      onClick={() => setJurisdictionInputs(jurisdictionInputs.filter((_, x) => x !== i))}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              <Button variant="secondary" onClick={() => setJurisdictionInputs([...jurisdictionInputs, ''])}>
                + Add jurisdiction
              </Button>
            </div>
          </Field>

          <Field
            label="Data categories involved"
            required
            hint="Comma-separated. e.g. Customer account records, Audit metadata"
            error={errors.dataCategories}
          >
            <input
              type="text"
              value={dataCategories}
              onChange={(e) => setDataCategories(e.target.value)}
              placeholder="Customer account records, Audit metadata"
              aria-invalid={!!errors.dataCategories}
            />
          </Field>

          <Field label="Processing locations" hint="Comma-separated. Where is data stored, processed, or accessed?">
            <input
              type="text"
              value={processingLocations}
              onChange={(e) => setProcessingLocations(e.target.value)}
              placeholder="Novara region, Veridia region, Central security operations"
            />
          </Field>

          <Field
            label="Cross-border access requirements"
            required
            hint="Who needs to read data across region or country boundaries, and why?"
            error={errors.crossBorder}
          >
            <textarea
              rows={3}
              value={crossBorder}
              onChange={(e) => setCrossBorder(e.target.value)}
              placeholder="e.g. Central security team reads audit events from every region."
              aria-invalid={!!errors.crossBorder}
            />
          </Field>

          <Field label="Compliance objectives (optional)">
            <textarea
              rows={2}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              placeholder="What must the end state preserve?"
            />
          </Field>

          <Field
            label="Regulatory excerpts (optional)"
            hint="Paste exact text you already have. Text you paste is marked 'User-provided — not independently verified'. Pasting does not verify it."
          >
            <textarea
              rows={6}
              value={excerpts}
              onChange={(e) => setExcerpts(e.target.value)}
              placeholder={DEMO_EXCERPTS}
              className="mono !text-xs"
            />
          </Field>

          {Object.keys(errors).length > 0 && (
            <div className="rounded-md border border-coral/40 bg-coral/10 p-3">
              <p className="text-sm font-medium text-coral">
                The investigation is incomplete. Fix the highlighted fields above to continue.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-500 pt-5">
            <div className="flex gap-2">
              <Button variant="ghost" onClick={handleReset}>
                <RotateCcw size={14} /> Reset
              </Button>
            </div>
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Preparing…' : 'Continue to Evidence Vault'} <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
