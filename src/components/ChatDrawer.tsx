'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Send, Sparkles, Trash2, X, Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ChatContextPayload = {
  stepId: number;
  stepLabel: string;
  dayLabel: string;
  headline: string;
  summary: string;
  confidence: number;
  memoryCount: number;
  memoryNote: string;
  rootCausePlain: string;
  rootCauseTechnical: string;
  affectedServices: string[];
  sharedDependency: string;
  failedApproaches: { command: string; reason: string; blockedByMemory: boolean }[];
  runbookTitle?: string | null;
  recall?: { incidentId: string; similarity: number; blockedCommand: string; safeFixTitle: string } | null;
  fleetScan?: { service: string; status: string; finding: string }[] | null;
  metrics: { p99: string; errorRate: string; throughput: string };
  approved: boolean;
  fixApplied: boolean;
  fleetPatched: boolean;
};

type Msg = { id: string; role: 'user' | 'assistant'; content: string; ts: string };

const STARTERS = [
  'Why is checkout failing right now?',
  'What does Hindsight recall?',
  'Explain the root cause simply',
  'Is the proposed fix safe?',
  'What services should we scan next?',
];

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function Bubble({ msg }: { msg: Msg }) {
  const [copied, setCopied] = useState(false);
  const isUser = msg.role === 'user';
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg.content); setCopied(true); setTimeout(() => setCopied(false), 1200); } catch {}
  };
  return (
    <div className={cn('flex gap-2.5', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 ring-1 ring-cyan-500/20">
          <Bot className="h-3.5 w-3.5 text-cyan-400" />
        </div>
      )}
      <div className={cn('group max-w-[85%] rounded-2xl px-3.5 py-2.5', isUser ? 'bg-[#3B82F6] text-white' : 'border border-white/[0.08] bg-white/[0.04] text-zinc-200')}>
        <div className="whitespace-pre-wrap break-words text-[12px] leading-relaxed">{msg.content}</div>
        <div className={cn('mt-1.5 flex items-center gap-2 text-[9px]', isUser ? 'text-blue-100/80 justify-end' : 'text-zinc-500')}>
          <span className="font-mono">{msg.ts}</span>
          {!isUser && (
            <button type="button" onClick={copy} className="inline-flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 hover:text-zinc-300">
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ChatDrawer({
  open,
  onClose,
  context,
}: {
  open: boolean;
  onClose: () => void;
  context: ChatContextPayload;
}) {
  const [messages, setMessages] = useState<Msg[]>([
    { id: 'm0', role: 'assistant', content: "I'm AegisOps Copilot. I can explain this incident, what Hindsight remembers, and whether the proposed fix is safe — grounded in the current simulation state.", ts: nowLabel() },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'grounded-local' | 'live-ai' | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { if (open) setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }), 50); }, [open]);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, busy]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', content: question, ts: nowLabel() };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, context, messages: next.map(m => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json();
      const answer = typeof data?.answer === 'string' ? data.answer : 'I could not generate a response.';
      if (data?.mode === 'live-ai' || data?.mode === 'grounded-local') setMode(data.mode);
      setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', content: answer, ts: nowLabel() }]);
    } catch {
      setMessages((prev) => [...prev, { id: `e-${Date.now()}`, role: 'assistant', content: 'Chat request failed. The dashboard is still usable.', ts: nowLabel() }]);
      setMode('grounded-local');
    } finally {
      setBusy(false);
    }
  };

  const contextLabel = useMemo(() => `Context: Step ${context.stepId} · ${context.stepLabel} · ${context.memoryCount} memories`, [context]);

  return (
    <>
      <div className={cn('fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] transition-opacity duration-300', open ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={onClose} aria-hidden="true" />
      <aside className={cn('glass-panel-strong fixed right-0 top-0 z-[70] flex h-full w-full sm:w-[440px] flex-col border-l border-white/[0.08] shadow-2xl transition-transform duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]', open ? 'translate-x-0' : 'translate-x-full')} aria-label="AegisOps Copilot" aria-hidden={!open}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.08] px-4 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-[0_0_20px_-6px_rgba(6,182,212,0.7)]">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-[14px] font-semibold text-zinc-100">AegisOps Copilot</h2>
                <span className={cn('rounded-full border px-2 py-0.5 font-mono text-[8px] font-semibold uppercase tracking-wider', mode === 'live-ai' ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#6EE7B7]' : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200')}>
                  {mode === 'live-ai' ? 'Live AI' : 'Grounded Local Mode'}
                </span>
              </div>
              <p className="mt-0.5 truncate font-mono text-[9px] text-zinc-500">{contextLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => { setMessages([messages[0]]); setMode(null); }} className="rounded-lg p-2 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200" aria-label="Clear conversation" title="Clear conversation">
              <Trash2 className="h-4 w-4" />
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-2 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200" aria-label="Close chat">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="shrink-0 border-b border-white/[0.06] px-4 py-3">
          <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-zinc-500">Quick prompts</p>
          <div className="flex flex-wrap gap-1.5">
            {STARTERS.map((s) => (
              <button key={s} type="button" onClick={() => void send(s)} className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10px] text-zinc-300 transition-colors hover:border-cyan-500/30 hover:bg-cyan-500/[0.08] hover:text-cyan-100">
                {s}
              </button>
            ))}
          </div>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.map((m) => <Bubble key={m.id} msg={m} />)}
          {busy && (
            <div className="flex gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 ring-1 ring-cyan-500/20">
                <Bot className="h-3.5 w-3.5 text-cyan-400" />
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-3 text-[12px] text-zinc-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-400 [animation-delay:300ms]" />
                  <span className="ml-2">Thinking from current incident context…</span>
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-white/[0.08] p-4">
          <div className="flex items-end gap-2 rounded-xl border border-white/[0.1] bg-[#0c0c0e]/80 p-2 focus-within:border-cyan-500/40">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(input); } }}
              rows={2}
              placeholder="Ask about the outage, Hindsight memory, or the fix..."
              className="max-h-32 min-h-[44px] flex-1 resize-y bg-transparent px-2 py-1.5 text-[12px] leading-relaxed text-zinc-200 placeholder:text-zinc-600 focus:outline-none"
            />
            <button type="button" onClick={() => void send(input)} disabled={busy || !input.trim()} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-[#042f2e] transition-all hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40">
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-[9px] leading-relaxed text-zinc-500">
            Grounded to current dashboard state. {mode === 'live-ai' ? 'Live LLM responses enabled.' : 'No LLM key detected — deterministic grounded replies.'} <span className="text-zinc-600">Enter to send · Shift+Enter for newline</span>
          </p>
        </div>
      </aside>
    </>
  );
}
