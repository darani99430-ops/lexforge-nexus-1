import type {
  Investigation,
  EvidenceSource,
  Requirement,
  Conflict,
  ArchitectureDecisionRecord,
  AmendmentSimulationResult,
} from './types';
import { CONFLICT_CLASSIFICATION_META, EVIDENCE_STATUSES } from './types';
import { DISCLAIMER } from './engine';

export interface ReportSection {
  heading: string;
  body: string;
}

interface ReportInput {
  investigation: Investigation | null;
  sources: EvidenceSource[];
  requirements: Requirement[];
  conflicts: Conflict[];
  decisions: ArchitectureDecisionRecord[];
  simulation: AmendmentSimulationResult | null;
  jurisdictionName: (id: string) => string;
  sourceById: (id: string) => EvidenceSource | undefined;
  requirementById: (id: string) => Requirement | undefined;
  componentById: (id: string) => { name: string } | undefined;
}

const divider = '──────────────────────────────────────────────';

export function buildReportSections(input: ReportInput): ReportSection[] {
  const { investigation } = input;
  if (!investigation) return [];

  const sections: ReportSection[] = [];

  // 1. Executive summary
  const conflictCounts = new Map<string, number>();
  for (const c of input.conflicts) {
    conflictCounts.set(c.classification, (conflictCounts.get(c.classification) ?? 0) + 1);
  }
  const summaryLines = [
    `Investigation "${investigation.title}" examined how ${investigation.jurisdictions.length} jurisdiction(s), ${input.requirements.length} requirement(s), and ${input.sources.length} evidence source(s) interact with the proposed feature.`,
    ...[...conflictCounts.entries()].map(([k, n]) => `• ${CONFLICT_CLASSIFICATION_META[k as keyof typeof CONFLICT_CLASSIFICATION_META].label}: ${n}`),
    input.conflicts.length === 0
      ? 'No requirement-pair tensions were identified by the deterministic analysis. This is not a finding that no conflict exists — it reflects the patterns and evidence supplied.'
      : 'These classifications come from a deterministic pattern analysis over the supplied evidence. They are not legal findings.',
    `${input.decisions.length} architecture decision record(s) were drafted. ${input.simulation ? 'An amendment simulation was run.' : 'No amendment simulation has been run.'}`,
  ];
  sections.push({ heading: '1. Executive Summary', body: summaryLines.join('\n') });

  // 2. Scope
  sections.push({
    heading: '2. Investigation Scope',
    body: [
      `Feature: ${investigation.featureDescription}`,
      `Industry: ${investigation.industry}`,
      `Data categories: ${investigation.dataCategories.join(', ') || 'Unspecified'}`,
      `Processing locations: ${investigation.processingLocations.join(', ') || 'Unspecified'}`,
      `Cross-border access requirements: ${investigation.crossBorderNeeds}`,
      investigation.objectives ? `Compliance objectives: ${investigation.objectives}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  });

  // 3. Jurisdictions and product components
  const jurisdictionsBody = investigation.jurisdictions
    .map((j) => `• ${input.jurisdictionName(j)}`)
    .join('\n');
  const compNames = Array.from(new Set(input.conflicts.flatMap((c) => c.affectedComponents)))
    .map((id) => input.componentById(id)?.name ?? id);
  sections.push({
    heading: '3. Jurisdictions and Product Components',
    body: `Jurisdictions:\n${jurisdictionsBody}\n\nComponents referenced by findings:\n${compNames.length ? compNames.map((n) => `• ${n}`).join('\n') : '• None identified'}`,
  });

  // 4. Requirement and relationship map
  const reqLines = input.requirements.map((r) => {
    const srcs = r.sourceIds
      .map((sid) => {
        const s = input.sourceById(sid);
        return s ? `"${s.title}"` : '(removed source)';
      })
      .join(', ');
    return `• [${r.id}] ${r.label} — ${input.jurisdictionName(r.jurisdiction)} (${r.kind})\n  Evidence: ${
      r.sourceIds.length ? srcs : EVIDENCE_STATUSES['evidence-unavailable'].label
    } · Status: ${r.confidence === 'evidence-backed' ? 'evidence-backed' : 'assumed'}`;
  });
  sections.push({ heading: '4. Requirement and Relationship Map', body: reqLines.join('\n') || 'No requirements recorded.' });

  // 5. Conflicts and evidence
  const conflictLines = input.conflicts.map((c) => {
    const rA = input.requirementById(c.reqA);
    const rB = input.requirementById(c.reqB);
    const exA = (rA?.sourceIds ?? [])
      .map((sid) => {
        const s = input.sourceById(sid);
        return s ? `\n    Excerpt (${s.title}${s.sectionId ? ` ${s.sectionId}` : ''}, ${EVIDENCE_STATUSES[s.status].label}):\n    "${s.exactText}"` : '';
      })
      .join('');
    const exB = (rB?.sourceIds ?? [])
      .map((sid) => {
        const s = input.sourceById(sid);
        return s ? `\n    Excerpt (${s.title}${s.sectionId ? ` ${s.sectionId}` : ''}, ${EVIDENCE_STATUSES[s.status].label}):\n    "${s.exactText}"` : '';
      })
      .join('');
    return [
      `Conflict ${c.id} — ${CONFLICT_CLASSIFICATION_META[c.classification].label} · severity: ${c.severity}`,
      `  Requirement A: ${rA?.label ?? c.reqA} (${rA ? input.jurisdictionName(rA.jurisdiction) : 'unknown'})${exA}`,
      `  Requirement B: ${rB?.label ?? c.reqB} (${rB ? input.jurisdictionName(rB.jurisdiction) : 'unknown'})${exB}`,
      `  Why they might interact: ${c.whyMightInteract}`,
      `  Affected components: ${c.affectedComponents.map((id) => input.componentById(id)?.name ?? id).join(', ')}`,
      `  Practical impact: ${c.practicalImpact}`,
      `  Proposed mitigation: ${c.proposedMitigation}`,
      `  Remaining uncertainty: ${c.remainingUncertainty}`,
    ].join('\n');
  });
  sections.push({
    heading: '5. Potential Conflicts and Evidence',
    body: conflictLines.join(`\n${divider}\n`) || 'No conflicts identified from available evidence and patterns.',
  });

  // 6. ADRs
  const adrLines = input.decisions.map((d) => {
    const opt = d.options.find((o) => o.id === d.selectedOptionId) ?? d.options[0];
    return [
      `${d.id} — ${d.title} [status: ${d.status}]`,
      `  Addresses conflicts: ${d.relatedConflictIds.join(', ')}`,
      `  Approach: ${opt?.technicalApproach ?? '—'}`,
      `  Trade-offs: ${opt?.tradeoffs.join(' | ') ?? '—'}`,
      `  Legal review questions: ${opt?.legalReviewQuestions.join(' | ') ?? '—'}`,
    ].join('\n');
  });
  sections.push({
    heading: '6. Architecture Decision Records',
    body:
      adrLines.join(`\n${divider}\n`) +
      '\n\nAccepting an ADR reflects an engineering choice only. It does not mean the approach achieves compliance.',
  });

  // 7. Simulation
  if (input.simulation) {
    const sim = input.simulation;
    const changeLines = sim.changes.map((c) => `• ${c.title}\n    Before: ${c.before}\n    After (simulated): ${c.after}`);
    sections.push({
      heading: '7. Amendment Simulation',
      body: [
        'HYPOTHETICAL AMENDMENT — SIMULATION ONLY — NOT ACTUAL LAW.',
        `Simulated amendment: "${sim.input.description}"`,
        `Jurisdiction: ${sim.input.jurisdiction} · Area: ${sim.input.affectedArea}${sim.input.effectiveDate ? ` · Simulated effective date: ${sim.input.effectiveDate}` : ''}`,
        `Baseline snapshot preserved: ${sim.snapshotId}`,
        '',
        'Changes derived from the simulated assumption:',
        changeLines.join('\n') || 'No changes identified.',
        '',
        'Unresolved questions:',
        sim.unresolvedQuestions.map((q) => `• ${q}`).join('\n') || 'None recorded.',
      ].join('\n'),
    });
  } else {
    sections.push({
      heading: '7. Amendment Simulation',
      body: 'No amendment simulation has been run in this investigation.',
    });
  }

  // 8. Unresolved questions
  const unresolved: string[] = [];
  for (const r of input.requirements) {
    if (r.sourceIds.length === 0) {
      unresolved.push(`Requirement "${r.label}" has no supplied evidence text. ${EVIDENCE_STATUSES['evidence-unavailable'].label}.`);
    }
  }
  for (const c of input.conflicts) {
    if (c.classification !== 'evidence-supported-incompatibility') {
      unresolved.push(`Conflict ${c.id}: ${c.remainingUncertainty}`);
    }
  }
  if (input.sources.length === 0) {
    unresolved.push('No evidence sources were supplied at all. Every classification rests on assumed requirements only.');
  }
  sections.push({
    heading: '8. Unresolved Questions',
    body: unresolved.map((u) => `• ${u}`).join('\n') || 'None recorded.',
  });

  // 9. Limitations
  sections.push({
    heading: '9. Limitations and Disclaimer',
    body: [
      '• This report was produced by a deterministic compliance-engineering tool. No AI agent, live legal database, or legal professional reviewed these findings.',
      '• All evidence was supplied by the user or provided as illustrative demo data. Nothing was independently verified.',
      '• Missing evidence was not interpreted as proof that a conflict does or does not exist.',
      '• No statutory quotation, citation, section number, or source URL in this report was invented by the tool. Excerpts appear exactly as supplied, with their supplied statuses.',
      '',
      DISCLAIMER,
    ].join('\n'),
  });

  return sections;
}
