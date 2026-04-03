import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne, query } from '@/lib/db';

// GET /api/supplier/orders — список заказов поставщика
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'supplier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const profile = await queryOne<any>(
      `SELECT s.name as supplier_name
       FROM supplier_profiles sp
       JOIN suppliers s ON sp.supplier_id = s.id
       WHERE sp.user_id = $1`,
      [user.id]
    );
    if (!profile) {
      return NextResponse.json({ error: 'Профиль поставщика не найден' }, { status: 404 });
    }

    const status = req.nextUrl.searchParams.get('status');

    let sql = `SELECT * FROM supplier_orders WHERE supplier = $1`;
    const params: any[] = [profile.supplier_name];

    if (status) {
      sql += ` AND delivery_status = $2`;
      params.push(status);
    }

    sql += ` ORDER BY created_at DESC`;

    const orders = await queryRows(sql, params);

    return NextResponse.json({ data: orders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PATCH /api/supplier/orders — обновить статус заказа (confirm/reject/ship)
export async function PATCH(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'supplier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const body = await req.json();
    const { id, action } = body;

    if (!id || !action) {
      return NextResponse.json({ error: 'Поля id и action обязательны' }, { status: 400 });
    }

    // Маппинг действий на статусы
    const statusMap: Record<string, string> = {
      confirm: 'Подтверждён',
      reject: 'Отклонён',
      ship: 'В пути',
    };

    const newStatus = statusMap[action];
    if (!newStatus) {
      return NextResponse.json(
        { error: 'Недопустимое действие. Допустимые: confirm, reject, ship' },
        { status: 400 }
      );
    }

    // Проверяем, что заказ принадлежит этому поставщику
    const profile = await queryOne<any>(
      `SELECT s.name as supplier_name
       FROM supplier_profiles sp
       JOIN suppliers s ON sp.supplier_id = s.id
       WHERE sp.user_id = $1`,
      [user.id]
    );
    if (!profile) {
      return NextResponse.json({ error: 'Профиль поставщика не найден' }, { status: 404 });
    }

    const order = await queryOne<any>(
      `SELECT * FROM supplier_orders WHERE id = $1 AND supplier = $2`,
      [id, profile.supplier_name]
    );
    if (!order) {
      return NextResponse.json({ error: 'Заказ не найден' }, { status: 404 });
    }

    // Обновляем статус
    const updated = await queryOne<any>(
      `UPDATE supplier_orders
       SET delivery_status = $1
       WHERE id = $2
       RETURNING *`,
      [newStatus, id]
    );

    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
