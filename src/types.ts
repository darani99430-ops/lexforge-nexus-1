/* ── LexForge Nexus — core data model ─────────────────────────────── */

export type WorkspaceId =
  | 'setup'
  | 'evidence'
  | 'explorer'
  | 'architecture'
  | 'simulator'
  | 'report';

export type JurisdictionId = string;

export type EvidenceStatusKey =
  | 'user-provided'
  | 'illustrative-demo'
  | 'evidence-unavailable'
  | 'verification-required';

export interface EvidenceStatus {
  key: EvidenceStatusKey;
  label: string;
  tone: 'teal' | 'amber' | 'coral' | 'dim';
  description: string;
}

export const EVIDENCE_STATUSES: Record<EvidenceStatusKey, EvidenceStatus> = {
  'user-provided': {
    key: 'user-provided',
    label: 'User-provided — not independently verified',
    tone: 'teal',
    description: 'Text was entered into this workbench by a user. Entering text here does not verify it.',
  },
  'illustrative-demo': {
    key: 'illustrative-demo',
    label: 'Illustrative demo data — not verified law',
    tone: 'amber',
    description: 'Supplied as a sample scenario. Not a real statute, regulation, or legal authority.',
  },
  'evidence-unavailable': {
    key: 'evidence-unavailable',
    label: 'Evidence unavailable — verification required',
    tone: 'coral',
    description: 'No supplied excerpt supports this point. Missing evidence is not proof either way.',
  },
  'verification-required': {
    key: 'verification-required',
    label: 'Verification required',
    tone: 'amber',
    description: 'A source exists but its scope, currency, or applicability has not been confirmed.',
  },
};

export type SourceType =
  | 'Statute excerpt'
  | 'Regulation excerpt'
  | 'Guidance note'
  | 'Internal policy'
  | 'Contract clause'
  | 'Standard or framework text'
  | 'Other pasted text';

export const SOURCE_TYPES: SourceType[] = [
  'Statute excerpt',
  'Regulation excerpt',
  'Guidance note',
  'Internal policy',
  'Contract clause',
  'Standard or framework text',
  'Other pasted text',
];

export interface EvidenceSource {
  id: string;
  title: string;
  jurisdiction: JurisdictionId;
  sourceType: SourceType;
  sectionId?: string;
  exactText: string;
  notes?: string;
  status: EvidenceStatusKey; // 'user-provided' | 'illustrative-demo'
  addedAt: string;
  fileName?: string; // set when loaded from a TXT upload
}

export type RequirementKind = 'data-residency' | 'audit-access' | 'deletion' | 'breach-notification' | 'access-control' | 'other';

export const REQUIREMENT_KINDS: { key: RequirementKind; label: string }[] = [
  { key: 'data-residency', label: 'Data residency / regional storage' },
  { key: 'audit-access', label: 'Audit access / logging' },
  { key: 'deletion', label: 'Deletion / retention' },
  { key: 'breach-notification', label: 'Breach notification' },
  { key: 'access-control', label: 'Access control' },
  { key: 'other', label: 'Other requirement' },
];

export interface Requirement {
  id: string;
  label: string;
  jurisdiction: JurisdictionId;
  kind: RequirementKind;
  description: string;
  sourceIds: string[]; // evidence ids
  confidence: 'evidence-backed' | 'assumed';
}

export type RelationshipType =
  | 'supports'
  | 'depends-on'
  | 'potentially-conflicts-with'
  | 'applies-to'
  | 'mitigated-by';

export const RELATIONSHIP_META: Record<RelationshipType, { label: string; color: string }> = {
  'supports': { label: 'Supports', color: '#70D6C3' },
  'depends-on': { label: 'Depends on', color: '#A8B5C9' },
  'potentially-conflicts-with': { label: 'Potentially conflicts with', color: '#E47777' },
  'applies-to': { label: 'Applies to', color: '#E8B86D' },
  'mitigated-by': { label: 'Mitigated by', color: '#3FA995' },
};

export type NodeKind =
  | 'requirement'
  | 'source'
  | 'jurisdiction'
  | 'component'
  | 'conflict'
  | 'mitigation';

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  meta?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: RelationshipType;
  resolved?: boolean; // for mitigated-by edges
}

export type ConflictClassification =
  | 'evidence-supported-incompatibility'
  | 'potential-regulatory-tension'
  | 'unverified-hypothesis'
  | 'no-conflict-established';

export const CONFLICT_CLASSIFICATION_META: Record<ConflictClassification, { label: string; tone: 'coral' | 'amber' | 'dim' | 'teal' }> = {
  'evidence-supported-incompatibility': { label: 'Evidence-supported incompatibility', tone: 'coral' },
  'potential-regulatory-tension': { label: 'Potential regulatory tension', tone: 'amber' },
  'unverified-hypothesis': { label: 'Unverified hypothesis', tone: 'dim' },
  'no-conflict-established': { label: 'No conflict established from available evidence', tone: 'teal' },
};

export type Severity = 'high' | 'medium' | 'low' | 'unknown';

export interface Conflict {
  id: string;
  reqA: string;
  reqB: string;
  classification: ConflictClassification;
  severity: Severity;
  affectedComponents: string[];
  whyMightInteract: string;
  practicalImpact: string;
  proposedMitigation: string;
  remainingUncertainty: string;
}

export type DecisionStatus = 'Proposed' | 'Needs Review' | 'Accepted';

export interface ArchitectureOption {
  id: string;
  name: string;
  technicalApproach: string;
  preservesRequirements: string[];
  reducesConflictHow: string;
  affectedComponents: string[];
  implementationSteps: string[];
  tradeoffs: string[];
  securityPrivacyImplications: string[];
  legalReviewQuestions: string[];
}

export interface ArchitectureDecisionRecord {
  id: string;
  conflictId: string;
  title: string;
  relatedConflictIds: string[];
  options: ArchitectureOption[];
  selectedOptionId: string | null;
  status: DecisionStatus;
}

export interface AmendmentSimulationInput {
  description: string;
  jurisdiction: string;
  affectedArea: string;
  effectiveDate?: string;
}

export interface SimulationChange {
  kind: 'conflict' | 'requirement' | 'decision';
  refId: string;
  title: string;
  before: string;
  after: string;
}

export interface AmendmentSimulationResult {
  input: AmendmentSimulationInput;
  snapshotId: string;
  changes: SimulationChange[];
  affectedConflictIds: string[];
  affectedRequirementIds: string[];
  unresolvedQuestions: string[];
  runAt: string;
}

export interface InvestigationBaseline {
  id: string;
  runAt: string;
  conflicts: Conflict[];
  decisions: ArchitectureDecisionRecord[];
}

export interface Investigation {
  title: string;
  featureDescription: string;
  industry: string;
  jurisdictions: JurisdictionId[];
  dataCategories: string[];
  processingLocations: string[];
  crossBorderNeeds: string;
  objectives: string;
  pastedExcerpts: string;
  createdAt: string;
}

export interface JurisdictionInfo {
  id: JurisdictionId;
  name: string;
  authority: string; // fictional, for demo
}

export interface ProductComponent {
  id: string;
  name: string;
  description: string;
}

export interface InvestigationStore {
  investigation: Investigation | null;
  sources: EvidenceSource[];
  requirements: Requirement[];
  components: ProductComponent[];
  edges: GraphEdge[];
  conflicts: Conflict[];
  decisions: ArchitectureDecisionRecord[];
  baseline: InvestigationBaseline | null;
  simulation: AmendmentSimulationResult | null;
  analysisRun: boolean;
}
