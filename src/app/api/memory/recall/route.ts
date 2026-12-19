import { NextRequest, NextResponse } from 'next/server';
import { hindsightRecall, formatError } from '@/lib/hindsight';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const query = typeof body?.query === 'string' ? body.query : '';
    if (!query.trim()) return NextResponse.json({ error: 'query is required' }, { status: 400 });
    const type = body?.type === 'world' || body?.type === 'experience' || body?.type === 'observation' ? body.type : undefined;
    const limit = typeof body?.limit === 'number' ? body.limit : undefined;
    const result = await hindsightRecall({ query, type, limit });
    return NextResponse.json({ success: true, query, count: result.memories.length, ...result });
  } catch (error) {
    console.error('Recall error:', error);
    return NextResponse.json({ success: false, error: 'Recall failed', details: formatError(error) }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query') || '';
    if (!query.trim()) return NextResponse.json({ error: 'query is required' }, { status: 400 });
    const typeParam = searchParams.get('type');
    const type = typeParam === 'world' || typeParam === 'experience' || typeParam === 'observation' ? typeParam : undefined;
    const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : undefined;
    const result = await hindsightRecall({ query, type, limit });
    return NextResponse.json({ success: true, query, count: result.memories.length, ...result });
  } catch (error) {
    console.error('Recall error:', error);
    return NextResponse.json({ success: false, error: 'Recall failed', details: formatError(error) }, { status: 500 });
  }
}
