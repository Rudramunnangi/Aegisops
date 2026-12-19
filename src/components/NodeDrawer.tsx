'use client';

import { useEffect } from 'react';
import { Activity, Gauge, Server, X } from 'lucide-react';
import type { DemoNode, NodeHealth } from '@/data/demo';

interface NodeDrawerProps {
  node: DemoNode | null;
  health: NodeHealth;
  note: string;
  onClose: () => void;
}

const HEALTH_BADGE: Record<NodeHealth, string> = {
  healthy: 'border-[#10B981]/30 bg-[#10B981]/10 text-[#6EE7B7]',
  degraded: 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FCD34D]',
  critical: 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#FCA5A5]',
  healed: 'border-[#10B981]/40 bg-[#10B981]/15 text-[#A7F3D0]',
};

const HEALTH_LABEL: Record<NodeHealth, string> = {
  healthy: 'Healthy',
  degraded: 'Degraded',
  critical: 'Critical',
  healed: 'Healed',
};

export function NodeDrawer({ node, health, note, onClose }: NodeDrawerProps) {
  useEffect(() => {
    if (!node) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [node, onClose]);

  if (!node) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`${node.name} details`}>
      <button
        type="button"
        aria-label="Close node details"
        className="absolute inset-0 cursor-default bg-[#09090B]/70 backdrop-blur-sm"
        onClick={onClose}
      />

      <aside className="glass-panel-strong animate-slide-in-right absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/[0.08] shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.08] p-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 ring-1 ring-cyan-500/20">
              <Server className="h-5 w-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-zinc-500">
                {node.kind === 'dependency' ? 'Shared dependency' : 'Service'}
              </p>
              <h2 className="mt-0.5 truncate font-display text-lg font-semibold tracking-[-0.02em] text-zinc-50">{node.name}</h2>
              <p className="truncate text-[11px] text-zinc-400">{node.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-400 transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider ${HEALTH_BADGE[health]}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {HEALTH_LABEL[health]}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] text-zinc-300">
              <Activity className="h-3 w-3 text-zinc-500" />
              {node.metrics.rps} rps
            </span>
          </div>

          <div>
            <h3 className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">What it does</h3>
            <p className="mt-2 text-[12px] leading-relaxed text-zinc-300">{node.plainDescription}</p>
          </div>

          <div>
            <h3 className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Technical role</h3>
            <p className="mt-2 break-words rounded-xl border border-white/[0.06] bg-[#0c0c0e] p-3 font-mono text-[10px] leading-relaxed text-zinc-400">
              {node.technicalRole}
            </p>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              <Gauge className="h-3.5 w-3.5" /> Normal metrics
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e] p-2.5">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">p99</p>
                <p className="mt-1 font-display text-[13px] font-semibold tabular-nums text-zinc-100">{node.metrics.p99}</p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e] p-2.5">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Throughput</p>
                <p className="mt-1 font-display text-[13px] font-semibold tabular-nums text-zinc-100">{node.metrics.rps}</p>
              </div>
              <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e] p-2.5">
                <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Error rate</p>
                <p className="mt-1 font-display text-[13px] font-semibold tabular-nums text-zinc-100">{node.metrics.errorRate}</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Right now</h3>
            <p className="mt-2 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.08] p-3 text-[12px] leading-relaxed text-cyan-50">
              {note}
            </p>
          </div>
        </div>

        <div className="shrink-0 border-t border-white/[0.08] p-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2.5 font-display text-[12px] font-medium text-zinc-200 transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-white/[0.18] hover:bg-white/[0.07]"
          >
            Close details
          </button>
        </div>
      </aside>
    </div>
  );
}
