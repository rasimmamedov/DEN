import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, query } from '@/lib/db';

// POST /api/token/topup — пополнение баланса токенов кухни
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const body = await req.json();
    const { amount } = body;

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ error: 'Сумма должна быть положительным числом' }, { status: 400 });
    }

    // Создаём запись баланса если ещё нет (upsert)
    await query(
      `INSERT INTO token_balances (kitchen_id, balance, updated_at)
       VALUES ($1, 0, now())
       ON CONFLICT (kitchen_id) DO NOTHING`,
      [user.kitchen_id]
    );

    // Обновляем баланс атомарно и получаем новое значение
    const balanceRow = await queryOne<any>(
      `UPDATE token_balances
       SET balance = balance + $1, updated_at = now()
       WHERE kitchen_id = $2
       RETURNING balance`,
      [amount, user.kitchen_id]
    );

    const newBalance = parseFloat(balanceRow!.balance);

    // Записываем транзакцию
    const transaction = await queryOne<any>(
      `INSERT INTO token_transactions
         (kitchen_id, user_id, type, amount, balance_after, description)
       VALUES ($1, $2, 'topup', $3, $4, $5)
       RETURNING *`,
      [user.kitchen_id, user.id, amount, newBalance, 'Пополнение баланса']
    );

    return NextResponse.json({
      data: {
        newBalance,
        transaction,
      },
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
