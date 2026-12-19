'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Check, Copy, Radio, Search, Terminal } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DemoAlert, DemoStepNumber } from '@/data/demo';

interface AlertStreamProps {
  alerts: DemoAlert[];
  activeAlertId: string;
  onSelectAlert: (step: DemoStepNumber) => void;
}

const SEVERITY_STYLE: Record<DemoAlert['severity'], { badge: string; rail: string; dot: string }> = {
  'SEV-1': { badge: 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[#FCA5A5]', rail: 'bg-[#EF4444]', dot: '#EF4444' },
  'SEV-2': { badge: 'border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#FCD34D]', rail: 'bg-[#F59E0B]', dot: '#F59E0B' },
  'SEV-3': { badge: 'border-[#3B82F6]/35 bg-[#3B82F6]/10 text-[#93C5FD]', rail: 'bg-[#3B82F6]', dot: '#3B82F6' },
};

export function AlertStream({ alerts, activeAlertId, onSelectAlert }: AlertStreamProps) {
  const [filter, setFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const logRef = useRef<HTMLPreElement | null>(null);

  const activeAlert = alerts.find((alert) => alert.id === activeAlertId) ?? alerts[0] ?? null;
  const services = useMemo(() => ['All', ...Array.from(new Set(alerts.map((a) => a.service)))], [alerts]);

  const visibleAlerts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter((a) => (filter === 'All' || a.service === filter) && (!q || `${a.title} ${a.message} ${a.service} ${a.logs}`.toLowerCase().includes(q)));
  }, [alerts, filter, query]);

  const rawText = useMemo(() => {
    const base = filter === 'All' ? (activeAlert?.logs ?? '') : (alerts.filter((a) => a.service === filter).map((a) => `# ${a.service} · ${a.time}\n${a.logs}`).join('\n\n') || activeAlert?.logs || '');
    if (!query.trim()) return base;
    const q = query.toLowerCase();
    return base.split('\n').filter((line) => line.toLowerCase().includes(q)).join('\n') || base;
  }, [alerts, activeAlert, filter, query]);

  useEffect(() => {
    if (autoScroll && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [rawText, autoScroll, activeAlertId]);

  const copyLogs = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch { /* noop */ }
  };

  return (
    <section id="alerts" className="glass-panel overflow-hidden rounded-2xl scroll-mt-28">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-[#EF4444]/10 ring-1 ring-[#EF4444]/20">
            <Activity className="h-4 w-4 text-[#F87171]" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#EF4444] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#EF4444]" />
            </span>
          </div>
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-zinc-100">Live Alerts &amp; Raw Signals</h2>
            <p className="text-[11px] text-zinc-500">Demo cascade on the left, real log signal on the right — all signals visible</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] tracking-wider text-zinc-400">
          <Radio className="h-3 w-3 text-[#10B981]" />
          {alerts.length} SIGNALS
        </span>
      </div>

      <div className="grid gap-0 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Demo Cascade */}
        <div className="min-w-0 border-b border-white/[0.06] p-5 xl:border-b-0 xl:border-r">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Demo Cascade</p>
              <p className="mt-1 text-[11px] text-zinc-500">Click an alert to jump to the relevant incident step.</p>
            </div>
            <span className="font-mono text-[9px] text-zinc-600">{visibleAlerts.length}/{alerts.length} shown</span>
          </div>
          <div className="space-y-3">
            {alerts.map((alert, index) => {
              const active = alert.id === activeAlertId;
              const sev = SEVERITY_STYLE[alert.severity];
              const dimmed = filter !== 'All' && alert.service !== filter;
              return (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onSelectAlert(alert.step)}
                  style={{ animationDelay: `${index * 90}ms` }}
                  className={cn(
                    'animate-alert-in group relative flex w-full items-stretch overflow-hidden rounded-xl border text-left transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
                    active
                      ? 'border-cyan-500/35 bg-cyan-500/[0.08] shadow-[0_0_20px_-12px_rgba(6,182,212,0.55)]'
                      : 'border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]',
                    dimmed && 'opacity-45'
                  )}
                >
                  <span className={cn('w-[4px] shrink-0', sev.rail)} aria-hidden="true" />
                  <div className="min-w-0 flex-1 px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide', sev.badge)}>{alert.severity}</span>
                      <span className="min-w-0 font-display text-[13px] font-semibold tracking-[-0.01em] text-zinc-100 [overflow-wrap:anywhere]">{alert.title}</span>
                      <span className="ml-auto shrink-0 font-mono text-[10px] tabular-nums text-zinc-500">{alert.time}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-snug">
                      <span className={cn('shrink-0 font-medium', active ? 'text-cyan-300' : 'text-zinc-300')}>{alert.service}</span>
                      <span className="h-1 w-1 shrink-0 rounded-full bg-zinc-700" />
                      <span className="min-w-0 text-zinc-400 [overflow-wrap:anywhere]">{alert.message}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Raw Signal */}
        <div className="min-w-0 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-zinc-500" />
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Raw Signal Terminal</p>
                {activeAlert && <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] tracking-wide text-zinc-400">{activeAlert.service}</span>}
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">Live log stream for the selected signal. Filter, search, copy, or pause auto-scroll.</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setAutoScroll((v) => !v)} className={cn('rounded-lg border px-2.5 py-1.5 font-mono text-[9px] transition-colors', autoScroll ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200' : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200')}>
                Auto-scroll: {autoScroll ? 'ON' : 'OFF'}
              </button>
              <button type="button" onClick={() => void copyLogs()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 font-mono text-[9px] text-zinc-400 hover:text-zinc-200">
                {copied ? <Check className="h-3 w-3 text-[#10B981]" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy Logs'}
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {services.map((s) => (
              <button key={s} type="button" onClick={() => setFilter(s)} className={cn('rounded-full border px-2.5 py-1 text-[10px] transition-colors', filter === s ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200' : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200')}>
                {s}
              </button>
            ))}
            <div className="relative ml-auto min-w-[180px] flex-1 sm:max-w-[260px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search logs..." className="w-full rounded-lg border border-white/[0.08] bg-[#0c0c0e]/80 py-1.5 pl-8 pr-3 font-mono text-[10px] text-zinc-300 placeholder:text-zinc-600 focus:border-cyan-500/40 focus:outline-none" />
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0c0c0e]">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-3 py-2">
              <div className="flex items-center gap-2 font-mono text-[9px] text-zinc-500">
                <span className="h-2 w-2 rounded-full bg-[#EF4444]/80" />
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]/80" />
                <span className="h-2 w-2 rounded-full bg-[#10B981]/80" />
                <span className="ml-2">{filter === 'All' ? (activeAlert?.service ?? 'signal') : filter}</span>
              </div>
              <span className="font-mono text-[9px] tabular-nums text-zinc-600">{activeAlert?.time ?? ''}</span>
            </div>
            <pre ref={logRef} className="min-h-[340px] max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11px] leading-[1.75] text-zinc-300">
              {rawText || 'No signal selected.'}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
