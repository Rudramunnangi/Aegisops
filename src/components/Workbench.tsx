'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Database, HelpCircle, Menu, Moon, RotateCcw, ShieldCheck, Sun, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ErrorBoundary } from './ErrorBoundary';
import { SystemMap } from './SystemMap';
import { AlertStream } from './AlertStream';
import { DiagnosisPanel, FleetScanBand, MemoryTimeline } from './DiagnosisPanel';
import { DemoStepper } from './DemoStepper';
import { ChatDrawer } from './ChatDrawer';
import { DEMO_ALERTS, DEMO_NODES, DEMO_STEPS, NODE_NOTES, type DemoStepNumber, type NodeHealth } from '@/data/demo';

const NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'system-map', label: 'System Map' },
  { id: 'alerts', label: 'Alerts & Logs' },
  { id: 'fleet', label: 'Fleet Scan' },
] as const;

type MemoryStatus = { ok?: boolean; mode?: string; configuredMode?: string; bankId?: string; apiUrlHost?: string | null; reachable?: boolean; memoryCount?: number; lastError?: string | null };

export function Workbench() {
  const [stepId, setStepId] = useState<DemoStepNumber>(1);
  const [approved, setApproved] = useState(false);
  const [fixApplied, setFixApplied] = useState(false);
  const [fleetPatched, setFleetPatched] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [chatOpen, setChatOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [memoryStatus, setMemoryStatus] = useState<MemoryStatus | null>(null);
  const [retainBusy, setRetainBusy] = useState(false);
  const [retainResult, setRetainResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [recallResult, setRecallResult] = useState<{ ok: boolean; mode?: string; count: number; topScore?: number; text?: string; error?: string } | null>(null);
  const [reflectResult, setReflectResult] = useState<{ ok: boolean; mode?: string; text?: string; error?: string } | null>(null);
  const recalledForStep = useRef<number | null>(null);
  const reflectedForStep = useRef<number | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem('aegisops-theme');
    if (stored === 'light' || stored === 'dark') {
      setTheme(stored);
      document.documentElement.dataset.theme = stored;
    } else {
      document.documentElement.dataset.theme = 'dark';
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('aegisops-theme', theme);
  }, [theme]);

  const fetchMemoryStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/memory/state', { cache: 'no-store' });
      const data = await res.json();
      setMemoryStatus(data);
      return data as MemoryStatus;
    } catch (e) {
      const err = { ok: false, mode: 'unknown', configuredMode: 'local-fallback', reachable: false, memoryCount: 0, lastError: e instanceof Error ? e.message : 'Failed to fetch memory state' } as MemoryStatus;
      setMemoryStatus(err);
      return err;
    }
  }, []);

  useEffect(() => { void fetchMemoryStatus(); }, [fetchMemoryStatus]);

  useEffect(() => {
    const ids = ['overview', 'system-map', 'alerts', 'fleet', 'memory'];
    const obs = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target?.id) setActiveSection(visible.target.id);
    }, { rootMargin: '-20% 0px -55% 0px', threshold: [0.1, 0.3, 0.6] });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [resetKey]);

  const handleToggleTheme = useCallback(() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')), []);
  const step = DEMO_STEPS.find((item) => item.id === stepId) ?? DEMO_STEPS[0];
  const memorySaved = approved || stepId >= 3;

  const confidence = useMemo(() => {
    if (stepId === 1) return 42;
    if (stepId === 2) return memorySaved ? 94 : 88;
    if (stepId === 3) return fixApplied ? 99 : 94;
    return fleetPatched ? 99 : 96;
  }, [stepId, memorySaved, fixApplied, fleetPatched]);

  const confidenceNote = useMemo(() => {
    if (stepId === 2 && memorySaved) return 'Day 1 lesson saved. Future recalls start at 94% confidence.';
    if (stepId === 3 && fixApplied) return 'Verified fix applied from memory. p99 is back to 42ms.';
    if (stepId === 4 && fleetPatched) return 'Fleet scan complete. Every service now runs the tuned Redis pool.';
    return step.confidenceNote;
  }, [step, stepId, memorySaved, fixApplied, fleetPatched]);

  const memoryCount = useMemo(() => {
    // When live Hindsight is configured, show the real bank count (honest). Otherwise show demo/local count.
    if (!memoryStatus) return 0; // loading
    if (memoryStatus.configuredMode === 'live') {
      return typeof memoryStatus.memoryCount === 'number' ? memoryStatus.memoryCount : 0;
    }
    const demoCount = stepId === 1 ? 3 : stepId === 2 ? (memorySaved ? 4 : 3) : stepId === 3 ? 4 : 5;
    const real = typeof memoryStatus.memoryCount === 'number' ? memoryStatus.memoryCount : 0;
    return Math.max(demoCount, real);
  }, [stepId, memorySaved, memoryStatus]);

  const memoryNote = useMemo(() => {
    const statusPart = memoryStatus?.configuredMode === 'live' && memoryStatus?.reachable
      ? `Connected to Hindsight (${memoryStatus.mode}${memoryStatus.apiUrlHost ? ` @ ${memoryStatus.apiUrlHost}` : ''}).`
      : memoryStatus?.configuredMode === 'live' && !memoryStatus?.reachable
        ? `Hindsight unreachable (${memoryStatus?.lastError || 'connection failed'}).`
        : memoryStatus?.mode === 'local-json-fallback'
          ? 'Running in explicit local fallback (no live Hindsight configured).'
          : 'Checking Hindsight status...';
    if (stepId === 1) return `No matching memory yet — cold-start diagnosis. ${statusPart}`;
    if (stepId === 2 && !memorySaved) return `Waiting for human approval before writing this lesson. ${statusPart}`;
    if (stepId === 2) return `Day 1 lesson saved. Pattern is ready for future recall. ${statusPart}`;
    if (stepId === 3 && fixApplied) return `Verified fix applied from memory. PaymentWorker recovered. ${statusPart}`;
    if (stepId === 3) return `Recall queried against real memory bank. ${statusPart}`;
    if (fleetPatched) return `Cross-service pattern applied fleet-wide. No new outage. ${statusPart}`;
    return `Cross-service pattern synthesized from verified incidents. ${statusPart}`;
  }, [stepId, memorySaved, fixApplied, fleetPatched, memoryStatus]);

  const nodeHealth = useMemo<Record<string, NodeHealth>>(() => {
    const next: Record<string, NodeHealth> = { ...step.nodes };
    if (stepId === 3 && fixApplied) { next['payment-worker'] = 'healed'; next['redis-session-pool'] = 'healed'; next['ledger-sync'] = 'healthy'; }
    if (stepId === 4 && fleetPatched) next['ledger-sync'] = 'healed';
    return next;
  }, [step, stepId, fixApplied, fleetPatched]);

  const activeAlertId = stepId === 3 ? 'alert-002' : stepId === 4 ? 'alert-003' : 'alert-001';
  const selectedNode = DEMO_NODES.find((node) => node.id === selectedNodeId) ?? null;
  const selectedHealth: NodeHealth = selectedNode ? nodeHealth[selectedNode.id] ?? 'healthy' : 'healthy';
  const selectedNote = selectedNode
    ? (stepId === 4 && fleetPatched && selectedNode.id === 'ledger-sync' ? 'Patched proactively — the old pool config has been replaced and verified.' : NODE_NOTES[stepId]?.[selectedNode.id] ?? 'No live note for this node.')
    : '';

  const scrollTo = useCallback((id: string) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); setMobileNavOpen(false); }, []);
  const handleSelectStep = useCallback((next: DemoStepNumber) => { setStepId(next); setSelectedNodeId(null); }, []);
  const handlePrevious = useCallback(() => { setStepId((prev) => (prev > 1 ? ((prev - 1) as DemoStepNumber) : prev)); setSelectedNodeId(null); }, []);
  const handleNext = useCallback(() => { setStepId((prev) => (prev < 4 ? ((prev + 1) as DemoStepNumber) : prev)); setSelectedNodeId(null); }, []);
  const handleSelectNode = useCallback((nodeId: string) => { setSelectedNodeId(nodeId); }, []);

  const handleApprove = useCallback(async () => {
    if (retainBusy || approved) return;
    setRetainBusy(true);
    setRetainResult(null);
    try {
      const payload = {
        incidentId: 'INC-2026-03',
        verifiedBy: 'sre-lead@finvault.in',
        context: 'finvault-day1-approved-fix',
        content: `Incident INC-2026-03 (CheckoutService, SEV-1). Root cause: ${step.rootCause.technical} Affected: ${step.rootCause.affectedServices.join(', ')}. Shared dependency: ${step.rootCause.sharedDependency}. Fix: ${step.runbook?.title ?? 'RB-07'} - ${step.runbook?.summary ?? ''}. Failed approaches: ${step.failedApproaches.map((f) => `${f.command} (${f.reason})`).join(' | ')}.`,
        metadata: { incidentId: 'INC-2026-03', service: 'CheckoutService', severity: 'SEV-1', category: step.rootCause.category, runbookId: step.runbook?.id ?? 'RB-07' },
      };
      const res = await fetch('/api/memory/retain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok || data?.success === false) throw new Error(data?.details || data?.error || 'Retain failed');
      setApproved(true);
      setRetainResult({ ok: true, message: `Saved to Hindsight (${data.mode || 'unknown'}) bank=${data.bankId || ''}`.trim() });
      await fetchMemoryStatus();
    } catch (e) {
      setRetainResult({ ok: false, message: e instanceof Error ? e.message : 'Retain failed' });
    } finally {
      setRetainBusy(false);
    }
  }, [retainBusy, approved, step, fetchMemoryStatus]);

  const handleApplyFix = useCallback(() => setFixApplied(true), []);
  const handlePatchFleet = useCallback(() => setFleetPatched(true), []);

  useEffect(() => {
    if (stepId !== 3 || recalledForStep.current === 3) return;
    recalledForStep.current = 3;
    void (async () => {
      try {
        const query = `PaymentWorker ECONNRESET redis-session-pool connection pool exhaustion checkoutservice incident shared dependency ${step.rootCause.sharedDependency}`;
        const res = await fetch('/api/memory/recall', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, type: 'experience', limit: 5 }) });
        const data = await res.json();
        if (!res.ok || data?.success === false) throw new Error(data?.details || data?.error || 'Recall failed');
        const top = data?.memories?.[0];
        const topScore = top?.score ?? top?.scores?.final ?? top?.raw?.scores?.final;
        setRecallResult({ ok: true, mode: data.mode, count: data.count ?? (data.memories?.length ?? 0), topScore: typeof topScore === 'number' ? topScore : undefined, text: top?.text || top?.raw?.text || '' });
      } catch (e) {
        setRecallResult({ ok: false, count: 0, error: e instanceof Error ? e.message : 'Recall failed' });
      }
    })();
  }, [stepId, step.rootCause.sharedDependency]);

  useEffect(() => {
    if (stepId !== 4 || reflectedForStep.current === 4) return;
    reflectedForStep.current = 4;
    void (async () => {
      try {
        const res = await fetch('/api/memory/reflect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: 'Which services share redis-session-pool and what pattern explains repeated connection pool exhaustion incidents? What should be patched proactively?', context: 'FinVault fleet scan after INC-2026-03/04' }) });
        const data = await res.json();
        if (!res.ok || data?.success === false) throw new Error(data?.details || data?.error || 'Reflect failed');
        setReflectResult({ ok: true, mode: data.mode, text: data.text || '' });
      } catch (e) {
        setReflectResult({ ok: false, error: e instanceof Error ? e.message : 'Reflect failed' });
      }
    })();
  }, [stepId]);

  const handleReset = useCallback(() => {
    setStepId(1); setApproved(false); setFixApplied(false); setFleetPatched(false); setSelectedNodeId(null); setShowHowItWorks(false); setChatOpen(false);
    setRetainResult(null); setRecallResult(null); setReflectResult(null); recalledForStep.current = null; reflectedForStep.current = null;
    setResetKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void fetchMemoryStatus();
  }, [fetchMemoryStatus]);

  const chatContext = useMemo(() => ({
    stepId: step.id, stepLabel: step.navLabel, dayLabel: step.dayLabel, headline: step.headline, summary: step.summary,
    confidence, memoryCount, memoryNote,
    rootCausePlain: step.rootCause.plain, rootCauseTechnical: step.rootCause.technical,
    affectedServices: step.rootCause.affectedServices, sharedDependency: step.rootCause.sharedDependency,
    failedApproaches: step.failedApproaches.map((f) => ({ command: f.command, reason: f.reason, blockedByMemory: f.blockedByMemory })),
    runbookTitle: step.runbook?.title ?? null,
    recall: step.recall ? { incidentId: step.recall.incidentId, similarity: step.recall.similarity, blockedCommand: step.recall.blockedCommand, safeFixTitle: step.recall.safeFixTitle } : null,
    fleetScan: step.fleetScan ? step.fleetScan.map((f) => ({ service: f.service, status: f.status, finding: f.finding })) : null,
    metrics: step.id === 3 && fixApplied ? { p99: '42ms', errorRate: '0.01%', throughput: step.metrics.throughput } : step.metrics,
    approved: memorySaved, fixApplied, fleetPatched,
  }), [step, confidence, memoryCount, memoryNote, memorySaved, fixApplied, fleetPatched]);

  const memoryBadge = (() => {
    if (!memoryStatus) return { label: 'HINDSIGHT: CHECKING', tone: 'text-zinc-300 border-white/[0.1] bg-white/[0.03]' };
    if (memoryStatus.configuredMode === 'live' && memoryStatus.reachable) return { label: `LIVE HINDSIGHT (${memoryStatus.mode === 'live-self-hosted' ? 'Self-hosted' : 'Cloud'})`, tone: 'text-[#6EE7B7] border-[#10B981]/25 bg-[#10B981]/[0.08]' };
    if (memoryStatus.configuredMode === 'live' && !memoryStatus.reachable) return { label: 'HINDSIGHT ERROR (unreachable)', tone: 'text-[#FCA5A5] border-[#EF4444]/25 bg-[#EF4444]/[0.08]' };
    return { label: 'LOCAL FALLBACK (no live Hindsight)', tone: 'text-[#FCD34D] border-[#F59E0B]/25 bg-[#F59E0B]/[0.08]' };
  })();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--header-bg)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1680px] items-center gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-[0_0_24px_-6px_rgba(6,182,212,0.7)]">
              <ShieldCheck className="h-[18px] w-[18px] text-white" />
              <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-[var(--bg-canvas)]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display truncate text-[15px] font-semibold tracking-[-0.02em] text-zinc-50">AegisOps</h1>
                <span className="hidden rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] tracking-wide text-zinc-400 sm:inline-flex">v1.0</span>
              </div>
              <p className="hidden truncate text-[11px] text-zinc-500 md:block">Self-healing incident agent · FinVault Payments</p>
            </div>
          </div>

          <nav className="mx-auto hidden items-center gap-1 lg:flex" aria-label="Section navigation">
            {NAV.map((item) => (
              <button key={item.id} type="button" onClick={() => scrollTo(item.id)} className={cn('rounded-lg px-3 py-2 text-[12px] font-medium transition-colors duration-300', activeSection === item.id ? 'bg-white/[0.06] text-zinc-100' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200')}>
                {item.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className={cn('hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-medium tracking-wide xl:inline-flex', memoryBadge.tone)}>
              <Database className="h-3 w-3" />
              {memoryBadge.label}
            </span>
            <span className="hidden items-center gap-2 rounded-full border border-[#10B981]/25 bg-[#10B981]/[0.08] px-3 py-1.5 text-[10px] font-medium tracking-wide text-[#6EE7B7] xl:inline-flex">
              <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-60" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#10B981]" /></span>
              LIVE SIMULATION
            </span>
            <button type="button" onClick={() => setChatOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[11px] font-medium text-cyan-200 transition-all duration-300 hover:bg-cyan-500/20">
              <Bot className="h-3.5 w-3.5" /><span className="hidden sm:inline">Ask AI</span>
            </button>
            <button type="button" onClick={handleToggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] font-medium text-zinc-400 transition-all duration-300 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-zinc-100">
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>
            <button type="button" onClick={() => setShowHowItWorks((v) => !v)} className={cn('hidden items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-medium transition-all duration-300 md:inline-flex', showHowItWorks ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200' : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-zinc-100')}>
              <HelpCircle className="h-3.5 w-3.5" /><span>How It Works</span>
            </button>
            <button type="button" onClick={handleReset} className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] font-medium text-zinc-400 transition-all duration-300 hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-zinc-100 sm:inline-flex">
              <RotateCcw className="h-3.5 w-3.5" /><span className="hidden md:inline">Reset Demo</span>
            </button>
            <button type="button" onClick={() => setMobileNavOpen((v) => !v)} className="inline-flex items-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-400 lg:hidden" aria-label="Open navigation">
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-white/[0.06] px-4 py-3 lg:hidden">
            <div className="flex flex-wrap gap-2">
              {NAV.map((item) => (
                <button key={item.id} type="button" onClick={() => scrollTo(item.id)} className={cn('rounded-lg px-3 py-2 text-[12px] font-medium', activeSection === item.id ? 'bg-white/[0.08] text-zinc-100' : 'bg-white/[0.03] text-zinc-400')}>
                  {item.label}
                </button>
              ))}
              <button type="button" onClick={() => { setShowHowItWorks((v) => !v); setMobileNavOpen(false); }} className="rounded-lg bg-white/[0.03] px-3 py-2 text-[12px] font-medium text-zinc-400">How It Works</button>
              <button type="button" onClick={() => { handleReset(); setMobileNavOpen(false); }} className="rounded-lg bg-white/[0.03] px-3 py-2 text-[12px] font-medium text-zinc-400">Reset Demo</button>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-[1680px] px-4 sm:px-6">
          <DemoStepper currentStep={stepId} onSelectStep={handleSelectStep} onPrevious={handlePrevious} onNext={handleNext} />
        </div>
      </header>

      {showHowItWorks && (
        <div className="border-b border-cyan-500/15 bg-cyan-500/[0.06]">
          <div className="mx-auto flex max-w-[1680px] items-start gap-3 px-4 py-3 sm:px-6">
            <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-cyan-500/15"><HelpCircle className="h-3 w-3 text-cyan-400" /></div>
            <p className="min-w-0 text-[12px] leading-relaxed text-zinc-300">
              AegisOps watches the payment stack and turns a noisy outage into one clear root cause. When an engineer approves a fix, the lesson is saved to Hindsight Memory so the next similar incident is recognized instantly. That memory also blocks dangerous repeat mistakes and lets the AI patch other services before they fail.
            </p>
            <button type="button" onClick={() => setShowHowItWorks(false)} aria-label="Close How It Works" className="ml-auto shrink-0 rounded-md p-1 text-zinc-500 transition-colors duration-300 hover:bg-white/[0.06] hover:text-zinc-200"><X className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] space-y-8 px-4 py-8 pb-24 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono', memoryBadge.tone)}><Database className="h-3.5 w-3.5" />{memoryBadge.label}</span>
          {memoryStatus?.bankId && <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 font-mono text-zinc-400">bank: {memoryStatus.bankId}</span>}
          {typeof memoryStatus?.memoryCount === 'number' && <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 font-mono text-zinc-400">memories: {memoryStatus.memoryCount}</span>}
          {memoryStatus?.lastError && memoryStatus.configuredMode === 'live' && <span className="rounded-full border border-[#EF4444]/25 bg-[#EF4444]/[0.08] px-3 py-1.5 font-mono text-[#FCA5A5]">error: {memoryStatus.lastError}</span>}
          {retainResult && <span className={cn('rounded-full border px-3 py-1.5 font-mono', retainResult.ok ? 'border-[#10B981]/25 bg-[#10B981]/[0.08] text-[#6EE7B7]' : 'border-[#EF4444]/25 bg-[#EF4444]/[0.08] text-[#FCA5A5]')}>{retainResult.message}</span>}
        </div>

        <ErrorBoundary key={`diag-${resetKey}`} label="AI Diagnosis & Memory">
          <div key={`band1-${stepId}`} className="animate-step-enter">
            <DiagnosisPanel
              step={step}
              confidence={confidence}
              confidenceNote={confidenceNote}
              memoryCount={memoryCount}
              memoryNote={memoryNote}
              memorySaved={memorySaved}
              memoryReachable={Boolean(memoryStatus?.reachable)}
              memoryConfiguredMode={memoryStatus?.configuredMode}
              memoryMode={memoryStatus?.mode}
              fixApplied={fixApplied}
              fleetPatched={fleetPatched}
              onApprove={handleApprove}
              onApplyFix={handleApplyFix}
              onPatchFleet={handlePatchFleet}
              onNextStep={handleNext}
            />
            {(stepId === 2 && retainBusy) && <p className="mt-3 font-mono text-[11px] text-cyan-300">Saving approved fix to Hindsight...</p>}
            {stepId === 3 && (
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Live Hindsight Recall (Step 3)</p>
                {recallResult ? (
                  recallResult.ok ? (
                    <div className="mt-2 space-y-1 text-[12px] text-zinc-300">
                      <p><span className="text-zinc-500">Mode:</span> {recallResult.mode} · <span className="text-zinc-500">Matches:</span> {recallResult.count}{typeof recallResult.topScore === 'number' ? <> · <span className="text-zinc-500">Top score:</span> {recallResult.topScore.toFixed(4)}</> : null}</p>
                      {recallResult.text && <p className="line-clamp-3 text-zinc-400"><span className="text-zinc-500">Top memory:</span> {recallResult.text}</p>}
                      {recallResult.count === 0 && <p className="text-[#FCD34D]">No memories returned yet. If this is local fallback, approve Step 2 first (retain) then re-run Step 3.</p>}
                    </div>
                  ) : <p className="mt-2 text-[12px] text-[#FCA5A5]">Recall failed: {recallResult.error}</p>
                ) : <p className="mt-2 text-[12px] text-zinc-400">Querying Hindsight recall...</p>}
              </div>
            )}
          </div>
        </ErrorBoundary>

        <ErrorBoundary key={`map-${resetKey}`} label="System Map">
          <SystemMap nodeHealth={nodeHealth} onSelectNode={handleSelectNode} selectedNode={selectedNode} selectedHealth={selectedHealth} selectedNote={selectedNote} />
        </ErrorBoundary>

        <ErrorBoundary key={`alerts-${resetKey}`} label="Live Alerts & Raw Signals">
          <AlertStream alerts={DEMO_ALERTS} activeAlertId={activeAlertId} onSelectAlert={handleSelectStep} />
        </ErrorBoundary>

        <ErrorBoundary key={`fleet-${resetKey}`} label="Proactive Fleet Scan">
          <div className="space-y-6">
            <FleetScanBand items={step.fleetScan} patched={fleetPatched} onPatchFleet={handlePatchFleet} active={stepId === 4} />
            {stepId === 4 && (
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Live Hindsight Reflect (Step 4)</p>
                {reflectResult ? (
                  reflectResult.ok ? (
                    <div className="mt-2 space-y-1 text-[12px] text-zinc-300">
                      <p><span className="text-zinc-500">Mode:</span> {reflectResult.mode}</p>
                      <p className="whitespace-pre-wrap leading-relaxed text-zinc-300">{reflectResult.text || 'No reflection text returned.'}</p>
                      <p className="text-[10px] text-zinc-500">Note: fleet patch action is a simulated UI action; reflection above is from the memory backend.</p>
                    </div>
                  ) : <p className="mt-2 text-[12px] text-[#FCA5A5]">Reflect failed: {reflectResult.error}</p>
                ) : <p className="mt-2 text-[12px] text-zinc-400">Generating reflection from Hindsight...</p>}
              </div>
            )}
            <MemoryTimeline stepId={stepId} memorySaved={memorySaved} fixApplied={fixApplied} fleetPatched={fleetPatched} />
          </div>
        </ErrorBoundary>
      </main>

      <button type="button" onClick={() => setChatOpen(true)} className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-[#0c0c0e]/90 px-4 py-3 font-display text-[12px] font-semibold text-cyan-100 shadow-[0_10px_30px_-10px_rgba(6,182,212,0.55)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:bg-cyan-500/10" aria-label="Open AI Copilot">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-500/15 ring-1 ring-cyan-500/30"><Bot className="h-4 w-4 text-cyan-300" /></span>
        <span>Ask AegisOps AI</span>
      </button>

      <ChatDrawer open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} />
    </div>
  );
}
