import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne } from '@/lib/db';

// GET /api/supplier/reports — статистика и отчёты поставщика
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

    // Заказы по месяцам (за последний год)
    const ordersByMonth = await queryRows(
      `SELECT
         to_char(created_at, 'YYYY-MM') as month,
         COUNT(*)::int as orders_count,
         SUM(
           CASE WHEN delivery_status = 'Доставлен' THEN 1 ELSE 0 END
         )::int as delivered_count
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '12 months'
       GROUP BY to_char(created_at, 'YYYY-MM')
       ORDER BY month`,
      [profile.supplier_name]
    );

    // Топ товаров: парсим строку items и считаем частоту упоминаний
    // items хранится как текст вида "Товар1 10 кг, Товар2 5 кг"
    const topProducts = await queryRows(
      `SELECT
         TRIM(split_part(product, ' ', 1) || ' ' || split_part(product, ' ', 2)) as product_name,
         COUNT(*)::int as order_count
       FROM (
         SELECT TRIM(unnest(string_to_array(items, ','))) as product
         FROM supplier_orders
         WHERE supplier = $1
       ) parsed
       WHERE product IS NOT NULL AND product != ''
       GROUP BY product_name
       ORDER BY order_count DESC
       LIMIT 10`,
      [profile.supplier_name]
    );

    // Средний рейтинг по месяцам
    const ratingByMonth = await queryRows(
      `SELECT
         to_char(created_at, 'YYYY-MM') as month,
         ROUND(AVG(score), 2) as avg_rating,
         COUNT(*)::int as reviews_count
       FROM supplier_ratings
       WHERE supplier_id = $1
         AND created_at >= now() - interval '12 months'
       GROUP BY to_char(created_at, 'YYYY-MM')
       ORDER BY month`,
      [profile.supplier_id]
    );

    return NextResponse.json({
      data: {
        ordersByMonth,
        topProducts,
        ratingByMonth,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
