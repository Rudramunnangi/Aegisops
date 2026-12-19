'use client';

import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DEMO_STEPS, type DemoStepNumber } from '@/data/demo';

interface DemoStepperProps {
  currentStep: DemoStepNumber;
  onSelectStep: (step: DemoStepNumber) => void;
  onPrevious: () => void;
  onNext: () => void;
}

export function DemoStepper({
  currentStep,
  onSelectStep,
  onPrevious,
  onNext,
}: DemoStepperProps) {
  return (
    <div className="border-t border-white/[0.06] px-5 pb-3 pt-2.5 lg:px-6">
      <div className="flex items-center gap-3">
        <div className="hidden shrink-0 items-center gap-2 pr-1 lg:flex">
          <span className="font-display text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
            Incident story
          </span>
          <span className="h-px w-6 bg-white/[0.1]" />
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 lg:grid-cols-4">
          {DEMO_STEPS.map((step) => {
            const active = currentStep === step.id;
            const complete = currentStep > step.id;
            const isMemoryStep = step.id === 3;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'group relative flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
                  active
                    ? isMemoryStep
                      ? 'border-cyan-400/40 bg-cyan-500/[0.1] shadow-[0_0_28px_-10px_rgba(6,182,212,0.75)]'
                      : 'border-[#3B82F6]/40 bg-[#3B82F6]/[0.08] shadow-[0_0_28px_-12px_rgba(59,130,246,0.7)]'
                    : complete
                      ? 'border-[#10B981]/20 bg-[#10B981]/[0.04] hover:border-[#10B981]/30 hover:bg-[#10B981]/[0.07]'
                      : 'border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]'
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-semibold transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]',
                    active
                      ? isMemoryStep
                        ? 'bg-cyan-400 text-[#042f2e] shadow-[0_0_16px_-2px_rgba(6,182,212,0.9)]'
                        : 'bg-[#3B82F6] text-white shadow-[0_0_16px_-2px_rgba(59,130,246,0.9)]'
                      : complete
                        ? 'bg-[#10B981]/15 text-[#34D399] ring-1 ring-[#10B981]/30'
                        : 'bg-white/[0.06] text-zinc-500 ring-1 ring-white/[0.08]'
                  )}
                >
                  {complete ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : step.id}
                </span>

                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block truncate font-display text-[11px] font-semibold tracking-[-0.01em]',
                      active ? 'text-zinc-50' : complete ? 'text-zinc-200' : 'text-zinc-400'
                    )}
                  >
                    {step.navLabel}
                  </span>
                  <span className="hidden truncate font-mono text-[9px] tracking-wide text-zinc-500 sm:block">
                    {step.navSub}
                  </span>
                </span>

                {active && (
                  <span
                    className={cn(
                      'absolute -bottom-px left-4 right-4 h-px',
                      isMemoryStep ? 'bg-cyan-400/70' : 'bg-[#3B82F6]/70'
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1 pl-1">
          <button
            type="button"
            onClick={onPrevious}
            disabled={currentStep === 1}
            aria-label="Previous demo step"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-400 transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-white/[0.08] disabled:hover:bg-white/[0.03] disabled:hover:text-zinc-400"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={currentStep === 4}
            aria-label="Next demo step"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-zinc-400 transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-white/[0.16] hover:bg-white/[0.06] hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-white/[0.08] disabled:hover:bg-white/[0.03] disabled:hover:text-zinc-400"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
