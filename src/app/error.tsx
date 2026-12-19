'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#09090B] p-6">
      <div className="glass-panel w-full max-w-md rounded-2xl border border-[#F59E0B]/25 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F59E0B]/10 ring-1 ring-[#F59E0B]/20">
          <AlertTriangle className="h-5 w-5 text-[#FBBF24]" />
        </div>
        <h1 className="mt-4 font-display text-lg font-semibold tracking-[-0.02em] text-zinc-100">Workspace hit a snag</h1>
        <p className="mt-2 text-[12px] leading-relaxed text-zinc-400">
          The demo data is safe. Reload the workspace to get back to Step 1.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 font-display text-[12px] font-medium text-zinc-200 transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-white/[0.18] hover:bg-white/[0.08]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reload Workspace
        </button>
      </div>
    </div>
  );
}
