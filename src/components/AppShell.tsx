import type { ReactNode } from 'react';
import { useApp } from '../state/AppContext';
import type { WorkspaceId } from '../types';
import { DISCLAIMER } from '../engine';
import { AlertTriangle, RotateCcw } from 'lucide-react';

const WORKSPACES: { id: WorkspaceId; label: string; step: number }[] = [
  { id: 'setup', label: 'Setup', step: 1 },
  { id: 'evidence', label: 'Evidence', step: 2 },
  { id: 'explorer', label: 'Explorer', step: 3 },
  { id: 'architecture', label: 'Architecture', step: 4 },
  { id: 'simulator', label: 'Simulator', step: 5 },
  { id: 'report', label: 'Report', step: 6 },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { workspace, setWorkspace, investigation, isDemo, resetAll, hasBaseline, simulation } = useApp();

  const completed = {
    setup: !!investigation,
    evidence: !!investigation && investigation.jurisdictions.length >= 2,
    explorer: !!investigation,
    architecture: !!investigation,
    simulator: !!investigation,
    report: !!investigation,
  } as const;

  return (
    <div className="min-h-screen bg-navy-800 text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-navy-500 bg-navy-900">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 md:px-6">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-lg font-bold tracking-tight text-ink">LexForge</span>
            <span className="font-display text-lg font-bold tracking-tight text-teal">Nexus</span>
            <span className="label-xs ml-2 hidden md:inline">Regulatory Intelligence Workbench</span>
          </div>
          <nav className="flex items-center gap-1" aria-label="Workspace navigation">
            {WORKSPACES.map((w) => (
              <button
                key={w.id}
                onClick={() => setWorkspace(w.id)}
                aria-current={workspace === w.id ? 'page' : undefined}
                className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                  workspace === w.id ? 'bg-navy-600 text-teal' : 'text-ink-dim hover:bg-navy-700 hover:text-ink'
                }`}
              >
                {w.label}
              </button>
            ))}
            {(investigation || isDemo) && (
              <button
                onClick={resetAll}
                title="Reset investigation"
                className="ml-2 rounded p-1.5 text-ink-faint hover:bg-navy-700 hover:text-coral"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </nav>
        </div>

        {/* Investigation progress rail */}
        <div className="border-t border-navy-500 bg-navy-700/60">
          <div className="mx-auto flex max-w-[1600px] items-center gap-2 overflow-x-auto px-4 py-2 md:px-6">
            {WORKSPACES.map((w, i) => (
              <div key={w.id} className="flex items-center gap-2">
                <button
                  onClick={() => setWorkspace(w.id)}
                  className="group flex items-center gap-2"
                  title={w.label}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border text-[0.625rem] font-semibold transition-colors ${
                      completed[w.id]
                        ? 'border-teal bg-teal text-navy-900'
                        : workspace === w.id
                          ? 'border-teal text-teal'
                          : 'border-navy-400 text-ink-faint group-hover:border-teal group-hover:text-teal'
                    }`}
                  >
                    {completed[w.id] ? '✓' : w.step}
                  </span>
                  <span
                    className={`whitespace-nowrap text-xs font-medium ${
                      workspace === w.id ? 'text-ink' : 'text-ink-faint group-hover:text-ink-dim'
                    }`}
                  >
                    {w.label}
                  </span>
                </button>
                {i < WORKSPACES.length - 1 && <span className="h-px w-4 bg-navy-500 md:w-6" />}
              </div>
            ))}
            {isDemo && (
              <span className="mono ml-auto hidden whitespace-nowrap rounded border border-amber/30 bg-amber/10 px-2 py-0.5 text-[0.625rem] text-amber md:inline-block">
                ILLUSTRATIVE DEMO DATA — NOT VERIFIED LAW
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Simulation banner */}
      {simulation && (
        <div className="sticky top-[6.6rem] z-20 border-b border-amber/40 bg-amber/10 px-4 py-2 md:px-6">
          <div className="mx-auto flex max-w-[1600px] items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-amber" />
            <p className="mono text-xs text-amber">HYPOTHETICAL AMENDMENT — SIMULATION ONLY — NOT ACTUAL LAW.</p>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1600px] px-4 py-6 md:px-6 md:py-8">{children}</main>

      {/* Persistent disclaimer */}
      <footer className="mt-8 border-t border-navy-500 bg-navy-900 px-4 py-3 md:px-6">
        <p className="mx-auto max-w-[1600px] text-xs text-ink-faint">{DISCLAIMER}</p>
      </footer>
    </div>
  );
}
