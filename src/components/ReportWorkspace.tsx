import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { Panel, Button, Badge, EmptyState } from './ui';
import type { ReportSection } from '../report';
import { buildReportSections } from '../report';
import { Copy, Check, Download, Printer, FileText } from 'lucide-react';

export function ReportWorkspace() {
  const app = useApp();
  const { investigation, sources, requirements, conflicts, decisions, simulation, setWorkspace, jurisdictionName, sourceById, requirementById, componentById } = app;

  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const sections: ReportSection[] = useMemo(
    () =>
      buildReportSections({
        investigation,
        sources,
        requirements,
        conflicts,
        decisions,
        simulation,
        jurisdictionName,
        sourceById,
        requirementById,
        componentById,
      }),
    [investigation, sources, requirements, conflicts, decisions, simulation, jurisdictionName, sourceById, requirementById, componentById]
  );

  const fullText = useMemo(
    () => sections.map((s) => `${s.heading}\n${'─'.repeat(s.heading.length)}\n${s.body}`).join('\n\n'),
    [sections]
  );

  const timestamp = useMemo(() => new Date().toLocaleString(), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setCopyError(false);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lexforge-nexus-report-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!investigation) {
    return (
      <EmptyState
        title="No investigation to report on"
        description="Configure and run an investigation first. The report compiles everything you supplied and every finding the workbench derived."
        action={<Button onClick={() => setWorkspace('setup')}>Go to Setup</Button>}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 print:flex-col">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Investigation Report</h1>
          <p className="mt-1 text-sm text-ink-dim">
            Generated locally at {timestamp}. This report is a compliance-engineering draft — not a verified legal opinion.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button onClick={handleCopy}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy Full Report'}
          </Button>
          <Button variant="secondary" onClick={handleDownload}>
            <Download size={14} /> Export .txt
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer size={14} /> Print
          </Button>
        </div>
      </div>

      {copyError && (
        <Panel className="border-amber/40 bg-amber/5 p-4">
          <p className="text-sm text-amber">
            Copying to the clipboard failed (the browser may have blocked it). Select the report text below manually and
            copy it with your keyboard instead — the full text is rendered on this page.
          </p>
        </Panel>
      )}

      <Panel className="print:border-0 print:bg-white">
        <div className="p-6 md:p-8 print:p-0">
          <div className="mb-6 border-b border-navy-500 pb-4 print:border-gray-300">
            <p className="font-display text-xl font-bold text-ink print:text-black">{investigation.title}</p>
            <p className="mono mt-1 text-xs text-ink-dim print:text-gray-600">
              LexForge Nexus · generated {timestamp} · compliance-engineering draft — not legal counsel
            </p>
          </div>
          <div id="report-body" className="space-y-8">
            {sections.map((s) => (
              <section key={s.heading} aria-label={s.heading}>
                <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-teal print:text-black">
                  {s.heading}
                </h2>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-dim print:text-black">
                  {s.body}
                </pre>
              </section>
            ))}
          </div>
        </div>
      </Panel>
    </div>
  );
}
