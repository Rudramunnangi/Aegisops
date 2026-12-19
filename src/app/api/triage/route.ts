import { NextRequest, NextResponse } from 'next/server';
import { triageAlert } from '@/lib/ai-engine';
import type { Alert } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const alert: Alert = {
      id: body.id || `alert-${Date.now()}`,
      timestamp: body.timestamp || new Date().toISOString(),
      service: body.service,
      severity: body.severity,
      title: body.title,
      message: body.message,
      logs: body.logs,
      stackTrace: body.stackTrace,
      source: body.source || 'custom',
    };

    const result = await triageAlert(alert);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Triage error:', error);
    return NextResponse.json(
      { error: 'Triage failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}