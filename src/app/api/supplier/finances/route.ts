import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, queryRows } from '@/lib/db';

// GET /api/supplier/finances — финансовый отчёт поставщика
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
      `SELECT sp.*, s.name as supplier_name
       FROM supplier_profiles sp
       JOIN suppliers s ON sp.supplier_id = s.id
       WHERE sp.user_id = $1`,
      [user.id]
    );
    if (!profile) {
      return NextResponse.json({ error: 'Профиль поставщика не найден' }, { status: 404 });
    }

    // Общий доход: сумма завершённых заказов (статус 'Доставлен')
    const revenueResult = await queryOne<any>(
      `SELECT COALESCE(SUM(
         CASE
           WHEN items ~ '^[0-9]' THEN 0
           ELSE 0
         END
       ), 0) as total,
       COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND delivery_status = 'Доставлен'`,
      [profile.supplier_name]
    );

    // Более точный доход из token_transactions
    const tokenRevenue = await queryOne<any>(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM token_transactions
       WHERE user_id = $1
         AND type = 'payment'`,
      [user.id]
    );

    // Задолженности: незавершённые заказы (подтверждены или в пути)
    const debtsResult = await queryOne<any>(
      `SELECT COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND delivery_status IN ('Подтверждён', 'В пути')`,
      [profile.supplier_name]
    );

    // История платежей
    const paymentHistory = await queryRows(
      `SELECT *
       FROM token_transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [user.id]
    );

    // Баланс к выплате: начисления минус выплаты
    const balanceResult = await queryOne<any>(
      `SELECT COALESCE(SUM(
         CASE WHEN type = 'payout' THEN -amount ELSE amount END
       ), 0) as balance
       FROM token_transactions
       WHERE user_id = $1`,
      [user.id]
    );

    return NextResponse.json({
      data: {
        totalRevenue: parseFloat(tokenRevenue?.total ?? '0'),
        completedOrders: revenueResult?.count ?? 0,
        debts: debtsResult?.count ?? 0,
        paymentHistory,
        balance: parseFloat(balanceResult?.balance ?? '0'),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
