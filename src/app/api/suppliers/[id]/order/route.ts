import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne } from '@/lib/db';

// POST /api/suppliers/[id]/order — создать заказ поставщику
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { id } = await params;
    const supplierId = parseInt(id);
    if (isNaN(supplierId)) {
      return NextResponse.json({ error: 'Некорректный ID поставщика' }, { status: 400 });
    }

    const body = await req.json();
    const { items, deliveryDate, comment } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Список товаров обязателен' }, { status: 400 });
    }

    // Проверяем что поставщик существует
    const supplier = await queryOne<any>(
      'SELECT id, name FROM suppliers WHERE id = $1',
      [supplierId]
    );
    if (!supplier) {
      return NextResponse.json({ error: 'Поставщик не найден' }, { status: 404 });
    }

    // Формируем строку товаров: "Говядина 10 кг, Курица 5 кг"
    const itemsText = items
      .map((i: any) => `${i.name} ${i.amount} ${i.unit}`)
      .join(', ');

    // Формируем route (для отображения на фронте)
    const route = comment ? comment : '';

    const order = await queryOne<any>(
      `INSERT INTO supplier_orders
         (supplier, items, delivery_date, delivery_status, timing_status, route, kitchen_id)
       VALUES ($1, $2, $3, 'Ожидаем подтверждения', 'ожидаем', $4, $5)
       RETURNING *`,
      [supplier.name, itemsText, deliveryDate || '', route, user.kitchen_id]
    );

    return NextResponse.json({ data: { order } }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
