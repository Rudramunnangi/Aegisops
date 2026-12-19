import { NextRequest, NextResponse } from 'next/server';
import { hindsightReflect, formatError } from '@/lib/hindsight';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const query = typeof body?.query === 'string' ? body.query : '';
    if (!query.trim()) return NextResponse.json({ error: 'query is required' }, { status: 400 });
    const context = typeof body?.context === 'string' ? body.context : undefined;
    const result = await hindsightReflect({ query, context });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Reflect error:', error);
    return NextResponse.json({ success: false, error: 'Reflect failed', details: formatError(error) }, { status: 500 });
  }
}
