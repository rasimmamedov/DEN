import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, query } from '@/lib/db';

// POST /api/admin/quick-purchase — быстрая закупка с группировкой по поставщикам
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
    const { items, deliveryDate } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Список товаров обязателен' }, { status: 400 });
    }

    // Резолвим имена поставщиков для items с supplier_id
    for (const item of items) {
      if (item.supplier_id && !item.supplier) {
        const s = await queryOne<any>(
          'SELECT name FROM suppliers WHERE id = $1',
          [item.supplier_id]
        );
        if (s) item.supplier = s.name;
      }
    }

    // Группируем товары по поставщику
    const grouped: Record<string, any[]> = {};
    for (const item of items) {
      const key = item.supplier || 'Без поставщика';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(item);
    }

    const estimatedCost = items.reduce(
      (sum: number, i: any) => sum + (parseFloat(i.estimatedCost || i.estimated_cost) || 0), 0
    );

    // Проверяем и готовим баланс если есть стоимость
    if (estimatedCost > 0) {
      await query(
        `INSERT INTO token_balances (kitchen_id, balance, updated_at)
         VALUES ($1, 0, now())
         ON CONFLICT (kitchen_id) DO NOTHING`,
        [user.kitchen_id]
      );

      const currentBalance = await queryOne<any>(
        `SELECT balance FROM token_balances WHERE kitchen_id = $1`,
        [user.kitchen_id]
      );

      if (parseFloat(currentBalance?.balance ?? '0') < estimatedCost) {
        return NextResponse.json(
          { error: 'Недостаточно средств на балансе' },
          { status: 400 }
        );
      }
    }

    // Создаём отдельный supplier_order для каждого поставщика
    const orders: any[] = [];
    for (const [supplierName, supplierItems] of Object.entries(grouped)) {
      const itemsText = supplierItems
        .map((i: any) => `${i.name || i.ingredient} ${i.amount || i.quantity || i.to_buy} ${i.unit}`)
        .join(', ');

      const order = await queryOne<any>(
        `INSERT INTO supplier_orders
           (supplier, items, delivery_date, delivery_status, timing_status, kitchen_id)
         VALUES ($1, $2, $3, 'Ожидаем подтверждения', 'ожидаем', $4)
         RETURNING *`,
        [supplierName, itemsText, deliveryDate || '', user.kitchen_id]
      );

      orders.push(order);
    }

    let newBalance: number | null = null;

    // Списание токенов одной транзакцией на общую сумму
    if (estimatedCost > 0) {
      const balanceRow = await queryOne<any>(
        `UPDATE token_balances
         SET balance = balance - $1, updated_at = now()
         WHERE kitchen_id = $2
         RETURNING balance`,
        [estimatedCost, user.kitchen_id]
      );

      newBalance = parseFloat(balanceRow!.balance);

      // Сводная строка товаров для описания транзакции
      const allItemsText = items
        .map((i: any) => `${i.name || i.ingredient} ${i.amount || i.quantity || i.to_buy} ${i.unit}`)
        .join(', ');

      await query(
        `INSERT INTO token_transactions
           (kitchen_id, user_id, type, amount, balance_after, description, reference_type, reference_id)
         VALUES ($1, $2, 'payment', $3, $4, $5, 'supplier_order', $6)`,
        [
          user.kitchen_id,
          user.id,
          estimatedCost,
          newBalance,
          `Закупка: ${allItemsText}`,
          orders[0]?.id,
        ]
      );
    }

    return NextResponse.json({
      data: {
        orders,
        newBalance,
      },
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
