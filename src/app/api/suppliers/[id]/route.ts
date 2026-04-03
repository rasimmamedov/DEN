import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, queryRows } from '@/lib/db';

// GET /api/suppliers/[id] — детальная информация о поставщике
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { id } = await params;
    const supplierId = parseInt(id);
    if (isNaN(supplierId)) {
      return NextResponse.json({ error: 'Некорректный ID' }, { status: 400 });
    }

    // Основная информация о поставщике
    const supplier = await queryOne<any>(
      `SELECT
         s.id,
         s.name,
         s.city,
         s.delivery_days,
         s.categories,
         COALESCE(sp.rating, 0)::float as rating,
         COALESCE(sp.total_orders, 0)::int as total_orders,
         COALESCE(sp.total_revenue, 0)::float as total_revenue,
         sp.company_name,
         sp.user_id as profile_user_id,
         (SELECT COUNT(*)::int FROM supplier_ratings sr WHERE sr.supplier_id = s.id) as reviews_count
       FROM suppliers s
       LEFT JOIN supplier_profiles sp ON sp.supplier_id = s.id
       WHERE s.id = $1`,
      [supplierId]
    );

    if (!supplier) {
      return NextResponse.json({ error: 'Поставщик не найден' }, { status: 404 });
    }

    // Последние 10 отзывов
    const reviews = await queryRows(
      `SELECT
         sr.id,
         sr.score,
         sr.comment,
         sr.created_at,
         u.name as reviewer
       FROM supplier_ratings sr
       JOIN kitchen k ON sr.kitchen_id = k.id
       JOIN users u ON u.kitchen_id = k.id AND u.role = 'owner'
       WHERE sr.supplier_id = $1
       ORDER BY sr.created_at DESC
       LIMIT 10`,
      [supplierId]
    );

    // История заказов с этим поставщиком для текущей кухни
    const orderHistory = await queryRows(
      `SELECT *
       FROM supplier_orders
       WHERE supplier = $1
         AND kitchen_id = $2
       ORDER BY created_at DESC
       LIMIT 20`,
      [supplier.name, user.kitchen_id]
    );

    // Статистика: средний рейтинг, общее кол-во заказов, средний срок доставки
    const statsResult = await queryOne<any>(
      `SELECT
         COALESCE(AVG(sr.score), 0)::float as avg_rating,
         COUNT(DISTINCT sr.id)::int as total_reviews
       FROM supplier_ratings sr
       WHERE sr.supplier_id = $1`,
      [supplierId]
    );

    const orderStatsResult = await queryOne<any>(
      `SELECT COUNT(*)::int as total_orders
       FROM supplier_orders
       WHERE supplier = $1`,
      [supplier.name]
    );

    return NextResponse.json({
      data: {
        supplier,
        reviews,
        orderHistory,
        stats: {
          avgRating: parseFloat((statsResult?.avg_rating ?? 0).toFixed(2)),
          totalOrders: orderStatsResult?.total_orders ?? 0,
          totalReviews: statsResult?.total_reviews ?? 0,
          avgDeliveryDays: supplier.delivery_days ?? 0,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
