import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { Panel, Button, Badge, EmptyState, Field } from './ui';
import type { AmendmentSimulationInput } from '../types';
import { SIMULATION_BANNER } from '../engine';
import { FlaskConical, RotateCcw, AlertTriangle, ArrowRight } from 'lucide-react';

export function AmendmentSimulator() {
  const { investigation, simulation, baseline, startSimulation, resetToBaseline, requirementById, setWorkspace } = useApp();

  const [description, setDescription] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [affectedArea, setAffectedArea] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  if (!investigation) {
    return (
      <EmptyState
        title="No investigation configured"
        description="The amendment simulator needs a running investigation with conflicts to simulate against."
        action={<Button onClick={() => setWorkspace('setup')}>Go to Setup</Button>}
      />
    );
  }

  if (investigation.jurisdictions.length < 1) {
    return (
      <EmptyState
        title="Investigation incomplete"
        description="Add at least one jurisdiction to simulate a hypothetical amendment."
        action={<Button onClick={() => setWorkspace('setup')}>Go to Setup</Button>}
      />
    );
  }

  const handleRun = () => {
    if (!description.trim() || !jurisdiction.trim() || !affectedArea.trim()) {
      setError('Amendment description, jurisdiction, and affected requirement/architecture area are required.');
      return;
    }
    setError('');
    setRunning(true);
    setTimeout(() => {
      const input: AmendmentSimulationInput = {
        description: description.trim(),
        jurisdiction: jurisdiction.trim(),
        affectedArea: affectedArea.trim(),
        effectiveDate: effectiveDate.trim() || undefined,
      };
      startSimulation(input);
      setRunning(false);
    }, 500);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Amendment Simulator</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-dim">
            Describe a hypothetical amendment and see which requirements, conflicts, and architecture decisions it could
            affect. The simulation illustrates possible engineering impacts — it does not predict what any real amendment
            will say or how courts will interpret it.
          </p>
        </div>
        {baseline && (
          <Button variant="secondary" onClick={resetToBaseline}>
            <RotateCcw size={14} /> Reset to baseline
          </Button>
        )}
      </div>

      <Panel className="border-amber/40 bg-amber/5 p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-amber">
          <AlertTriangle size={14} /> {SIMULATION_BANNER}
        </p>
      </Panel>

      {/* input form */}
      <Panel className="p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <Field label="Hypothetical amendment description" required error={error && !description.trim() ? error : undefined}>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. The audit-access directive is relaxed: metadata-only access no longer satisfies the access expectation; content-level review is required."
              />
            </Field>
          </div>
          <Field label="Jurisdiction potentially affected" required>
            <select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
              <option value="">Select jurisdiction…</option>
              {investigation.jurisdictions.map((j) => (
                <option key={j} value={j}>{j}</option>
              ))}
            </select>
          </Field>
          <Field label="Requirement or architecture area affected" required>
            <input
              type="text"
              value={affectedArea}
              onChange={(e) => setAffectedArea(e.target.value)}
              placeholder="e.g. audit access, regional storage, deletion"
            />
          </Field>
          <Field label="Effective date (optional, for simulation only)">
            <input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </Field>
        </div>
        {error && description.trim() && jurisdiction.trim() && affectedArea.trim() === '' && (
          <p className="mt-3 text-xs text-coral">{error}</p>
        )}
        <div className="mt-5 flex justify-end">
          <Button onClick={handleRun} disabled={running}>
            <FlaskConical size={14} /> {running ? 'Running simulation…' : 'Run simulation'}
          </Button>
        </div>
      </Panel>

      {/* results */}
      {simulation && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label-xs">Simulation result — run at {new Date(simulation.runAt).toLocaleString()}</p>
              <p className="mono mt-1 text-xs text-ink-faint">
                Baseline snapshot {simulation.snapshotId} preserved · {simulation.changes.length} change(s) derived from your simulated assumptions
              </p>
            </div>
            <Badge tone="amber">Simulated state — not actual law</Badge>
          </div>

          {/* before / after comparison */}
          <div className="grid gap-4 md:grid-cols-2">
            <Panel className="p-5">
              <p className="label-xs mb-3 text-ink-faint">Baseline (before)</p>
              <ul className="space-y-2">
                {simulation.changes.map((c, i) => (
                  <li key={i} className="rounded border border-navy-500 bg-navy-800 p-3">
                    <p className="text-xs font-medium text-ink">{c.title}</p>
                    <p className="mt-1 text-xs text-ink-dim">{c.before}</p>
                  </li>
                ))}
                {simulation.changes.length === 0 && <li className="text-sm text-ink-faint">No changes identified.</li>}
              </ul>
            </Panel>
            <Panel className="border-teal/30 p-5">
              <p className="label-xs mb-3 text-teal">After simulated amendment</p>
              <ul className="space-y-2">
                {simulation.changes.map((c, i) => (
                  <li key={i} className="rounded border border-teal/20 bg-teal/5 p-3">
                    <p className="text-xs font-medium text-ink">{c.title}</p>
                    <p className="mt-1 text-xs text-ink-dim">{c.after}</p>
                  </li>
                ))}
                {simulation.changes.length === 0 && (
                  <li className="text-sm text-ink-faint">The simulated amendment did not match any requirement or conflict area in this investigation.</li>
                )}
              </ul>
            </Panel>
          </div>

          {/* unresolved questions */}
          {simulation.unresolvedQuestions.length > 0 && (
            <Panel className="border-amber/30 p-5">
              <p className="label-xs mb-2 text-amber">Unresolved questions & evidence gaps</p>
              <ul className="space-y-2">
                {simulation.unresolvedQuestions.map((q, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-ink-dim">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber" /> {q}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <p className="text-xs text-ink-faint">
            The original investigation results are preserved as snapshot <span className="mono">{simulation.snapshotId}</span>. Use
            “Reset to baseline” to restore them. This simulation matched your description against internal requirement
            patterns only — it is not a legal prediction.
          </p>
        </div>
      )}

      {!simulation && (
        <p className="text-center text-sm text-ink-faint">
          Run a simulation to see the before-and-after comparison. The baseline is snapshotted the first time you run.
        </p>
      )}
    </div>
  );
}
