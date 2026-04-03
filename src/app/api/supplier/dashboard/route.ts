import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne } from '@/lib/db';

// GET /api/supplier/dashboard — дашборд поставщика
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'supplier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    // Получаем профиль поставщика и имя из suppliers
    const profile = await queryOne<any>(
      `SELECT sp.*, s.name as supplier_name
       FROM supplier_profiles sp
       JOIN suppliers s ON sp.supplier_id = s.id
       WHERE sp.user_id = $1`,
      [user.id]
    );
    if (!profile) {
      return NextResponse.json({ error: 'Профиль поставщика не найден' }, { status: 404 });
    }

    // Активные заказы (не доставлен и не отклонён)
    const activeResult = await queryOne<any>(
      `SELECT COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND delivery_status NOT IN ('Доставлен', 'Отклонён')`,
      [profile.supplier_name]
    );

    // Доход за текущий месяц из токен-транзакций
    const revenueResult = await queryOne<any>(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM token_transactions
       WHERE user_id = $1
         AND reference_type = 'supplier_order'
         AND type = 'payment'
         AND created_at >= date_trunc('month', now())`,
      [user.id]
    );

    // Ожидают отправки (подтверждённые, но ещё не отправленные)
    const pendingResult = await queryOne<any>(
      `SELECT COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND delivery_status = 'Подтверждён'`,
      [profile.supplier_name]
    );

    return NextResponse.json({
      data: {
        activeOrders: activeResult?.count ?? 0,
        monthlyRevenue: parseFloat(revenueResult?.total ?? '0'),
        rating: parseFloat(profile.rating),
        pendingShipment: pendingResult?.count ?? 0,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
