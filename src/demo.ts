import type {
  EvidenceSource,
  Investigation,
  ProductComponent,
  Requirement,
  GraphEdge,
  Conflict,
  ArchitectureDecisionRecord,
  JurisdictionInfo,
} from './types';

export const DEMO_JURISDICTIONS: JurisdictionInfo[] = [
  { id: 'j-nvr', name: 'Novara Federation', authority: 'Fictional regional authority (demo)' },
  { id: 'j-vrd', name: 'Republic of Veridia', authority: 'Fictional national authority (demo)' },
];

export const DEMO_COMPONENTS: ProductComponent[] = [
  { id: 'c-crs', name: 'Customer Record Store', description: 'Regional stores holding customer account records.' },
  { id: 'c-aep', name: 'Audit Event Pipeline', description: 'Collects and forwards audit events from each region.' },
  { id: 'c-cac', name: 'Central Audit Console', description: 'Security team console for cross-region audit review.' },
  { id: 'c-acs', name: 'Access Control Service', description: 'Authentication, roles, and approval workflows.' },
];

export const DEMO_INVESTIGATION: Investigation = {
  title: 'Regional Data Storage vs Cross-Border Audit Access',
  featureDescription:
    'A fictional enterprise product stores customer records in regional infrastructure while a central security team requires access to audit information across regions.',
  industry: 'Enterprise SaaS — B2B platform',
  jurisdictions: ['j-nvr', 'j-vrd'],
  dataCategories: ['Customer account records', 'Audit metadata'],
  processingLocations: ['Novara region (customer records)', 'Veridia region (customer records)', 'Central security operations (audit review)'],
  crossBorderNeeds:
    'Central security team requires authorized access to audit events originating in every region, including regions outside the jurisdiction where a region stores customer records.',
  objectives:
    'Preserve regional storage of customer records while retaining centralized audit visibility; separate customer data from audit metadata where possible.',
  pastedExcerpts: '',
  createdAt: new Date().toISOString(),
};

const now = () => new Date().toISOString();

export const DEMO_SOURCES: EvidenceSource[] = [
  {
    id: 's-nvr-01',
    title: 'Novara Regional Records Policy (fictional internal policy)',
    jurisdiction: 'j-nvr',
    sourceType: 'Internal policy',
    sectionId: 'NVR-POL §4.1 (fictional)',
    exactText:
      'Customer account records originating in the Novara region must remain within the designated regional infrastructure and must not be transferred outside the region. [Fictional demonstration text — not a real policy or law.]',
    notes: 'Illustrative scenario text created for this demo. Treat scope and currency as unverified.',
    status: 'illustrative-demo',
    addedAt: now(),
  },
  {
    id: 's-vrd-01',
    title: 'Veridia Central Audit Directive (fictional internal directive)',
    jurisdiction: 'j-vrd',
    sourceType: 'Internal policy',
    sectionId: 'VRD-DIR §2.3 (fictional)',
    exactText:
      'Authorized members of the central security function must be able to access audit events produced in all operating regions, including events describing activity in other jurisdictions. [Fictional demonstration text — not a real policy or law.]',
    notes: 'Illustrative scenario text created for this demo. Treat scope and currency as unverified.',
    status: 'illustrative-demo',
    addedAt: now(),
  },
];

export const DEMO_REQUIREMENTS: Requirement[] = [
  {
    id: 'r-nvr-res',
    label: 'Customer records remain within the Novara region',
    jurisdiction: 'j-nvr',
    kind: 'data-residency',
    description: 'Regional storage expectation covering customer account records held in Novara infrastructure.',
    sourceIds: ['s-nvr-01'],
    confidence: 'evidence-backed',
  },
  {
    id: 'r-vrd-audit',
    label: 'Authorized cross-region audit access',
    jurisdiction: 'j-vrd',
    kind: 'audit-access',
    description: 'Central security team expects to read audit events from every operating region.',
    sourceIds: ['s-vrd-01'],
    confidence: 'evidence-backed',
  },
  {
    id: 'r-vrd-del',
    label: 'Customer records deleted on request within a defined period',
    jurisdiction: 'j-vrd',
    kind: 'deletion',
    description: 'Assumed deletion expectation for customer records. No supplied evidence text yet.',
    sourceIds: [],
    confidence: 'assumed',
  },
  {
    id: 'r-nvr-ac',
    label: 'Least-privilege access to regional infrastructure',
    jurisdiction: 'j-nvr',
    kind: 'access-control',
    description: 'Assumed access-control expectation. No supplied evidence text yet.',
    sourceIds: [],
    confidence: 'assumed',
  },
];

export const DEMO_CONFLICTS: Conflict[] = [
  {
    id: 'c-001',
    reqA: 'r-nvr-res',
    reqB: 'r-vrd-audit',
    classification: 'potential-regulatory-tension',
    severity: 'high',
    affectedComponents: ['c-crs', 'c-aep', 'c-cac'],
    whyMightInteract:
      'Centralized audit access may require reading event data from the Novara region. If audit events carry customer-record content, that access path could be read as moving customer records outside the region, while the audit directive expects full cross-region visibility.',
    practicalImpact:
      'The security team may lose centralized visibility, or the regional storage expectation may be breached, depending on how audit events are implemented and where their content is read.',
    proposedMitigation: 'See decision records for regional storage with a controlled audit gateway, or pseudonymized audit events.',
    remainingUncertainty:
      'Both excerpts are fictional demo text. Whether a real audit-event pathway constitutes a "transfer of customer records" depends on the actual legal texts and their interpretation — verification required.',
  },
  {
    id: 'c-002',
    reqA: 'r-vrd-del',
    reqB: 'r-vrd-audit',
    classification: 'unverified-hypothesis',
    severity: 'medium',
    affectedComponents: ['c-aep', 'c-crs'],
    whyMightInteract:
      'If audit events embed customer-record content, deleting customer records may not remove that content from audit trails, or audit retention expectations may resist deletion.',
    practicalImpact: 'Possible tension between deletion expectations and audit trail retention.',
    proposedMitigation: 'See decision records for separating operational and audit data paths with deletion-aware redaction.',
    remainingUncertainty:
      'No supplied evidence text exists for the deletion expectation. Evidence unavailable — verification required.',
  },
  {
    id: 'c-003',
    reqA: 'r-nvr-res',
    reqB: 'r-nvr-ac',
    classification: 'unverified-hypothesis',
    severity: 'low',
    affectedComponents: ['c-acs', 'c-cac'],
    whyMightInteract:
      'A cross-region audit gateway broadens who can read regional event data. Without evidence on least-privilege scope, the interaction is unknown.',
    practicalImpact: 'Possibly none; possibly access-control scope conflicts with gateway access.',
    proposedMitigation: 'Role-based access controls with documented exceptions (see decision records).',
    remainingUncertainty: 'No supplied evidence text for least-privilege scope. Evidence unavailable — verification required.',
  },
];

export const DEMO_DECISIONS: ArchitectureDecisionRecord[] = [
  {
    id: 'adr-001',
    conflictId: 'c-001',
    title: 'Regional data stores with a controlled cross-border audit gateway',
    relatedConflictIds: ['c-001'],
    status: 'Proposed',
    selectedOptionId: 'opt-a',
    options: [
      {
        id: 'opt-a',
        name: 'Regional stores + controlled audit gateway (metadata only)',
        technicalApproach:
          'Keep customer records in regional stores. Emit audit events that carry only metadata (actor role, action, resource class, region) — never customer-record content — through a controlled gateway that the central console reads.',
        preservesRequirements: [
          'Regional storage of customer records (r-nvr-res)',
          'Central audit visibility over event metadata (r-vrd-audit)',
        ],
        reducesConflictHow:
          'If audit events contain no customer-record content, cross-region audit access arguably no longer moves customer records across the border. This is an engineering assumption to verify, not a legal conclusion.',
        affectedComponents: ['c-crs', 'c-aep', 'c-cac'],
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
          'Gateway becomes a high-value target; requires hardened authentication and audit-of-audit logging.',
        ],
        legalReviewQuestions: [
          'Does the actual regional policy define "customer records" to include audit metadata about them?',
          'Does the audit directive accept metadata-only access as satisfying its access expectation?',
        ],
      },
      {
        id: 'opt-b',
        name: 'Pseudonymized audit events replicated centrally',
        technicalApproach:
          'Replace customer identifiers in audit events with rotation-based pseudonyms before replication to a central store; keep the mapping keys inside the originating region only.',
        preservesRequirements: [
          'Regional storage of re-identification keys (r-nvr-res)',
          'Central audit visibility over pseudonymized events (r-vrd-audit)',
        ],
        reducesConflictHow:
          'Pseudonymization may place replicated events outside the definition of customer records, while preserving central analysis over event patterns.',
        affectedComponents: ['c-aep', 'c-cac', 'c-acs'],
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
      },
    ],
  },
  {
    id: 'adr-002',
    conflictId: 'c-002',
    title: 'Separate operational and audit data paths with deletion-aware redaction',
    relatedConflictIds: ['c-002'],
    status: 'Needs Review',
    selectedOptionId: 'opt-a',
    options: [
      {
        id: 'opt-a',
        name: 'Crypto-shredding of audit events on deletion',
        technicalApproach:
          'Encrypt audit event content with per-customer keys. When a customer record is deleted, destroy the key, making embedded content unreadable while retaining the audit trail’s existence.',
        preservesRequirements: ['Deletion expectation for customer records (r-vrd-del)', 'Audit trail retention (r-vrd-audit)'],
        reducesConflictHow: 'Deletion renders embedded customer content unreadable without rewriting immutable audit logs.',
        affectedComponents: ['c-crs', 'c-aep'],
        implementationSteps: [
          'Add per-customer key management to the record store.',
          'Wire key destruction into the deletion workflow.',
          'Document that audit events may retain existence metadata after deletion.',
        ],
        tradeoffs: [
          'Existence of an audit trail may itself be disclosive.',
          'Key management adds operational burden and recovery trade-offs.',
        ],
        securityPrivacyImplications: ['Key destruction must be verifiable; backups of keys would defeat the control.'],
        legalReviewQuestions: [
          'Does the actual deletion expectation accept unreadable-but-present audit content as deleted?',
        ],
      },
      {
        id: 'opt-b',
        name: 'Deletion propagation with audit redaction jobs',
        technicalApproach:
          'Run scheduled redaction jobs that rewrite or drop customer content from audit stores after a deletion event, within defined latency bounds.',
        preservesRequirements: ['Deletion expectation for customer records (r-vrd-del)'],
        reducesConflictHow: 'Actively removes customer content from audit stores after deletion.',
        affectedComponents: ['c-aep', 'c-crs'],
        implementationSteps: ['Build a deletion event bus.', 'Implement redaction workers per audit store.', 'Monitor redaction latency.'],
        tradeoffs: ['Eventual consistency: content persists until the job runs.', 'Rewriting audit stores may itself conflict with audit integrity expectations.'],
        securityPrivacyImplications: ['Redaction must be tamper-evident to preserve audit trust.'],
        legalReviewQuestions: ['Does the audit directive permit redaction of retained events?'],
      },
    ],
  },
  {
    id: 'adr-003',
    conflictId: 'c-003',
    title: 'Role-based access controls with documented exception approvals',
    relatedConflictIds: ['c-003'],
    status: 'Proposed',
    selectedOptionId: null,
    options: [
      {
        id: 'opt-a',
        name: 'RBAC + documented exception process',
        technicalApproach:
          'Scope gateway access by role and region. Any exception is time-boxed, logged, and requires a recorded approval.',
        preservesRequirements: ['Least-privilege access (r-nvr-ac)', 'Central audit visibility (r-vrd-audit)'],
        reducesConflictHow: 'Limits who can read regional event data and makes exceptions reviewable instead of silent.',
        affectedComponents: ['c-acs', 'c-cac'],
        implementationSteps: ['Define gateway roles.', 'Implement approval workflow.', 'Log every access decision.'],
        tradeoffs: ['Slower access for incident response.', 'Approval workflow needs an owner.'],
        securityPrivacyImplications: ['Exceptions are the primary risk surface and must be monitored.'],
        legalReviewQuestions: ['Do the actual texts impose conditions on who may access audit data?'],
      },
    ],
  },
];

export const DEMO_EDGES: GraphEdge[] = [
  { id: 'e-01', source: 'j-nvr', target: 'r-nvr-res', type: 'applies-to' },
  { id: 'e-02', source: 'j-nvr', target: 'r-nvr-ac', type: 'applies-to' },
  { id: 'e-03', source: 'j-vrd', target: 'r-vrd-audit', type: 'applies-to' },
  { id: 'e-04', source: 'j-vrd', target: 'r-vrd-del', type: 'applies-to' },
  { id: 'e-05', source: 's-nvr-01', target: 'r-nvr-res', type: 'supports' },
  { id: 'e-06', source: 's-vrd-01', target: 'r-vrd-audit', type: 'supports' },
  { id: 'e-07', source: 'r-nvr-res', target: 'c-crs', type: 'applies-to' },
  { id: 'e-08', source: 'r-vrd-audit', target: 'c-aep', type: 'applies-to' },
  { id: 'e-09', source: 'r-vrd-audit', target: 'c-cac', type: 'applies-to' },
  { id: 'e-10', source: 'r-vrd-del', target: 'c-crs', type: 'applies-to' },
  { id: 'e-11', source: 'r-nvr-ac', target: 'c-acs', type: 'applies-to' },
  { id: 'e-12', source: 'r-nvr-res', target: 'r-vrd-audit', type: 'potentially-conflicts-with' },
  { id: 'e-13', source: 'r-vrd-del', target: 'r-vrd-audit', type: 'potentially-conflicts-with' },
  { id: 'e-14', source: 'r-nvr-ac', target: 'r-vrd-audit', type: 'potentially-conflicts-with' },
  { id: 'e-15', source: 'c-001', target: 'r-nvr-res', type: 'depends-on' },
  { id: 'e-16', source: 'c-001', target: 'r-vrd-audit', type: 'depends-on' },
  { id: 'e-17', source: 'c-002', target: 'r-vrd-del', type: 'depends-on' },
  { id: 'e-18', source: 'c-002', target: 'r-vrd-audit', type: 'depends-on' },
  { id: 'e-19', source: 'c-003', target: 'r-nvr-ac', type: 'depends-on' },
  { id: 'e-20', source: 'c-003', target: 'r-vrd-audit', type: 'depends-on' },
  { id: 'e-21', source: 'c-crs', target: 'adr-001', type: 'mitigated-by', resolved: true },
  { id: 'e-22', source: 'c-001', target: 'adr-001', type: 'mitigated-by', resolved: true },
  { id: 'e-23', source: 'c-002', target: 'adr-002', type: 'mitigated-by', resolved: true },
  { id: 'e-24', source: 'c-003', target: 'adr-003', type: 'mitigated-by', resolved: true },
];

export const DEMO_NODE_EXTRA: { id: string; kind: 'jurisdiction' | 'source' | 'conflict' | 'mitigation'; label: string; meta?: string }[] = [
  { id: 'j-nvr', kind: 'jurisdiction', label: 'Novara Federation', meta: 'Fictional jurisdiction (demo)' },
  { id: 'j-vrd', kind: 'jurisdiction', label: 'Republic of Veridia', meta: 'Fictional jurisdiction (demo)' },
  { id: 's-nvr-01', kind: 'source', label: 'Novara Regional Records Policy', meta: 'Illustrative demo source' },
  { id: 's-vrd-01', kind: 'source', label: 'Veridia Central Audit Directive', meta: 'Illustrative demo source' },
  { id: 'c-001', kind: 'conflict', label: 'Regional storage vs centralized audit access', meta: 'Potential regulatory tension' },
  { id: 'c-002', kind: 'conflict', label: 'Deletion vs audit trail retention', meta: 'Unverified hypothesis' },
  { id: 'c-003', kind: 'conflict', label: 'Gateway access vs least-privilege scope', meta: 'Unverified hypothesis' },
  { id: 'adr-001', kind: 'mitigation', label: 'ADR-001 Regional stores + audit gateway', meta: 'Proposed' },
  { id: 'adr-002', kind: 'mitigation', label: 'ADR-002 Separate data paths + redaction', meta: 'Needs Review' },
  { id: 'adr-003', kind: 'mitigation', label: 'ADR-003 RBAC + exceptions', meta: 'Proposed' },
];
