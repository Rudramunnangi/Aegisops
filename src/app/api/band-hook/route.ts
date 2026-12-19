import { NextRequest, NextResponse } from 'next/server';
import { triageAlert } from '@/lib/ai-engine';
import { hindsightRetain, hindsightRecall, hindsightReflect } from '@/lib/hindsight';
import type { BandHookPayload, Alert } from '@/types';
import { verifiedRunbooks } from '@/data/seed';

const AGENTS = {
  'triage-lead': { id: 'triage-lead', name: '@TriageLead', role: 'TriageLead' as const },
  'memory-archivist': { id: 'memory-archivist', name: '@MemoryArchivist', role: 'MemoryArchivist' as const },
  'runbook-guard': { id: 'runbook-guard', name: '@RunbookGuard', role: 'RunbookGuard' as const },
};

export async function POST(request: NextRequest) {
  try {
    const body: BandHookPayload = await request.json();
    const { agentId, action, payload, timestamp } = body;
    const agent = AGENTS[agentId as keyof typeof AGENTS];
    if (!agent) return NextResponse.json({ error: 'Unknown agent' }, { status: 400 });

    let result: unknown = null;
    switch (action) {
      case 'alert': {
        const alert: Alert = {
          id: `band-${Date.now()}`,
          timestamp: timestamp || new Date().toISOString(),
          service: String(payload.service || ''),
          severity: (payload.severity as Alert['severity']) || 'SEV-2',
          title: String(payload.title || ''),
          message: String(payload.message || ''),
          logs: payload.logs as string | undefined,
          stackTrace: payload.stackTrace as string | undefined,
          source: 'band',
        };
        result = await triageAlert(alert);
        break;
      }
      case 'retain': {
        const p = payload as Record<string, unknown>;
        const verifiedBy = String(p.verifiedBy || '');
        const content = typeof p.content === 'string' ? p.content : JSON.stringify(p.memory ?? payload);
        result = await hindsightRetain({ content, verifiedBy, context: 'band-retain', metadata: { source: 'band-hook' } });
        break;
      }
      case 'recall': {
        const p = payload as Record<string, unknown>;
        const query = String(p.query || '');
        const limit = typeof p.limit === 'number' ? p.limit : undefined;
        result = await hindsightRecall({ query, limit });
        break;
      }
      case 'reflect': {
        const p = payload as Record<string, unknown>;
        const query = String(p.query || '');
        result = await hindsightReflect({ query, context: 'band-reflect' });
        break;
      }
      case 'execute_runbook': {
        const { runbookId } = payload as { runbookId: string };
        const runbook = verifiedRunbooks.find((r) => r.id === runbookId);
        if (!runbook) return NextResponse.json({ error: 'Runbook not found' }, { status: 404 });
        result = { runbook, status: 'queued_for_execution' };
        break;
      }
      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }

    return NextResponse.json({ success: true, agent: agent.name, action, result, timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('Band hook error:', error);
    return NextResponse.json({ error: 'Band hook failed', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    agents: Object.values(AGENTS),
    endpoints: {
      triage: 'POST /api/band-hook { agentId, action: "alert", payload: Alert }',
      retain: 'POST /api/band-hook { agentId, action: "retain", payload: { content, verifiedBy } }',
      recall: 'POST /api/band-hook { agentId, action: "recall", payload: { query, limit } }',
      reflect: 'POST /api/band-hook { agentId, action: "reflect", payload: { query } }',
      execute_runbook: 'POST /api/band-hook { agentId, action: "execute_runbook", payload: { runbookId } }',
    },
  });
}
