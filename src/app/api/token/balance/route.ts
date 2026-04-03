import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, queryRows } from '@/lib/db';

// GET /api/token/balance — баланс токенов кухни + история транзакций
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const result = await queryOne<any>(
      `SELECT balance
       FROM token_balances
       WHERE kitchen_id = $1`,
      [user.kitchen_id]
    );

    const transactions = await queryRows(
      `SELECT id, type, amount::float as amount, balance_after::float as balance_after,
              description, reference_type, reference_id, created_at
       FROM token_transactions
       WHERE kitchen_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [user.kitchen_id]
    );

    return NextResponse.json({
      balance: parseFloat(result?.balance ?? '0'),
      transactions: transactions.map((t: any) => ({
        id: t.id,
        type: t.type === 'payment' ? 'charge' : t.type,
        amount: t.amount,
        description: t.description || `${t.reference_type || 'Операция'} #${t.reference_id || ''}`,
        date: t.created_at,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
