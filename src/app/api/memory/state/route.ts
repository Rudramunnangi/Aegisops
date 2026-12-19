import { NextResponse } from 'next/server';
import { getMemoryStatus, formatError } from '@/lib/hindsight';

export async function GET() {
  try {
    const state = await getMemoryStatus();
    return NextResponse.json(state, { status: state.ok ? 200 : 503 });
  } catch (error) {
    console.error('State error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to get Hindsight state', details: formatError(error) },
      { status: 500 }
    );
  }
}
