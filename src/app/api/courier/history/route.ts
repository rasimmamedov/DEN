import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// GET /api/courier/history — история завершённых доставок курьера
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'courier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');

    let sql = `
      SELECT d.*, o.order_number, o.delivery_address, o.total
      FROM deliveries d
      JOIN orders o ON d.order_id = o.id
      WHERE d.courier_id = $1
        AND d.status = 'delivered'`;
    const params: any[] = [user.id];

    if (from) {
      params.push(from);
      sql += ` AND d.delivered_at >= $${params.length}::date`;
    }
    if (to) {
      params.push(to);
      sql += ` AND d.delivered_at < ($${params.length}::date + interval '1 day')`;
    }

    sql += ` ORDER BY d.delivered_at DESC`;

    const deliveries = await queryRows(sql, params);

    return NextResponse.json({ data: deliveries });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
