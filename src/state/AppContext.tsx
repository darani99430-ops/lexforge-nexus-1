import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type {
  Investigation,
  EvidenceSource,
  Requirement,
  ProductComponent,
  GraphEdge,
  Conflict,
  ArchitectureDecisionRecord,
  AmendmentSimulationInput,
  AmendmentSimulationResult,
  InvestigationBaseline,
  InvestigationStore,
  WorkspaceId,
  JurisdictionInfo,
  EvidenceStatusKey,
  SourceType,
  RequirementKind,
  DecisionStatus,
} from '../types';
import {
  runAnalysis,
  runSimulation,
  takeSnapshot,
  uid,
} from '../engine';

interface AppContextType extends InvestigationStore {
  // navigation
  workspace: WorkspaceId;
  setWorkspace: (w: WorkspaceId) => void;
  // data mutations
  setInvestigation: (inv: Investigation) => void;
  addSource: (s: Omit<EvidenceSource, 'id' | 'addedAt'>) => EvidenceSource;
  removeSource: (id: string) => { affectedRequirements: Requirement[] };
  linkSourceToRequirement: (sourceId: string, reqId: string) => void;
  addRequirement: (r: Omit<Requirement, 'id'>) => Requirement;
  removeRequirement: (id: string) => void;
  runInvestigationAnalysis: () => void;
  updateDecisionStatus: (adrId: string, status: DecisionStatus) => void;
  selectDecisionOption: (adrId: string, optionId: string) => void;
  startSimulation: (input: AmendmentSimulationInput) => void;
  resetToBaseline: () => void;
  resetAll: () => void;
  loadDemo: () => void;
  hasBaseline: boolean;
  isDemo: boolean;
  // read helpers
  jurisdictionName: (id: string) => string;
  requirementById: (id: string) => Requirement | undefined;
  sourceById: (id: string) => EvidenceSource | undefined;
  componentById: (id: string) => ProductComponent | undefined;
  conflictById: (id: string) => Conflict | undefined;
}

const AppContext = createContext<AppContextType | null>(null);

const EMPTY: InvestigationStore = {
  investigation: null,
  sources: [],
  requirements: [],
  components: [],
  edges: [],
  conflicts: [],
  decisions: [],
  baseline: null,
  simulation: null,
  analysisRun: false,
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<InvestigationStore>(EMPTY);
  const [workspace, setWorkspaceState] = useState<WorkspaceId>('setup');
  const [isDemo, setIsDemo] = useState(false);

  const setWorkspace = useCallback((w: WorkspaceId) => setWorkspaceState(w), []);

  const setInvestigation = useCallback((inv: Investigation) => {
    setStore((s) => ({ ...s, investigation: inv, analysisRun: false, simulation: null }));
  }, []);

  const addSource = useCallback((s: Omit<EvidenceSource, 'id' | 'addedAt'>): EvidenceSource => {
    const src: EvidenceSource = { ...s, id: uid('src'), addedAt: new Date().toISOString() };
    setStore((st) => {
      // attach to requirements in the same jurisdiction that lack evidence
      const updatedReqs = st.requirements.map((r) =>
        r.jurisdiction === src.jurisdiction && r.confidence === 'assumed' && matchesRequirement(r, src)
          ? { ...r, sourceIds: [...r.sourceIds, src.id], confidence: 'evidence-backed' }
          : r
      );
      return { ...st, sources: [...st.sources, src], requirements: updatedReqs };
    });
    return src;
  }, []);

  const removeSource = useCallback((id: string): { affectedRequirements: Requirement[] } => {
    let affected: Requirement[] = [];
    setStore((st) => {
      const affectedReqs = st.requirements.filter((r) => r.sourceIds.includes(id));
      affected = affectedReqs;
      const reqs = st.requirements.map((r) => {
        if (!r.sourceIds.includes(id)) return r;
        const sourceIds = r.sourceIds.filter((sid) => sid !== id);
        return { ...r, sourceIds, confidence: sourceIds.length ? r.confidence : ('assumed' as const) };
      });
      const conflicts = st.conflicts.map((c) => ({
        ...c,
        remainingUncertainty: affectedReqs.some((r) => r.id === c.reqA || r.id === c.reqB)
          ? `A linked evidence source was removed from this investigation. ${affectedReqs
              .filter((r) => r.id === c.reqA || r.id === c.reqB)
              .map((r) => `"${r.label}"`)
              .join(', ')} no longer has supplied text. Evidence unavailable — verification required. ${c.remainingUncertainty}`
          : c.remainingUncertainty,
      }));
      return { ...st, sources: st.sources.filter((s) => s.id !== id), requirements: reqs, conflicts };
    });
    return { affectedRequirements: affected };
  }, []);

  const linkSourceToRequirement = useCallback((sourceId: string, reqId: string) => {
    setStore((st) => ({
      ...st,
      requirements: st.requirements.map((r) =>
        r.id === reqId && !r.sourceIds.includes(sourceId)
          ? { ...r, sourceIds: [...r.sourceIds, sourceId], confidence: 'evidence-backed' }
          : r
      ),
    }));
  }, []);

  const addRequirement = useCallback((r: Omit<Requirement, 'id'>): Requirement => {
    const req: Requirement = { ...r, id: uid('req') };
    setStore((st) => ({
      ...st,
      requirements: [...st.requirements, req],
      analysisRun: false,
    }));
    return req;
  }, []);

  const removeRequirement = useCallback((id: string) => {
    setStore((st) => {
      const edges = st.edges.filter((e) => e.source !== id && e.target !== id);
      const conflicts = st.conflicts.filter((c) => c.reqA !== id && c.reqB !== id);
      return { ...st, requirements: st.requirements.filter((r) => r.id !== id), edges, conflicts, analysisRun: false };
    });
  }, []);

  const runInvestigationAnalysis = useCallback(() => {
    setStore((st) => {
      if (!st.investigation) return st;
      const result = runAnalysis({
        investigation: st.investigation,
        sources: st.sources,
        requirements: st.requirements,
        components: st.components,
        jurisdictions: currentJurisdictions(st),
        demoMode: isDemo,
      });
      return {
        ...st,
        conflicts: result.conflicts,
        decisions: result.decisions,
        edges: result.edges,
        analysisRun: true,
        simulation: null,
      };
    });
    setIsDemo((d) => d); // no-op, keeps lint happy
  }, [isDemo]);

  const updateDecisionStatus = useCallback((adrId: string, status: DecisionStatus) => {
    setStore((st) => ({
      ...st,
      decisions: st.decisions.map((d) => (d.id === adrId ? { ...d, status } : d)),
      baseline: st.analysisRun && !st.simulation ? { ...st.baseline!, decisions: st.baseline!.decisions.map((d) => (d.id === adrId ? { ...d, status } : d)) } : st.baseline,
    }));
  }, []);

  const selectDecisionOption = useCallback((adrId: string, optionId: string) => {
    setStore((st) => ({
      ...st,
      decisions: st.decisions.map((d) => (d.id === adrId ? { ...d, selectedOptionId: optionId } : d)),
    }));
  }, []);

  const startSimulation = useCallback((input: AmendmentSimulationInput) => {
    setStore((st) => {
      if (!st.investigation) return st;
      const snapshot: InvestigationBaseline = st.baseline && !st.simulation ? st.baseline : takeSnapshot(st.conflicts, st.decisions);
      const result = runSimulation(input, st.investigation, st.sources, st.requirements, st.conflicts, st.decisions, snapshot);
      return { ...st, baseline: snapshot, simulation: result };
    });
  }, []);

  const resetToBaseline = useCallback(() => {
    setStore((st) => {
      if (!st.baseline) return st;
      return { ...st, conflicts: st.baseline.conflicts, decisions: st.baseline.decisions, simulation: null };
    });
  }, []);

  const resetAll = useCallback(() => {
    setStore(EMPTY);
    setIsDemo(false);
    setWorkspaceState('setup');
  }, []);

  const loadDemo = useCallback(() => {
    import('../demo').then((m) => {
      const investigation = { ...m.DEMO_INVESTIGATION, createdAt: new Date().toISOString() };
      const components = m.DEMO_COMPONENTS;
      const sources = m.DEMO_SOURCES;
      const requirements = m.DEMO_REQUIREMENTS;
      const jurisdictions = m.DEMO_JURISDICTIONS;
      const { conflicts, decisions, edges } = runAnalysis({
        investigation,
        sources,
        requirements,
        components,
        jurisdictions,
        demoMode: true,
      });
      setStore({
        investigation,
        sources,
        requirements,
        components,
        conflicts,
        decisions,
        edges,
        baseline: null,
        simulation: null,
        analysisRun: true,
      });
      setIsDemo(true);
      setWorkspaceState('explorer');
    });
  }, []);

  const jurisdictionName = useCallback(
    (id: string) => currentJurisdictions(store).find((j) => j.id === id)?.name ?? 'Unspecified jurisdiction',
    [store]
  );

  const requirementById = useCallback((id: string) => store.requirements.find((r) => r.id === id), [store]);
  const sourceById = useCallback((id: string) => store.sources.find((s) => s.id === id), [store]);
  const componentById = useCallback((id: string) => store.components.find((c) => c.id === id), [store]);
  const conflictById = useCallback((id: string) => store.conflicts.find((c) => c.id === id), [store]);

  const hasBaseline = !!store.baseline;

  return (
    <AppContext.Provider
      value={{
        ...store,
        workspace,
        setWorkspace,
        setInvestigation,
        addSource,
        removeSource,
        linkSourceToRequirement,
        addRequirement,
        removeRequirement,
        runInvestigationAnalysis,
        updateDecisionStatus,
        selectDecisionOption,
        startSimulation,
        resetToBaseline,
        resetAll,
        loadDemo,
        hasBaseline,
        isDemo,
        jurisdictionName,
        requirementById,
        sourceById,
        componentById,
        conflictById,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

function currentJurisdictions(st: InvestigationStore): JurisdictionInfo[] {
  if (!st.investigation) return [];
  return st.investigation.jurisdictions.map((id, i) => ({
    id,
    name: humanJurisdictionName(id, i),
    authority: 'User-supplied jurisdiction',
  }));
}

function humanJurisdictionName(id: string, index: number): string {
  return id || `Jurisdiction ${index + 1}`;
}

function matchesRequirement(r: Requirement, s: EvidenceSource): boolean {
  // very light heuristic: kind keywords in source text
  const kindWords: Record<RequirementKind, string[]> = {
    'data-residency': ['resid', 'region', 'within the region', 'not be transferred', 'local storage'],
    'audit-access': ['audit', 'log', 'central', 'cross-region', 'access to'],
    deletion: ['delet', 'retention', 'erase', 'removal'],
    'breach-notification': ['breach', 'notif', 'incident'],
    'access-control': ['access', 'least privilege', 'role', 'authoriz'],
    other: [],
  };
  const words = kindWords[r.kind] ?? [];
  const text = (s.exactText + ' ' + (s.notes ?? '')).toLowerCase();
  return words.some((w) => text.includes(w));
}

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
