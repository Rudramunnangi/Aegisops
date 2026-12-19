'use client';

import { Activity, Radio, Server } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DEMO_CONNECTIONS, DEMO_NODES, type DemoNode, type NodeHealth } from '@/data/demo';

interface SystemMapProps {
  nodeHealth: Record<string, NodeHealth>;
  onSelectNode: (nodeId: string) => void;
  selectedNode: DemoNode | null;
  selectedHealth: NodeHealth;
  selectedNote: string;
}

const HEALTH_STYLE: Record<NodeHealth, { stroke: string; fill: string; glow: string; label: string; dot: string }> = {
  healthy: { stroke: 'rgba(16, 185, 129, 0.55)', fill: '#10B981', glow: '0 0 0 1px rgba(16,185,129,0.12), 0 10px 28px -12px rgba(16,185,129,0.35)', label: 'Healthy', dot: '#10B981' },
  degraded: { stroke: 'rgba(245, 158, 11, 0.7)', fill: '#F59E0B', glow: '0 0 0 1px rgba(245,158,11,0.18), 0 0 28px -8px rgba(245,158,11,0.45)', label: 'Degraded', dot: '#F59E0B' },
  critical: { stroke: 'rgba(239, 68, 68, 0.85)', fill: '#EF4444', glow: '0 0 0 1px rgba(239,68,68,0.25), 0 0 32px -6px rgba(239,68,68,0.55)', label: 'Critical', dot: '#EF4444' },
  healed: { stroke: 'rgba(16, 185, 129, 0.9)', fill: '#34D399', glow: '0 0 0 1px rgba(16,185,129,0.3), 0 0 32px -6px rgba(16,185,129,0.55)', label: 'Healed', dot: '#34D399' },
};

const SERVICE_X: Record<string, number> = { 'checkout-service': 16, 'payment-worker': 50, 'ledger-sync': 84 };
const DEPENDENCY_X: Record<string, number> = { 'redis-session-pool': 27, 'pg-primary-cluster': 73 };

function worstHealth(a: NodeHealth, b: NodeHealth): NodeHealth {
  if (a === 'critical' || b === 'critical') return 'critical';
  if (a === 'degraded' || b === 'degraded') return 'degraded';
  if (a === 'healed' || b === 'healed') return 'healed';
  return 'healthy';
}

function NodeButton({ node, health, selected, onSelectNode }: { node: DemoNode; health: NodeHealth; selected: boolean; onSelectNode: (id: string) => void }) {
  const style = HEALTH_STYLE[health];
  const isCritical = health === 'critical';
  const isDegraded = health === 'degraded';
  return (
    <button
      type="button"
      onClick={() => onSelectNode(node.id)}
      className={cn(
        'group relative flex min-h-[92px] min-w-0 flex-col justify-center overflow-hidden rounded-xl border bg-[var(--node-bg)] px-4 py-3 text-left transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
        'hover:-translate-y-0.5 hover:bg-[var(--node-bg-hover)] focus-visible:outline-none',
        isCritical && 'animate-node-pulse-critical',
        isDegraded && 'animate-node-pulse-warning',
        selected && 'ring-2 ring-cyan-400/50 ring-offset-0'
      )}
      style={{ borderColor: style.stroke, boxShadow: style.glow }}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="relative mt-0.5 flex h-2.5 w-2.5 shrink-0">
            {(isCritical || isDegraded) && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-70" style={{ backgroundColor: style.dot }} />}
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: style.dot }} />
          </span>
          <span className="font-display text-[14px] font-semibold leading-snug tracking-[-0.01em] text-zinc-100 [overflow-wrap:anywhere]">
            {node.name}
          </span>
        </span>
        <span className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider" style={{ color: style.fill, backgroundColor: `${style.fill}14` }}>
          {health === 'healthy' ? 'OK' : style.label}
        </span>
      </div>
      <span className="mt-2 pl-5 text-[11px] leading-[1.45] text-zinc-400 [overflow-wrap:anywhere]">{node.subtitle}</span>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] opacity-80" style={{ background: `linear-gradient(90deg, transparent, ${style.fill}, transparent)` }} />
    </button>
  );
}

export function SystemMap({ nodeHealth, onSelectNode, selectedNode, selectedHealth, selectedNote }: SystemMapProps) {
  const services = DEMO_NODES.filter((node) => node.kind === 'service');
  const dependencies = DEMO_NODES.filter((node) => node.kind === 'dependency');
  const selected = selectedNode;

  return (
    <section id="system-map" className="glass-panel overflow-hidden rounded-2xl scroll-mt-28">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 ring-1 ring-cyan-500/20">
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-zinc-100">Interactive System Map</h2>
            <p className="text-[11px] text-zinc-500">Live topology · click any node to inspect its health, metrics, and role</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/25 bg-[#10B981]/[0.08] px-2.5 py-1 font-mono text-[9px] font-medium tracking-wider text-[#6EE7B7]">
          <Radio className="h-3 w-3" />
          LIVE FLOW
        </span>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
        <div className="relative min-w-0 border-b border-white/[0.06] px-5 py-5 lg:border-b-0 lg:border-r">
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <filter id="flow-glow"><feGaussianBlur stdDeviation="0.6" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            {DEMO_CONNECTIONS.map((connection) => {
              const fromX = SERVICE_X[connection.source];
              const toX = DEPENDENCY_X[connection.target];
              if (fromX === undefined || toX === undefined) return null;
              const health = worstHealth(nodeHealth[connection.source] ?? 'healthy', nodeHealth[connection.target] ?? 'healthy');
              const style = HEALTH_STYLE[health];
              const path = `M ${fromX} 30 C ${fromX} 50, ${toX} 50, ${toX} 72`;
              const active = health !== 'healthy';
              const particleDur = active ? 1.8 : 2.8;
              return (
                <g key={`${connection.source}-${connection.target}`}>
                  <path d={path} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={2.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  <path d={path} fill="none" stroke={style.fill} strokeOpacity={active ? 0.55 : 0.22} strokeWidth={active ? 1.4 : 1} strokeDasharray={active ? '2.5 3.5' : '1.5 4'} strokeLinecap="round" vectorEffect="non-scaling-stroke" className="animate-dash-flow" style={{ animationDuration: active ? '0.9s' : '1.8s' }} />
                  <circle r={active ? 1.1 : 0.8} fill={style.fill} opacity={active ? 0.95 : 0.55} filter="url(#flow-glow)"><animateMotion dur={`${particleDur}s`} repeatCount="indefinite" path={path} /></circle>
                  <circle r={active ? 0.8 : 0.55} fill={style.fill} opacity={active ? 0.6 : 0.3}><animateMotion dur={`${particleDur}s`} begin={`${particleDur / 2}s`} repeatCount="indefinite" path={path} /></circle>
                </g>
              );
            })}
          </svg>

          <div className="relative z-10 flex flex-col gap-8">
            <div>
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Services</p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {services.map((node) => (
                  <NodeButton key={node.id} node={node} health={nodeHealth[node.id] ?? 'healthy'} selected={selectedNode?.id === node.id} onSelectNode={onSelectNode} />
                ))}
              </div>
            </div>
            <div>
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">Shared dependencies</p>
              <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
                {dependencies.map((node) => (
                  <NodeButton key={node.id} node={node} health={nodeHealth[node.id] ?? 'healthy'} selected={selectedNode?.id === node.id} onSelectNode={onSelectNode} />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-3 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />Healthy</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />Warning</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />Critical</span>
            <span className="ml-auto font-mono text-[9px] tracking-wide text-zinc-600">PULSING DOT = ACTIVE INCIDENT</span>
          </div>
        </div>

        <div className="min-w-0 bg-[var(--panel-bg-soft)]/40 p-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Node Inspector</p>
          {selected ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 ring-1 ring-cyan-500/20">
                  <Server className="h-5 w-5 text-cyan-300" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">{selected.kind === 'dependency' ? 'Shared dependency' : 'Service'}</p>
                  <h3 className="mt-0.5 font-display text-[18px] font-semibold tracking-[-0.02em] text-zinc-100 [overflow-wrap:anywhere]">{selected.name}</h3>
                  <p className="text-[11px] text-zinc-400 [overflow-wrap:anywhere]">{selected.subtitle}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-wider" style={{ color: HEALTH_STYLE[selectedHealth].fill, borderColor: `${HEALTH_STYLE[selectedHealth].fill}55`, backgroundColor: `${HEALTH_STYLE[selectedHealth].fill}12` }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: HEALTH_STYLE[selectedHealth].fill }} />
                  {HEALTH_STYLE[selectedHealth].label}
                </span>
                <span className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] text-zinc-400">{selected.metrics.rps} rps</span>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">What it does</p>
                <p className="mt-2 text-[12px] leading-relaxed text-zinc-300">{selected.plainDescription}</p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Technical role</p>
                <p className="mt-2 break-words rounded-xl border border-white/[0.06] bg-[#0c0c0e]/80 p-3 font-mono text-[10px] leading-relaxed text-zinc-400">{selected.technicalRole}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/70 p-2.5"><p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">p99</p><p className="mt-1 font-display text-[13px] font-semibold tabular-nums text-zinc-100">{selected.metrics.p99}</p></div>
                <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/70 p-2.5"><p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Throughput</p><p className="mt-1 font-display text-[13px] font-semibold tabular-nums text-zinc-100 whitespace-nowrap">{selected.metrics.rps}</p></div>
                <div className="rounded-lg border border-white/[0.06] bg-[#0c0c0e]/70 p-2.5"><p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">Error rate</p><p className="mt-1 font-display text-[13px] font-semibold tabular-nums text-zinc-100">{selected.metrics.errorRate}</p></div>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Right now</p>
                <p className="mt-2 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.08] p-3 text-[12px] leading-relaxed text-cyan-50">{selectedNote}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] p-5">
              <p className="font-display text-[13px] font-semibold text-zinc-200">Select a node to inspect it</p>
              <p className="mt-2 text-[12px] leading-relaxed text-zinc-500">Click any service or dependency on the map to see its plain-English role, technical details, live status, and current incident note.</p>
              <div className="mt-4 space-y-2">
                {DEMO_NODES.map((n) => (
                  <button key={n.id} type="button" onClick={() => onSelectNode(n.id)} className="flex w-full items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left hover:bg-white/[0.05]">
                    <span className="text-[11px] text-zinc-300">{n.name}</span>
                    <span className="font-mono text-[9px] uppercase tracking-wider" style={{ color: HEALTH_STYLE[nodeHealth[n.id] ?? 'healthy'].fill }}>{HEALTH_STYLE[nodeHealth[n.id] ?? 'healthy'].label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
