import { AppProvider, useApp } from './state/AppContext';
import { AppShell } from './components/AppShell';
import { InvestigationWizard } from './components/InvestigationWizard';
import { EvidenceVault } from './components/EvidenceVault';
import { RuleExplorer } from './components/RuleExplorer';
import { ConflictInspector } from './components/ConflictInspector';
import { ArchitectureStudio } from './components/ArchitectureStudio';
import { AmendmentSimulator } from './components/AmendmentSimulator';
import { ReportWorkspace } from './components/ReportWorkspace';
import type { WorkspaceId } from './types';

function WorkspaceRouter() {
  const { workspace } = useApp();
  switch (workspace as WorkspaceId) {
    case 'setup':
      return <InvestigationWizard />;
    case 'evidence':
      return <EvidenceVault />;
    case 'explorer':
      return (
        <div className="space-y-8">
          <RuleExplorer />
          <ConflictInspector />
        </div>
      );
    case 'architecture':
      return <ArchitectureStudio />;
    case 'simulator':
      return <AmendmentSimulator />;
    case 'report':
      return <ReportWorkspace />;
    default:
      return <InvestigationWizard />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <AppShell>
        <WorkspaceRouter />
      </AppShell>
    </AppProvider>
  );
}
