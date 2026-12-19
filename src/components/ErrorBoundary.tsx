'use client';

import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  label: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error(`[AegisOps] ${this.props.label} crashed:`, error);
  }

  private handleReload = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-panel flex h-full min-h-[180px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#F59E0B]/25 p-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F59E0B]/10 ring-1 ring-[#F59E0B]/20">
            <AlertTriangle className="h-5 w-5 text-[#FBBF24]" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-zinc-100">{this.props.label} hit a snag</p>
            <p className="mt-1 text-xs text-zinc-400">The rest of the workspace is still safe. Reload just this section.</p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2 font-display text-xs font-medium text-zinc-200 transition-all duration-300 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] hover:border-white/[0.18] hover:bg-white/[0.08]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reload Section
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
