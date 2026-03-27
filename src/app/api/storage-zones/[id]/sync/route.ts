import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { weight, item_count } = await req.json();
    await query(
      'UPDATE storage_zones SET last_weight = $1, last_item_count = $2, last_sync_at = now() WHERE id = $3',
      [weight, item_count, id]
    );
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
