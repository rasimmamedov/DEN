import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, queryRows } from '@/lib/db';

// GET /api/courier/balance — баланс и транзакции курьера
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'courier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    // Считаем баланс: начисления минус выплаты
    const balanceResult = await queryOne<any>(
      `SELECT COALESCE(SUM(
        CASE WHEN type = 'payout' THEN -amount ELSE amount END
       ), 0) as balance
       FROM token_transactions
       WHERE user_id = $1`,
      [user.id]
    );

    // Последние 50 транзакций
    const transactions = await queryRows(
      `SELECT *
       FROM token_transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [user.id]
    );

    return NextResponse.json({
      data: {
        balance: parseFloat(balanceResult?.balance ?? '0'),
        transactions,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
