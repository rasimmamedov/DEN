import { NextRequest, NextResponse } from 'next/server';
import { query, queryRows } from '@/lib/db';
import { getAuthUser } from '@/lib/server-auth';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });

    const kitchenId = user.kitchen_id;
    if (!kitchenId) return NextResponse.json([]);

    const rows = await queryRows(
      'SELECT * FROM storage_zones WHERE kitchen_id = $1 ORDER BY sort_order',
      [kitchenId]
    );
    return NextResponse.json(rows);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
