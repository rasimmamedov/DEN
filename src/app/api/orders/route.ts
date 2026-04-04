import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne, query } from '@/lib/db';

const KITCHEN_ROLES = ['owner', 'chef', 'cook'];

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!KITCHEN_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const orders = await queryRows(
      'SELECT * FROM orders WHERE kitchen_id = $1 ORDER BY created_at DESC',
      [user.kitchen_id]
    );

    return NextResponse.json(orders);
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
    if (!KITCHEN_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { order_number, table_info, items, total, status } = await req.json();

    const result = await queryOne<{ id: number; order_number: string }>(
      `INSERT INTO orders (order_number, table_info, items, total, status, kitchen_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, order_number`,
      [order_number, table_info || 'Доставка', JSON.stringify(items), total, status || 'Новый', user.kitchen_id]
    );

    return NextResponse.json(result, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!KITCHEN_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const body = await req.json();
    const { id, status } = body;

    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    const result = await query(
      'UPDATE orders SET status = $1 WHERE id = $2 AND kitchen_id = $3',
      [status, id, user.kitchen_id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Не найдено' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
