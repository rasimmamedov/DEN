import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    const status = req.nextUrl.searchParams.get('status') || undefined;

    let items;
    if (status && status !== 'все' && status !== 'Все') {
      items = await queryRows(
        'SELECT * FROM inventory WHERE kitchen_id = $1 AND status = $2 ORDER BY id',
        [user.kitchen_id, status]
      );
    } else {
      items = await queryRows(
        'SELECT * FROM inventory WHERE kitchen_id = $1 ORDER BY id',
        [user.kitchen_id]
      );
    }

    return NextResponse.json(items);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { name, zone, amount, unit, days_left, min_stock, status, supplier } = await req.json();

    const result = await queryOne<{ id: number }>(
      `INSERT INTO inventory (name, zone, amount, unit, days_left, min_stock, status, supplier, kitchen_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [name, zone, amount, unit, days_left, min_stock || 0, status, supplier, user.kitchen_id]
    );

    return NextResponse.json({ id: result?.id }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
