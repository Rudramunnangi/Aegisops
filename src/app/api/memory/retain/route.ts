import { NextRequest, NextResponse } from 'next/server';
import { hindsightRetain, formatError } from '@/lib/hindsight';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const verifiedBy = typeof body?.verifiedBy === 'string' ? body.verifiedBy : '';
    if (!verifiedBy.trim()) {
      return NextResponse.json({ error: 'verifiedBy is required for human-gated retention' }, { status: 400 });
    }

    const content = typeof body?.content === 'string'
      ? body.content
      : JSON.stringify(body?.payload ?? body?.memory ?? body);
    const context = typeof body?.context === 'string' ? body.context : 'aegisops-incident-resolution';
    const metadata = (body?.metadata && typeof body.metadata === 'object') ? body.metadata as Record<string, string> : undefined;
    const documentId = typeof body?.documentId === 'string' ? body.documentId : (typeof body?.incidentId === 'string' ? body.incidentId : undefined);

    const result = await hindsightRetain({ content, context, verifiedBy, metadata, documentId });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Retain error:', error);
    return NextResponse.json(
      { success: false, error: 'Retain failed', details: formatError(error) },
      { status: 500 }
    );
  }
}
