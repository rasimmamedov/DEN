import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const row = await queryOne<{ data: any }>(
      "SELECT data FROM analytics_data WHERE kitchen_id = $1 AND period = 'weekly' ORDER BY id DESC LIMIT 1",
      [user.kitchen_id]
    );

    // Fallback: if no kitchen-specific analytics, try legacy row without kitchen_id
    if (!row) {
      const legacyRow = await queryOne<{ data: any }>(
        "SELECT data FROM analytics_data WHERE kitchen_id IS NULL AND period = 'weekly' ORDER BY id DESC LIMIT 1"
      );
      return NextResponse.json(legacyRow?.data || {});
    }

    return NextResponse.json(row.data || {});
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
