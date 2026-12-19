'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Ban,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Gauge,
  Lock,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DemoFailedApproach, DemoRecall, DemoRootCause, DemoRunbook, DemoStep, FleetScanItem } from '@/data/demo';

type Tone = 'critical' | 'warning' | 'healthy' | 'ai' | 'neutral';
const TONE_BORDER: Record<Tone, string> = { critical: 'border-[#EF4444]/20', warning: 'border-[#F59E0B]/20', healthy: 'border-[#10B981]/20', ai: 'border-cyan-500/20', neutral: 'border-white/[0.08]' };
const TONE_ICON: Record<Tone, string> = { critical: 'bg-[#EF4444]/10 text-[#F87171] ring-1 ring-[#EF4444]/20', warning: 'bg-[#F59E0B]/10 text-[#FBBF24] ring-1 ring-[#F59E0B]/20', healthy: 'bg-[#10B981]/10 text-[#34D399] ring-1 ring-[#10B981]/20', ai: 'bg-cyan-500/10 text-cyan-300 ring-1 ring-cyan-500/20', neutral: 'bg-white/[0.05] text-zinc-400 ring-1 ring-white/[0.08]' };
const TONE_BADGE: Record<Tone, string> = { critical: 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#FCA5A5]', warning: 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FCD34D]', healthy: 'border-[#10B981]/30 bg-[#10B981]/10 text-[#6EE7B7]', ai: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200', neutral: 'border-white/[0.1] bg-white/[0.04] text-zinc-300' };
const AUTO_REMEDIATION_THRESHOLD = 90;

export interface DiagnosisPanelProps {
  step: DemoStep;
  confidence: number;
  confidenceNote: string;
  memoryCount: number;
  memoryNote: string;
  memorySaved: boolean;
  memoryReachable?: boolean;
  memoryConfiguredMode?: string;
  memoryMode?: string;
  fixApplied: boolean;
  fleetPatched: boolean;
  onApprove: () => void | Promise<void>;
  onApplyFix: () => void | Promise<void>;
  onPatchFleet: () => void | Promise<void>;
  onNextStep: () => void | Promise<void>;
}

function useCountUp(target: number, duration = 500): number {
  const [value, setValue] = useState(target);
  const previous = useRef(target);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    const startValue = previous.current;
    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(startValue + (target - startValue) * eased));
      if (progress < 1) raf.current = requestAnimationFrame(tick);
      else { previous.current = target; setValue(target); }
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current !== null) cancelAnimationFrame(raf.current); previous.current = target; };
  }, [target, duration]);
  return value;
}

function ConfidenceMeter({ value, note }: { value: number; note: string }) {
  const animated = useCountUp(value, 500);
  const isReady = value >= AUTO_REMEDIATION_THRESHOLD;
  const isCritical = value < 60;
  const ringColor = isReady ? '#06B6D4' : isCritical ? '#EF4444' : '#F59E0B';
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animated / 100) * circumference;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111113]/70 p-4">
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full blur-3xl" style={{ backgroundColor: isReady ? 'rgba(6,182,212,0.12)' : 'rgba(239,68,68,0.08)' }} />
      <div className="relative flex items-center gap-5">
        <div className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center">
          {isReady && <><span className="animate-confidence-pulse absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.28) 0%, rgba(6,182,212,0.0) 70%)' }} /><span className="absolute inset-[6px] rounded-full" style={{ boxShadow: '0 0 30px rgba(6,182,212,0.25), inset 0 0 20px rgba(6,182,212,0.08)' }} /></>}
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
            <circle cx="50" cy="50" r={radius} fill="none" stroke={ringColor} strokeWidth="6" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.4, 0, 0.2, 1), stroke 300ms cubic-bezier(0.4, 0, 0.2, 1)', filter: isReady ? 'drop-shadow(0 0 6px rgba(6,182,212,0.55))' : undefined }} />
          </svg>
          <div className="relative flex flex-col items-center justify-center">
            <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums text-zinc-50">{animated}<span className="text-[18px] text-zinc-400">%</span></span>
            <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.18em] text-zinc-500">Confidence</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-[14px] font-semibold tracking-[-0.01em] text-zinc-100">AI Diagnosis Confidence</p>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider', isReady ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200' : isCritical ? 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#FCA5A5]' : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FCD34D]')}>
              <span className={cn('h-1.5 w-1.5 rounded-full', isReady ? 'bg-cyan-400' : isCritical ? 'bg-[#EF4444]' : 'bg-[#F59E0B]')} />
              {isReady ? 'Auto-remediation ready' : isCritical ? 'Cold start' : 'Awaiting approval'}
            </span>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-zinc-400">{note}</p>
          <div className="mt-3 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full transition-all duration-500 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]" style={{ width: `${animated}%`, background: isReady ? 'linear-gradient(90deg, #06B6D4, #3B82F6)' : isCritical ? 'linear-gradient(90deg, #EF4444, #F59E0B)' : 'linear-gradient(90deg, #F59E0B, #10B981)' }} />
            </div>
            <span className="font-mono text-[9px] tabular-nums text-zinc-500">{animated}/100</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider', TONE_BADGE[tone])}>{children}</span>;
}

function SectionCard({ icon, title, subtitle, tone, children }: { icon: ReactNode; title: string; subtitle: string; tone: Tone; children: ReactNode }) {
  return (
    <div className={cn('rounded-xl border bg-white/[0.02]', TONE_BORDER[tone])}>
      <div className="flex items-start gap-3 border-b border-white/[0.06] px-4 py-3">
        <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', TONE_ICON[tone])}>{icon}</span>
        <div className="min-w-0">
          <h3 className="font-display text-[13px] font-semibold tracking-[-0.01em] text-zinc-100">{title}</h3>
          <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">{subtitle}</p>
        </div>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const width = 120; const height = 28;
  const coords = points.map((p, i) => { const x = (i / (points.length - 1)) * width; const y = height - ((p - min) / range) * (height - 6) - 3; return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');
  const last = points[points.length - 1];
  const lastY = height - ((last - min) / range) * (height - 6) - 3;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 h-7 w-full overflow-visible" aria-hidden="true" preserveAspectRatio="none">
      <defs><linearGradient id={`spark-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <polyline points={`0,${height} ${coords} ${width},${height}`} fill={`url(#spark-${color.replace('#', '')})`} stroke="none" />
      <polyline points={coords} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={width} cy={lastY} r="2.2" fill={color} />
    </svg>
  );
}

function Metric({ label, value, danger, trend }: { label: string; value: string; danger?: boolean; trend: number[] }) {
  const color = danger ? '#EF4444' : '#10B981';
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-white/[0.06] bg-[#0c0c0e]/80 px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">{label}</p>
        <span className={cn('mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full', danger ? 'bg-[#EF4444]' : 'bg-[#10B981]')} />
      </div>
      <p className={cn('mt-2 whitespace-nowrap font-display text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums', danger ? 'text-[#F87171]' : 'text-zinc-100')}>{value}</p>
      <Sparkline points={trend} color={color} />
    </div>
  );
}

function RootCauseCard({ rootCause }: { rootCause: DemoRootCause }) {
  return (
    <SectionCard icon={<AlertTriangle className="h-4 w-4" />} title="What Broke" subtitle="Root cause in plain English · technical detail inside" tone="critical">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone="critical">{rootCause.severity}</Badge>
        <Badge tone="neutral">{rootCause.category}</Badge>
        {rootCause.preliminary && <Badge tone="warning">Preliminary · cold start</Badge>}
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-zinc-300">{rootCause.plain}</p>
      <details className="group mt-3">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 font-mono text-[10px] font-medium text-zinc-500 transition-colors duration-300 hover:text-zinc-300"><ChevronRight className="h-3 w-3 transition-transform duration-300 group-open:rotate-90" />Technical detail</summary>
        <p className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-white/[0.06] bg-[#0c0c0e] p-3 font-mono text-[10px] leading-relaxed text-zinc-400">{rootCause.technical}</p>
      </details>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/70 p-2.5"><p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Affected services</p><p className="mt-1 break-words text-[11px] text-zinc-300">{rootCause.affectedServices.join(' · ')}</p></div>
        <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/70 p-2.5"><p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Shared dependency</p><p className="mt-1 break-all font-mono text-[11px] text-cyan-300">{rootCause.sharedDependency}</p></div>
      </div>
    </SectionCard>
  );
}

function FailedApproachesCard({ items }: { items: DemoFailedApproach[] }) {
  return (
    <SectionCard icon={<ShieldAlert className="h-4 w-4" />} title="What NOT to Do" subtitle="Dangerous / failed actions Hindsight will block" tone="warning">
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-white/[0.02] p-4 text-center">
          <ShieldCheck className="mx-auto h-5 w-5 text-[#10B981]" />
          <p className="mt-2 font-display text-[12px] font-semibold text-zinc-200">No failed attempts in memory yet</p>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">This is a cold start. Approve a fix in Step 2 and Hindsight will remember what not to do next time.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item, index) => (
            <li key={`${item.command}-${index}`} className="rounded-xl border border-[#EF4444]/20 bg-[#EF4444]/[0.05] p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Ban className="h-3.5 w-3.5 shrink-0 text-[#F87171]" />
                <code className="min-w-0 break-all font-mono text-[10px] text-[#FCA5A5]">{item.command}</code>
                <span className="ml-auto shrink-0 rounded border border-[#EF4444]/30 bg-[#EF4444]/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-[#FCA5A5]">{item.blockedByMemory ? 'BLOCKED BY MEMORY' : 'TRIED & FAILED'}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">{item.reason}</p>
              <p className="mt-1.5 font-mono text-[9px] text-zinc-600">{item.source}</p>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function RecallCard({ recall, fixApplied }: { recall: DemoRecall; fixApplied: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-cyan-500/25 bg-[var(--panel-bg)] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider" style={{ color: 'var(--status-ai)' }}>
          <Sparkles className="h-3.5 w-3.5" />Hindsight Memory Recalled
        </span>
        <span className="rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#6EE7B7]">{recall.dayLabel}</span>
        <span className="ml-auto font-display text-[14px] font-bold tabular-nums" style={{ color: 'var(--status-ai)' }}>
          {recall.similarity}% <span className="text-[10px] font-medium opacity-80">match</span>
        </span>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-[var(--text-secondary)]">
        This incident looks like <span className="font-semibold" style={{ color: 'var(--status-ai)' }}>{recall.incidentId}</span>. Hindsight is blocking the command that made Day 1 worse and selecting the fix that worked.
      </p>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-lg border border-[#EF4444]/25 bg-[#EF4444]/[0.06] p-3">
          <p className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#FCA5A5]"><Ban className="h-3 w-3" /> Dangerous command blocked</p>
          <code className="mt-2 block break-all rounded-md border border-[#EF4444]/15 bg-[var(--panel-bg-soft)] px-2 py-1.5 font-mono text-[10px] text-[#FCA5A5]">{recall.blockedCommand}</code>
          <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--text-secondary)]">{recall.blockedReason}</p>
        </div>
        <div className="rounded-lg border border-[#10B981]/25 bg-[#10B981]/[0.06] p-3">
          <p className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-[#6EE7B7]"><ShieldCheck className="h-3 w-3" />{fixApplied ? 'Safe fix applied' : 'Safe fix auto-selected'}</p>
          <p className="mt-2 text-[11px] font-medium text-[var(--text-primary)]">{recall.safeFixTitle}</p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-[var(--text-secondary)]">{recall.safeFixSummary}</p>
          <p className="mt-2 font-mono text-[9px] text-[var(--text-muted)]">Confidence {recall.confidenceBoost}</p>
        </div>
      </div>
    </div>
  );
}

function RunbookCard({ runbook, stepId, memorySaved, fixApplied, onApprove, onApplyFix, onNextStep }: { runbook: DemoRunbook | null; stepId: number; memorySaved: boolean; fixApplied: boolean; onApprove: () => void; onApplyFix: () => void; onNextStep: () => void }) {
  return (
    <SectionCard icon={<Wrench className="h-4 w-4" />} title="Proven Fix" subtitle="Step-by-step runbook verified by FinVault SRE" tone="healthy">
      {!runbook ? (
        <div className="rounded-xl border border-dashed border-white/[0.1] bg-white/[0.02] p-5 text-center">
          <Lock className="mx-auto h-5 w-5 text-[#FBBF24]" />
          <p className="mt-2 font-display text-[12px] font-semibold text-zinc-200">Fix candidate is being prepared</p>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">Move to Step 2 to review the diagnosis and approve the verified fix into Hindsight memory.</p>
          <button type="button" onClick={onNextStep} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#3B82F6] px-3 py-2 font-display text-[11px] font-semibold text-white transition-all duration-300 hover:bg-[#60A5FA]">Review diagnosis <ArrowRight className="h-3.5 w-3.5" /></button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="healthy">{runbook.id}</Badge>
            <p className="min-w-0 flex-1 font-display text-[12px] font-semibold text-zinc-200">{runbook.title}</p>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#6EE7B7]"><BadgeCheck className="h-3 w-3" />Verified</span>
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">{runbook.summary} · {runbook.verifiedBy} · {runbook.verifiedAt}</p>
          <ol className="mt-3 space-y-2">
            {runbook.steps.map((s) => (
              <li key={s.order} className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/60 p-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 font-mono text-[10px] font-semibold text-[#34D399] ring-1 ring-[#10B981]/25">{s.order}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-zinc-200">{s.title}</p>
                    <p className="mt-0.5 text-[10px] text-zinc-500">Expected: {s.expectedOutput}</p>
                    <details className="mt-1.5"><summary className="cursor-pointer list-none font-mono text-[9px] font-medium text-zinc-500 transition-colors duration-300 hover:text-zinc-300">View command</summary><pre className="mt-1.5 max-h-24 overflow-auto whitespace-pre-wrap break-all rounded border border-white/[0.06] bg-[#09090B] p-2 font-mono text-[9px] leading-relaxed text-zinc-400">{s.command}</pre></details>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4">
            {stepId === 2 && (memorySaved ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2.5 font-display text-[12px] font-semibold text-[#6EE7B7]"><CheckCircle2 className="h-4 w-4" />Verified &amp; Saved in Memory</div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={onApprove} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-3 py-2.5 font-display text-[12px] font-semibold text-[#052e1a] transition-all duration-300 hover:bg-[#34D399] hover:shadow-[0_0_24px_-8px_rgba(16,185,129,0.7)]"><ShieldCheck className="h-4 w-4" />Approve &amp; Save to Hindsight Memory</button>
                <button type="button" onClick={onNextStep} className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-3 py-2.5 font-display text-[12px] font-medium text-zinc-300 hover:bg-white/[0.06]">Review later</button>
              </div>
            ))}
            {stepId === 3 && (fixApplied ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2.5 font-display text-[12px] font-semibold text-[#6EE7B7]"><CheckCircle2 className="h-4 w-4" />Fix applied — p99 dropped to 42ms</div>
            ) : (
              <button type="button" onClick={onApplyFix} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-3 py-2.5 font-display text-[12px] font-semibold text-[#052e1a] transition-all duration-300 hover:bg-[#34D399] hover:shadow-[0_0_24px_-8px_rgba(16,185,129,0.7)]"><Sparkles className="h-4 w-4" />Auto-Apply Verified Fix</button>
            ))}
            {stepId === 4 && (
              <p className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/60 px-3 py-2.5 text-[11px] leading-relaxed text-zinc-400">This runbook is ready for fleet-wide rollout. Use the Proactive Fleet Scan band below to patch vulnerable services.</p>
            )}
          </div>
        </>
      )}
    </SectionCard>
  );
}

export function DiagnosisPanel({ step, confidence, confidenceNote, memoryCount, memoryNote, memorySaved, memoryReachable, memoryConfiguredMode, memoryMode, fixApplied, fleetPatched, onApprove, onApplyFix, onPatchFleet, onNextStep }: DiagnosisPanelProps) {
  void fleetPatched; void onPatchFleet; // fleet actions live in Band 4; props kept for compatibility
  const metrics = step.id === 3 && fixApplied ? { p99: '42ms', errorRate: '0.01%', throughput: step.metrics.throughput } : step.metrics;
  const metricsCritical = step.id !== 4 && !(step.id === 3 && fixApplied);
  const p99Trend = step.id === 4 ? [180, 120, 95, 72, 61, 58, 55] : step.id === 3 && fixApplied ? [3890, 2400, 1200, 420, 120, 55, 42] : step.id === 3 ? [1200, 2100, 3200, 3890, 3700, 3950, 3890] : [900, 1600, 2600, 3400, 4100, 4280, 4200];
  const errTrend = step.id === 4 ? [0.4, 0.2, 0.1, 0.05, 0.02, 0.01, 0.0] : step.id === 3 && fixApplied ? [27.8, 18, 9, 3.2, 0.8, 0.1, 0.01] : step.id === 3 ? [2, 8, 16, 24, 27.8, 26, 27.8] : [1, 5, 12, 22, 28, 31.2, 30.5];
  const throughputTrend = step.id === 4 ? [2800, 3000, 3100, 3200, 3200, 3180, 3200] : step.id === 3 ? [8900, 8600, 8200, 7800, 8400, 8700, 8900] : [12400, 12200, 11800, 11000, 12100, 12400, 12300];

  const actionHint = step.id === 1 ? 'Review the diagnosis, then move to Step 2 for human approval.' : step.id === 2 ? (memorySaved ? 'Lesson saved. Continue to Day 14 to see recall block the repeat incident.' : 'Human approval is required before this fix is written to Hindsight memory.') : step.id === 3 ? (fixApplied ? 'Incident stabilized from memory. Continue to proactive fleet scan.' : 'Hindsight recalled a safe fix. Apply it to stabilize the repeat incident.') : (fleetPatched ? 'Fleet protected. The demo is complete.' : 'Patch vulnerable services in the Fleet Scan band below.');

  return (
    <section id="overview" className="glass-panel overflow-hidden rounded-2xl scroll-mt-28">
      <div className="border-b border-white/[0.06] px-5 py-5 lg:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-4xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-cyan-200"><Brain className="h-3.5 w-3.5" />AI Diagnosis &amp; Hindsight Memory</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] text-zinc-400"><Sparkles className="h-3 w-3 text-cyan-400" />{memoryCount} memories</span>
              <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px]', memoryConfiguredMode === 'live' && !memoryReachable ? 'border-[#EF4444]/25 bg-[#EF4444]/[0.08] text-[#FCA5A5]' : 'border-[#10B981]/25 bg-[#10B981]/[0.08] text-[#6EE7B7]')}>
                HINDSIGHT: {!memoryConfiguredMode ? 'CHECKING' : memoryConfiguredMode === 'live' && !memoryReachable ? 'DISCONNECTED' : memoryConfiguredMode === 'live' && memoryReachable ? (step.id >= 3 ? 'RECALL ACTIVE' : memorySaved ? 'MEMORY SAVED' : 'CONNECTED') : (step.id >= 3 ? 'RECALL READY' : memorySaved ? 'MEMORY SAVED' : 'LOCAL FALLBACK')}
              </span>
            </div>
            <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">{step.dayLabel}</p>
            <h2 className="mt-2 font-display text-[28px] font-semibold leading-tight tracking-[-0.03em] text-zinc-50 lg:text-[34px]">{step.headline}</h2>
            <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-zinc-400">{step.summary}</p>
          </div>
          <div className="shrink-0 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Memory status</p>
            <p className="mt-1 font-display text-[14px] font-semibold text-zinc-100">
              {!memoryConfiguredMode ? 'Checking Hindsight...' : memoryConfiguredMode === 'live' && !memoryReachable ? 'Disconnected' : `${memoryCount} memories in bank`}
            </p>
            <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-zinc-500">{memoryNote}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <ConfidenceMeter value={confidence} note={confidenceNote} />
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
            <Metric label="P99 latency" value={metrics.p99} danger={metricsCritical} trend={p99Trend} />
            <Metric label="Error rate" value={metrics.errorRate} danger={metricsCritical} trend={errTrend} />
            <Metric label="Throughput" value={metrics.throughput} trend={throughputTrend} />
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 text-[11px] leading-snug text-zinc-400">
          <Gauge className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span className="min-w-0"><span className="font-medium text-zinc-300">Hindsight context: </span>{memoryNote}</span>
        </div>
      </div>

      <div className="grid gap-4 px-5 py-5 lg:px-6 xl:grid-cols-2">
        <div className="space-y-4">
          {step.recall && <RecallCard recall={step.recall} fixApplied={fixApplied} />}
          <RootCauseCard rootCause={step.rootCause} />
        </div>
        <div className="space-y-4">
          <FailedApproachesCard items={step.failedApproaches} />
          <RunbookCard runbook={step.runbook} stepId={step.id} memorySaved={memorySaved} fixApplied={fixApplied} onApprove={onApprove} onApplyFix={onApplyFix} onNextStep={onNextStep} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-[#0c0c0e]/50 px-5 py-4 lg:px-6">
        <div className="min-w-0">
          <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Human-in-the-loop control</p>
          <p className="mt-1 text-[12px] leading-snug text-zinc-400">{actionHint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {step.id === 2 && !memorySaved && (
            <>
              <button type="button" onClick={onApprove} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 font-display text-[12px] font-semibold text-[#052e1a] hover:bg-[#34D399]"><ShieldCheck className="h-4 w-4" />Approve &amp; Save to Memory</button>
              <button type="button" onClick={onNextStep} className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.03] px-4 py-2.5 font-display text-[12px] font-medium text-zinc-300 hover:bg-white/[0.06]">Skip for now</button>
            </>
          )}
          {step.id === 2 && memorySaved && <button type="button" onClick={onNextStep} className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 font-display text-[12px] font-semibold text-cyan-200 hover:bg-cyan-500/20">Next: Day 14 <ArrowRight className="h-4 w-4" /></button>}
          {step.id === 3 && !fixApplied && <button type="button" onClick={onApplyFix} className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 font-display text-[12px] font-semibold text-[#052e1a] hover:bg-[#34D399]"><Sparkles className="h-4 w-4" />Auto-Apply Verified Fix</button>}
          {step.id === 3 && fixApplied && <button type="button" onClick={onNextStep} className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 font-display text-[12px] font-semibold text-cyan-200 hover:bg-cyan-500/20">Next: Fleet Scan <ArrowRight className="h-4 w-4" /></button>}
          {step.id === 1 && <button type="button" onClick={onNextStep} className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2.5 font-display text-[12px] font-semibold text-white hover:bg-[#60A5FA]">Review Diagnosis <ArrowRight className="h-4 w-4" /></button>}
          {step.id === 4 && !fleetPatched && <span className="inline-flex items-center gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 font-display text-[11px] font-semibold text-[#FCD34D]"><ScanLine className="h-3.5 w-3.5" />Patch action available in Fleet Scan band</span>}
          {step.id === 4 && fleetPatched && <span className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 font-display text-[11px] font-semibold text-[#6EE7B7]"><CheckCircle2 className="h-3.5 w-3.5" />Fleet Protected</span>}
        </div>
      </div>
    </section>
  );
}

export function FleetScanBand({ items, patched, onPatchFleet, active }: { items: FleetScanItem[] | null; patched: boolean; onPatchFleet: () => void; active: boolean; }) {
  const displayItems: FleetScanItem[] = items ?? [
    { service: 'LedgerSync', subtitle: 'Accounting & receipt recorder', finding: 'Queued for proactive scan after incident stabilization.', status: 'vulnerable', action: 'Awaiting scan' },
    { service: 'CheckoutService', subtitle: 'Customer order front counter', finding: 'Included in proactive fleet sweep.', status: 'protected', action: 'Awaiting scan' },
    { service: 'PaymentWorker', subtitle: 'Card & UPI payment processor', finding: 'Included in proactive fleet sweep.', status: 'protected', action: 'Awaiting scan' },
    { service: 'redis-session-pool', subtitle: 'Fast temporary cart memory', finding: 'Included in proactive fleet sweep.', status: 'protected', action: 'Awaiting scan' },
  ];
  const vulnerable = displayItems.filter((item) => item.status === 'vulnerable').length;
  const isStandby = !active || !items;
  return (
    <section id="fleet" className="glass-panel overflow-hidden rounded-2xl scroll-mt-28">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <div className="flex items-center gap-3">
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg ring-1', isStandby ? 'bg-white/[0.04] text-zinc-400 ring-white/[0.08]' : patched ? 'bg-[#10B981]/10 text-[#34D399] ring-[#10B981]/20' : 'bg-cyan-500/10 text-cyan-300 ring-cyan-500/20')}><ScanLine className="h-4 w-4" /></span>
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-zinc-100">Proactive Fleet Scan</h2>
            <p className="text-[11px] text-zinc-500">Hindsight checks every service sharing the risky dependency before the next outage</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-zinc-500">{isStandby ? 'standby' : patched ? '0 at risk' : `${vulnerable} vulnerable`}</span>
          <Badge tone={isStandby ? 'neutral' : patched ? 'healthy' : 'warning'}>{isStandby ? 'Queued' : patched ? 'Fleet safe' : 'Action needed'}</Badge>
        </div>
      </div>
      <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
        {displayItems.map((item) => {
          const isPatched = patched && item.status === 'vulnerable';
          const status = isStandby ? 'standby' : isPatched ? 'patched' : item.status;
          const tone: Tone = status === 'patched' || status === 'protected' ? 'healthy' : status === 'vulnerable' ? 'warning' : 'neutral';
          const label = status === 'patched' ? 'Patched' : status === 'protected' ? 'Protected' : status === 'vulnerable' ? 'Vulnerable' : 'Standby';
          return (
            <div key={item.service} className={cn('rounded-xl border bg-[#0c0c0e]/50 p-4', status === 'vulnerable' ? 'border-[#F59E0B]/25' : status === 'patched' ? 'border-[#10B981]/25' : 'border-white/[0.06]')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-[13px] font-semibold text-zinc-100 [overflow-wrap:anywhere]">{item.service}</p>
                  <p className="mt-0.5 text-[10px] text-zinc-500 [overflow-wrap:anywhere]">{item.subtitle}</p>
                </div>
                <span className={cn('shrink-0 rounded border px-1.5 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wide', TONE_BADGE[tone])}>{label}</span>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-zinc-400">{isStandby ? 'Awaiting proactive sweep after the incident is contained.' : isPatched ? 'Patched proactively — pool config and timeouts verified.' : item.finding}</p>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">Action</span>
                <span className="text-[10px] text-zinc-300">{isPatched ? 'Verified' : item.action}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-4">
        <p className="text-[12px] text-zinc-400">{isStandby ? 'Fleet scan activates at Step 4 after Hindsight synthesizes the cross-incident pattern.' : patched ? 'All monitored services are protected. The same Redis pool failure will not recur.' : 'LedgerSync still runs the risky Redis pool settings. Patch it now before the next traffic spike.'}</p>
        {active && !patched ? (
          <button type="button" onClick={onPatchFleet} className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2.5 font-display text-[12px] font-semibold text-white hover:bg-[#60A5FA]"><Wrench className="h-4 w-4" />Patch Vulnerable Services</button>
        ) : patched ? (
          <span className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-2 font-display text-[11px] font-semibold text-[#6EE7B7]"><CheckCircle2 className="h-3.5 w-3.5" />Fleet protected · LedgerSync patched in 38s</span>
        ) : (
          <span className="font-mono text-[9px] text-zinc-600">4 services monitored</span>
        )}
      </div>
    </section>
  );
}

export function MemoryTimeline({ stepId, memorySaved, fixApplied, fleetPatched }: { stepId: number; memorySaved: boolean; fixApplied: boolean; fleetPatched: boolean; }) {
  const events = [
    { title: 'Day 1 diagnosis', detail: 'CheckoutService/Redis outage detected. Cold-start diagnosis generated (42% confidence).', done: stepId >= 1, tone: 'critical' as Tone },
    { title: 'Human approval & Hindsight retain', detail: 'Engineer approves RB-07. Lesson saved to Hindsight memory for future recall.', done: memorySaved || stepId >= 3, tone: 'warning' as Tone },
    { title: 'Day 14 recall & auto-block', detail: 'Similar PaymentWorker incident matched (98%). Dangerous command blocked, safe fix selected.', done: stepId >= 3, tone: 'ai' as Tone },
    { title: 'Verified fix applied', detail: 'RB-07 applied from memory. p99 recovered to 42ms.', done: fixApplied || stepId >= 4, tone: 'healthy' as Tone },
    { title: 'Fleet immunized', detail: 'LedgerSync patched proactively. No vulnerable services remain.', done: fleetPatched, tone: 'healthy' as Tone },
  ];
  return (
    <div id="memory" className="glass-panel overflow-hidden rounded-2xl scroll-mt-28">
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 ring-1 ring-cyan-500/20"><Clock3 className="h-4 w-4 text-cyan-400" /></div>
        <div>
          <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-zinc-100">Memory &amp; Resolution Timeline</h2>
          <p className="text-[11px] text-zinc-500">Chronological record of diagnosis, human approval, Hindsight retention, recall, and fleet immunization</p>
        </div>
      </div>
      <div className="grid gap-3 p-5 md:grid-cols-5">
        {events.map((e, i) => (
          <div key={e.title} className={cn('relative rounded-xl border p-4', e.done ? 'border-white/[0.1] bg-white/[0.03]' : 'border-white/[0.06] bg-white/[0.01] opacity-70')}>
            <div className="flex items-center gap-2">
              <span className={cn('flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] font-semibold', e.done ? 'bg-[#10B981]/15 text-[#34D399] ring-1 ring-[#10B981]/30' : 'bg-white/[0.05] text-zinc-500 ring-1 ring-white/[0.08]')}>{e.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className={cn('h-px flex-1', e.done ? 'bg-[#10B981]/30' : 'bg-white/[0.08]')} />
            </div>
            <p className="mt-3 font-display text-[12px] font-semibold text-zinc-100">{e.title}</p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-500">{e.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
