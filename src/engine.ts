import type {
  Investigation,
  EvidenceSource,
  Requirement,
  ProductComponent,
  GraphEdge,
  Conflict,
  ArchitectureDecisionRecord,
  JurisdictionInfo,
  ConflictClassification,
  Severity,
  AmendmentSimulationInput,
  AmendmentSimulationResult,
  SimulationChange,
  InvestigationBaseline,
} from './types';
import { EVIDENCE_STATUSES } from './types';
import { DEMO_JURISDICTIONS } from './demo';

export const DISCLAIMER =
  'LexForge Nexus provides compliance-engineering drafts for informational purposes only, not formal legal counsel. Findings require verification against applicable legal sources and professional review.';

export const SIMULATION_BANNER = 'HYPOTHETICAL AMENDMENT — SIMULATION ONLY — NOT ACTUAL LAW.';

export function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

/* ── analysis: derive conflicts + ADRs from requirements & evidence ── */

interface PairRule {
  kinds: [string, string];
  classification: ConflictClassification;
  severity: Severity;
  why: string;
  impact: string;
  mitigation: string;
  components: (jA: string, jB: string) => string[];
}

const PAIR_RULES: PairRule[] = [
  {
    kinds: ['data-residency', 'audit-access'],
    classification: 'potential-regulatory-tension',
    severity: 'high',
    why: 'Centralized audit access may require reading event data from a region with a residency expectation. If audit events carry customer-record content, that access path could be read as moving records outside the region.',
    impact: 'Security team may lose centralized visibility, or the regional storage expectation may be breached, depending on how audit events are implemented.',
    mitigation: 'Regional data stores with a controlled cross-border audit gateway, or pseudonymized audit events.',
    components: () => ['c-crs', 'c-aep', 'c-cac'],
  },
  {
    kinds: ['data-residency', 'access-control'],
    classification: 'unverified-hypothesis',
    severity: 'medium',
    why: 'Any cross-region pathway introduced for audit or operations broadens who can read regional data; without evidence on least-privilege scope the interaction is unknown.',
    impact: 'Possibly none; possibly access-control scope conflicts with the cross-region pathway.',
    mitigation: 'Role-based access controls with documented exception approvals.',
    components: () => ['c-acs', 'c-crs'],
  },
  {
    kinds: ['deletion', 'audit-access'],
    classification: 'unverified-hypothesis',
    severity: 'medium',
    why: 'If audit events embed customer-record content, deleting records may not remove that content from audit trails, or audit retention expectations may resist deletion.',
    impact: 'Possible tension between deletion expectations and audit trail retention.',
    mitigation: 'Separate operational and audit data paths with deletion-aware redaction.',
    components: () => ['c-aep', 'c-crs'],
  },
  {
    kinds: ['deletion', 'breach-notification'],
    classification: 'unverified-hypothesis',
    severity: 'low',
    why: 'Deleting records that are relevant to an ongoing or recent breach could interact with breach-notification duties; no supplied evidence establishes this either way.',
    impact: 'Possibly delayed or incomplete breach response if deletion runs during an investigation.',
    mitigation: 'Retention and deletion workflows with a legal-hold exception process.',
    components: () => ['c-crs'],
  },
  {
    kinds: ['data-residency', 'breach-notification'],
    classification: 'unverified-hypothesis',
    severity: 'low',
    why: 'Regional storage could complicate a single coordinated breach assessment across regions; no supplied evidence establishes this.',
    impact: 'Possibly slower cross-region breach assessment.',
    mitigation: 'Documented exceptions and approval processes for cross-region incident access.',
    components: () => ['c-crs', 'c-aep'],
  },
  {
    kinds: ['audit-access', 'access-control'],
    classification: 'unverified-hypothesis',
    severity: 'low',
    why: 'Broad audit access expectations can conflict with least-privilege scope; no supplied evidence establishes this.',
    impact: 'Possibly over-broad access or blocked audit reads.',
    mitigation: 'Role-based access controls with documented exception approvals.',
    components: () => ['c-acs', 'c-cac'],
  },
  {
    kinds: ['deletion', 'data-residency'],
    classification: 'unverified-hypothesis',
    severity: 'low',
    why: 'Deletion workflows that replicate tombstones across regions could interact with residency expectations; no supplied evidence establishes this.',
    impact: 'Possibly delayed deletion propagation.',
    mitigation: 'Retention and deletion workflows designed region-first.',
    components: () => ['c-crs'],
  },
  {
    kinds: ['breach-notification', 'audit-access'],
    classification: 'unverified-hypothesis',
    severity: 'medium',
    why: 'Cross-region audit reads during an incident could be read as cross-border transfers; no supplied evidence establishes this.',
    impact: 'Possibly restricted incident forensics.',
    mitigation: 'Controlled cross-border audit gateway with incident-scoped approvals.',
    components: () => ['c-aep', 'c-cac'],
  },
];

function classificationFor(rule: PairRule, rA: Requirement, rB: Requirement): ConflictClassification {
  const backed = rA.confidence === 'evidence-backed' && rB.confidence === 'evidence-backed';
  if (!backed) return 'unverified-hypothesis';
  if (rule.classification === 'potential-regulatory-tension') {
    // only as strong as the evidence allows; never claim a proven incompatibility deterministically
    return 'potential-regulatory-tension';
  }
  return rule.classification;
}

export function runAnalysis(input: {
  investigation: Investigation;
  sources: EvidenceSource[];
  requirements: Requirement[];
  components: ProductComponent[];
  jurisdictions: JurisdictionInfo[];
  demoMode: boolean;
}): { conflicts: Conflict[]; decisions: ArchitectureDecisionRecord[]; edges: GraphEdge[] } {
  const { requirements } = input;
  const conflicts: Conflict[] = [];
  let n = 1;
  for (let i = 0; i < requirements.length; i++) {
    for (let j = i + 1; j < requirements.length; j++) {
      const a = requirements[i];
      const b = requirements[j];
      if (a.kind === 'other' || b.kind === 'other') continue;
      const rule = PAIR_RULES.find(
        (r) =>
          (r.kinds[0] === a.kind && r.kinds[1] === b.kind) ||
          (r.kinds[0] === b.kind && r.kinds[1] === a.kind)
      );
      if (!rule) continue;
      const classification = classificationFor(rule, a, b);
      const id = `c-${String(n).padStart(3, '0')}`;
      conflicts.push({
        id,
        reqA: a.id,
        reqB: b.id,
        classification,
        severity: rule.severity,
        affectedComponents: rule.components(a.jurisdiction, b.jurisdiction),
        whyMightInteract: rule.why,
        practicalImpact: rule.impact,
        proposedMitigation: rule.mitigation,
        remainingUncertainty: remainingUncertainty(a, b, classification, input.sources),
      });
      n++;
    }
  }

  const decisions = buildDecisions(conflicts);
  const edges = buildEdges(input.jurisdictions, input.sources, requirements, input.components, conflicts, decisions);
  return { conflicts, decisions, edges };
}

function remainingUncertainty(
  a: Requirement,
  b: Requirement,
  classification: ConflictClassification,
  sources: EvidenceSource[]
): string {
  const parts: string[] = [];
  if (classification === 'unverified-hypothesis') {
    const missing = [a, b].filter((r) => r.sourceIds.length === 0);
    if (missing.length) {
      parts.push(
        `No supplied evidence text for: ${missing.map((r) => `"${r.label}"`).join(', ')}. ${EVIDENCE_STATUSES['evidence-unavailable'].label}.`
      );
    }
    parts.push('The interaction described is a hypothesis from pattern matching, not established from legal texts.');
  } else {
    const missing = [a, b].filter((r) => r.sourceIds.length === 0);
    if (missing.length) {
      parts.push(`Missing evidence for: ${missing.map((r) => `"${r.label}"`).join(', ')}.`);
    }
    parts.push(
      'This classification rests on the supplied excerpts only. Whether a real incompatibility exists requires verification against the actual legal texts.'
    );
  }
  if (sources.length === 0) parts.push('No sources are attached to this investigation at all.');
  return parts.join(' ');
}

export function buildDecisions(conflicts: Conflict[]): ArchitectureDecisionRecord[] {
  // dedupe mitigations by suggested approach
  const byMitigation = new Map<string, Conflict[]>();
  for (const c of conflicts) {
    const key = c.proposedMitigation;
    byMitigation.set(key, [...(byMitigation.get(key) ?? []), c]);
  }
  let n = 1;
  const out: ArchitectureDecisionRecord[] = [];
  for (const [mitigation, cs] of byMitigation) {
    const option = mitigatonOption(mitigation, cs);
    if (!option) continue;
    out.push({
      id: `adr-${String(n).padStart(3, '0')}`,
      conflictId: cs[0].id,
      title: mitigation,
      relatedConflictIds: cs.map((c) => c.id),
      options: [option],
      selectedOptionId: option.id,
      status: 'Proposed',
    });
    n++;
  }
  return out;
}

function mitigatonOption(mitigation: string, conflicts: Conflict[]) {
  const id = 'opt-a';
  const base = {
    id,
    preservesRequirements: conflicts.map((c) => c.reqA).concat(conflicts.map((c) => c.reqB)),
    affectedComponents: Array.from(new Set(conflicts.flatMap((c) => c.affectedComponents))),
  };
  if (mitigation.includes('audit gateway') || mitigation.includes('Regional data stores')) {
    return {
      ...base,
      name: 'Regional data stores with a controlled cross-border audit gateway',
      technicalApproach:
        'Keep customer records in regional stores. Emit audit events carrying only metadata (actor role, action, resource class, region) through a controlled gateway the central console reads. Add per-region authentication, rate limits, and audit-of-audit logging.',
      reducesConflictHow:
        'If audit events contain no customer-record content, cross-region audit access arguably no longer moves customer records across the border. This is an engineering assumption to verify, not a legal conclusion.',
      implementationSteps: [
        'Define an audit-event schema that excludes customer-record content.',
        'Add a field-level allowlist to the audit event pipeline.',
        'Deploy the gateway with per-region authentication and rate limits.',
        'Add automated tests asserting no customer-record fields appear in audit payloads.',
      ],
      tradeoffs: [
        'Metadata leakage: patterns in event metadata can still reveal information about customer records.',
        'Operational complexity: two data paths and a gateway to operate and monitor.',
        'Central console loses content-level context that analysts may rely on.',
      ],
      securityPrivacyImplications: [
        'Metadata itself may be personal data; classification and minimization still apply.',
        'The gateway becomes a high-value target and must be hardened.',
      ],
      legalReviewQuestions: [
        'Does the actual regional policy define "customer records" to include audit metadata about them?',
        'Does the audit directive accept metadata-only access as satisfying its access expectation?',
      ],
    };
  }
  if (mitigation.includes('Pseudonymized')) {
    return {
      ...base,
      name: 'Pseudonymized audit events replicated centrally',
      technicalApproach:
        'Replace customer identifiers in audit events with rotation-based pseudonyms before replication to a central store; keep mapping keys inside the originating region only.',
      reducesConflictHow:
        'Pseudonymization may place replicated events outside the definition of customer records, while preserving central analysis over event patterns.',
      implementationSteps: [
        'Introduce pseudonymization at the pipeline ingestion boundary.',
        'Store mapping keys regionally with regional-only access.',
        'Review re-identification risk with security and privacy owners.',
      ],
      tradeoffs: [
        'Correlation across regions is harder for analysts.',
        'Pseudonymization may be insufficient if events contain quasi-identifiers.',
        'Additional key-management burden.',
      ],
      securityPrivacyImplications: [
        'Pseudonymized data can still be personal data depending on means of re-identification.',
        'Mapping-key compromise re-identifies the entire central store.',
      ],
      legalReviewQuestions: [
        'Does pseudonymization change the legal characterization of the replicated events under the actual texts?',
        'What re-identification risk threshold applies?',
      ],
    };
  }
  if (mitigation.includes('Role-based')) {
    return {
      ...base,
      name: 'Role-based access controls with documented exception approvals',
      technicalApproach:
        'Scope any cross-region access by role and region. Every exception is time-boxed, logged, and requires a recorded approval.',
      reducesConflictHow: 'Limits who can read regional data and makes exceptions reviewable instead of silent.',
      implementationSteps: ['Define access roles per region.', 'Implement an approval workflow for exceptions.', 'Log every access decision.'],
      tradeoffs: ['Slower access for incident response.', 'The approval workflow needs a clear owner.'],
      securityPrivacyImplications: ['Exceptions are the primary risk surface and must be monitored.'],
      legalReviewQuestions: ['Do the actual texts impose conditions on who may access this data?'],
    };
  }
  if (mitigation.includes('Separate operational and audit')) {
    return {
      ...base,
      name: 'Separate operational and audit data paths with deletion-aware redaction',
      technicalApproach:
        'Encrypt audit event content with per-customer keys. On deletion, destroy the key so embedded content becomes unreadable while the audit trail remains.',
      reducesConflictHow: 'Deletion renders embedded customer content unreadable without rewriting immutable audit logs.',
      implementationSteps: [
        'Add per-customer key management to the record store.',
        'Wire key destruction into the deletion workflow.',
        'Document that audit events may retain existence metadata after deletion.',
      ],
      tradeoffs: [
        'The existence of an audit trail may itself be disclosive.',
        'Key management adds operational burden and recovery trade-offs.',
      ],
      securityPrivacyImplications: ['Key destruction must be verifiable; backups of keys would defeat the control.'],
      legalReviewQuestions: ['Does the actual deletion expectation accept unreadable-but-present audit content as deleted?'],
    };
  }
  if (mitigation.includes('Retention and deletion')) {
    return {
      ...base,
      name: 'Retention and deletion workflows with a legal-hold exception',
      technicalApproach:
        'Region-first deletion workflows. A documented legal-hold exception pauses deletion for records relevant to an incident, with recorded approval.',
      reducesConflictHow: 'Prevents deletion from silently undermining breach response while keeping deletion the default.',
      implementationSteps: ['Model retention rules per data category.', 'Implement a legal-hold flag with expiry.', 'Log all holds and releases.'],
      tradeoffs: ['Holds add workflow complexity.', 'Holds must be reviewed and released, or they become silent retention.'],
      securityPrivacyImplications: ['Holds are sensitive; access to them should be restricted and logged.'],
      legalReviewQuestions: ['What conditions justify a hold under the actual texts?'],
    };
  }
  if (mitigation.includes('incident-scoped')) {
    return {
      ...base,
      name: 'Incident-scoped controlled cross-border access',
      technicalApproach:
        'Provide a separate, incident-scoped access path with per-incident approval, expiry, and full logging for cross-region forensics during breach response.',
      reducesConflictHow: 'Narrows cross-border access to a documented, time-boxed window instead of standing access.',
      implementationSteps: ['Create an incident access role.', 'Wire per-incident approval and expiry.', 'Log all incident-scoped reads.'],
      tradeoffs: ['Setup latency during an active incident.', 'Requires an available approver.'],
      securityPrivacyImplications: ['Incident access is high-privilege and must be tightly logged.'],
      legalReviewQuestions: ['Do the actual texts carve out incident response from residency expectations?'],
    };
  }
  if (mitigation.includes('Documented exceptions')) {
    return {
      ...base,
      name: 'Documented exceptions and approval processes',
      technicalApproach:
        'Any cross-region access outside standing rules requires a recorded, time-boxed exception with an owner and expiry.',
      reducesConflictHow: 'Makes exceptions reviewable and auditable instead of silent.',
      implementationSteps: ['Define the exception record.', 'Implement approval and expiry.', 'Review exceptions periodically.'],
      tradeoffs: ['Process overhead.', 'Risk of exception sprawl without review.'],
      securityPrivacyImplications: ['Exception records themselves need protection.'],
      legalReviewQuestions: ['Do the actual texts permit conditional exceptions at all?'],
    };
  }
  return null;
}

/* ── edges ─────────────────────────────────────────────────────────── */

export function buildEdges(
  jurisdictions: JurisdictionInfo[],
  sources: EvidenceSource[],
  requirements: Requirement[],
  components: ProductComponent[],
  conflicts: Conflict[],
  decisions: ArchitectureDecisionRecord[]
): GraphEdge[] {
  const edges: GraphEdge[] = [];
  let n = 1;
  const add = (source: string, target: string, type: GraphEdge['type'], resolved?: boolean) => {
    edges.push({ id: `e-${String(n).padStart(2, '0')}`, source, target, type, resolved });
    n++;
  };
  for (const j of jurisdictions) {
    for (const r of requirements.filter((r) => r.jurisdiction === j.id)) add(j.id, r.id, 'applies-to');
  }
  for (const s of sources) {
    for (const r of requirements.filter((r) => r.sourceIds.includes(s.id))) add(s.id, r.id, 'supports');
  }
  for (const r of requirements) {
    for (const c of components.filter((c) => r.affectedComponentIds?.includes(c.id))) add(r.id, c.id, 'applies-to');
  }
  for (const c of conflicts) {
    add(c.id, c.reqA, 'depends-on');
    add(c.id, c.reqB, 'depends-on');
  }
  for (const d of decisions) {
    for (const cid of d.relatedConflictIds) add(cid, d.id, 'mitigated-by', d.status === 'Accepted');
  }
  // conflict edges between requirement pairs
  for (const c of conflicts) add(c.reqA, c.reqB, 'potentially-conflicts-with');
  return edges;
}

/* ── simulation ────────────────────────────────────────────────────── */

export function runSimulation(
  input: AmendmentSimulationInput,
  investigation: Investigation,
  sources: EvidenceSource[],
  requirements: Requirement[],
  conflicts: Conflict[],
  decisions: ArchitectureDecisionRecord[],
  snapshot: InvestigationBaseline
): AmendmentSimulationResult {
  const desc = input.description.toLowerCase();
  const area = input.affectedArea.toLowerCase();
  const changes: SimulationChange[] = [];
  const affectedConflicts = new Set<string>();
  const affectedRequirements = new Set<string>();
  const unresolved: string[] = [];

  // Heuristic: detect what the simulated amendment touches.
  const touchesResidency = /resid|storage|region|local/.test(desc + ' ' + area);
  const touchesAudit = /audit|log|access/.test(desc + ' ' + area);
  const touchesDeletion = /delet|retention|erase|removal/.test(desc + ' ' + area);
  const restricts = /prohibit|must not|no longer allowed|restrict|forbid|ban/.test(desc);
  const relaxes = /exempt|carve-?out|remove the requirement|no longer require|relax|permit/.test(desc);

  function classifyRequirement(r: Requirement): 'tightened' | 'relaxed' | 'unchanged' {
    const kindKey = r.kind.replace(/-/g, ' ');
    const t = touchesResidency && /residency|regional storage/.test(kindKey);
    const a = touchesAudit && /audit|access control/.test(kindKey);
    const d = touchesDeletion && /deletion/.test(kindKey);
    if (restricts && (t || a || d)) return 'tightened';
    if (relaxes && (t || a || d)) return 'relaxed';
    return 'unchanged';
  }

  for (const r of requirements) {
    const c = classifyRequirement(r);
    if (c === 'unchanged') continue;
    affectedRequirements.add(r.id);
    const before =
      r.confidence === 'evidence-backed'
        ? `Requirement assumed active with supplied evidence (${r.sourceIds.length} source(s) linked).`
        : `Requirement assumed active with no supplied evidence (${EVIDENCE_STATUSES['evidence-unavailable'].label}).`;
    const after =
      c === 'tightened'
        ? `Under the hypothetical amendment, "${r.label}" would be tightened: ${input.description}`
        : `Under the hypothetical amendment, "${r.label}" would be relaxed: ${input.description}`;
    changes.push({ kind: 'requirement', refId: r.id, title: r.label, before, after });
  }

  for (const c of conflicts) {
    const rA = requirements.find((r) => r.id === c.reqA);
    const rB = requirements.find((r) => r.id === c.reqB);
    if (!rA || !rB) continue;
    const aState = classifyRequirement(rA);
    const bState = classifyRequirement(rB);
    if (aState === 'unchanged' && bState === 'unchanged') continue;
    affectedConflicts.add(c.id);
    const beforeClass = c.classification;
    let afterClass: ConflictClassification = beforeClass;
    if ((aState === 'relaxed' || bState === 'relaxed') && beforeClass !== 'evidence-supported-incompatibility') {
      afterClass = 'no-conflict-established';
    } else if (aState === 'tightened' || bState === 'tightened') {
      afterClass = beforeClass === 'unverified-hypothesis' ? 'potential-regulatory-tension' : 'evidence-supported-incompatibility';
    }
    const label = (x: ConflictClassification) => x.replace(/-/g, ' ');
    changes.push({
      kind: 'conflict',
      refId: c.id,
      title: `Conflict ${c.id}: ${rA.label} vs ${rB.label}`,
      before: `Classification: ${label(beforeClass)}. Severity: ${c.severity}.`,
      after:
        afterClass !== beforeClass
          ? `Under the hypothetical amendment, classification would become: ${label(afterClass)}. Reason: the simulated change "${input.description}" alters one or both underlying requirements.`
          : `Classification remains ${label(beforeClass)} under the simulated change, but the underlying requirement text is altered and the reasoning should be re-reviewed.`,
    });
    if (afterClass === 'evidence-supported-incompatibility') {
      unresolved.push(
        `Conflict ${c.id}: the simulated tightening would raise this to "evidence-supported" only if real evidence establishes the tightened requirement — verification required.`
      );
    }
    if (afterClass === 'no-conflict-established') {
      unresolved.push(
        `Conflict ${c.id}: a relaxed requirement does not prove the tension disappears; the actual legal texts must be checked before relying on this.`
      );
    }
  }

  for (const d of decisions) {
    const related = d.relatedConflictIds.filter((id) => affectedConflicts.has(id));
    if (related.length === 0) continue;
    changes.push({
      kind: 'decision',
      refId: d.id,
      title: d.title,
      before: `Status: ${d.status}. Built to address conflict(s) ${d.relatedConflictIds.join(', ')}.`,
      after:
        `Under the hypothetical amendment, this decision record should be reassessed: ${related.join(', ')}` +
        (restricts
          ? '. A tightened requirement may make this mitigation insufficient on its own.'
          : relaxes
            ? '. A relaxed requirement may make this mitigation unnecessary or over-engineered.'
            : '. The altered requirement text changes what this mitigation must preserve.'),
    });
  }

  if (changes.length === 0) {
    unresolved.push('The simulated amendment did not match any known requirement or conflict area in this investigation. No changes were derived.');
  }
  if (touchesResidency || touchesAudit || touchesDeletion) {
    unresolved.push(
      `The simulated amendment description was matched against internal patterns only (${EVIDENCE_STATUSES['evidence-unavailable'].label} for the actual amendment text). The simulation does not predict what any real amendment will say.`
    );
  }

  return {
    input,
    snapshotId: snapshot.id,
    changes,
    affectedConflictIds: [...affectedConflicts],
    affectedRequirementIds: [...affectedRequirements],
    unresolvedQuestions: unresolved,
    runAt: new Date().toISOString(),
  };
}

export function takeSnapshot(conflicts: Conflict[], decisions: ArchitectureDecisionRecord[]): InvestigationBaseline {
  return {
    id: uid('snap'),
    runAt: new Date().toISOString(),
    conflicts: structuredClone(conflicts),
    decisions: structuredClone(decisions),
  };
}
