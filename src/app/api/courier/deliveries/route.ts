import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne, query } from '@/lib/db';

// GET /api/courier/deliveries — активные доставки курьера
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'courier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const deliveries = await queryRows(
      `SELECT d.*, o.order_number, o.delivery_address, o.total
       FROM deliveries d
       JOIN orders o ON d.order_id = o.id
       WHERE d.courier_id = $1
         AND d.status NOT IN ('delivered', 'cancelled')
       ORDER BY d.created_at DESC`,
      [user.id]
    );

    return NextResponse.json({ data: deliveries });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PATCH /api/courier/deliveries — обновить статус доставки
export async function PATCH(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'courier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const body = await req.json();
    const { id, action, photo, comment } = body;

    if (!id || !action) {
      return NextResponse.json({ error: 'Поля id и action обязательны' }, { status: 400 });
    }

    const validActions = ['pickup', 'transit', 'deliver'];
    if (!validActions.includes(action)) {
      return NextResponse.json(
        { error: 'Недопустимое действие. Допустимые: pickup, transit, deliver' },
        { status: 400 }
      );
    }

    // Проверяем, что доставка принадлежит этому курьеру
    const delivery = await queryOne<any>(
      `SELECT * FROM deliveries WHERE id = $1 AND courier_id = $2`,
      [id, user.id]
    );
    if (!delivery) {
      return NextResponse.json({ error: 'Доставка не найдена' }, { status: 404 });
    }

    // Формируем SET-часть запроса в зависимости от действия
    let setClauses: string[] = [];
    let params: any[] = [];
    let paramIdx = 1;

    if (action === 'pickup') {
      setClauses.push(`status = 'picked_up'`);
      setClauses.push(`picked_up_at = now()`);
      if (photo) {
        setClauses.push(`pickup_photo = $${paramIdx}`);
        params.push(photo);
        paramIdx++;
      }
    } else if (action === 'transit') {
      setClauses.push(`status = 'in_transit'`);
    } else if (action === 'deliver') {
      setClauses.push(`status = 'delivered'`);
      setClauses.push(`delivered_at = now()`);
      if (photo) {
        setClauses.push(`delivery_photo = $${paramIdx}`);
        params.push(photo);
        paramIdx++;
      }
    }

    if (comment) {
      setClauses.push(`comment = $${paramIdx}`);
      params.push(comment);
      paramIdx++;
    }

    // Добавляем id в конец параметров
    params.push(id);

    const updated = await queryOne<any>(
      `UPDATE deliveries
       SET ${setClauses.join(', ')}
       WHERE id = $${paramIdx}
       RETURNING *`,
      params
    );

    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
