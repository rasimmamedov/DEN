import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// GET /api/suppliers — каталог поставщиков с фильтрами
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const search = req.nextUrl.searchParams.get('search');
    const city = req.nextUrl.searchParams.get('city');
    const category = req.nextUrl.searchParams.get('category');
    const ratingMin = req.nextUrl.searchParams.get('rating_min');
    const sort = req.nextUrl.searchParams.get('sort') || 'rating';

    // Динамический SQL с фильтрами
    const conditions: string[] = [];
    const params: any[] = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`s.name ILIKE $${params.length}`);
    }
    if (city) {
      params.push(city);
      conditions.push(`s.city = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`s.categories @> to_jsonb($${params.length}::text)`);
    }
    if (ratingMin) {
      params.push(parseFloat(ratingMin));
      conditions.push(`COALESCE(sp.rating, 0) >= $${params.length}`);
    }

    const whereClause = conditions.length > 0
      ? 'WHERE ' + conditions.join(' AND ')
      : '';

    // Сортировка
    const sortMap: Record<string, string> = {
      rating: 'COALESCE(sp.rating, 0) DESC',
      orders: 'COALESCE(sp.total_orders, 0) DESC',
      name: 's.name ASC',
    };
    const orderBy = sortMap[sort] || sortMap.rating;

    const suppliers = await queryRows(
      `SELECT
         s.id,
         s.name,
         s.city,
         s.delivery_days,
         s.categories,
         COALESCE(sp.rating, 0)::float as rating,
         COALESCE(sp.total_orders, 0)::int as total_orders,
         COALESCE(sp.total_revenue, 0)::float as total_revenue,
         sp.user_id as profile_user_id,
         (SELECT COUNT(*)::int FROM supplier_ratings sr WHERE sr.supplier_id = s.id) as reviews_count
       FROM suppliers s
       LEFT JOIN supplier_profiles sp ON sp.supplier_id = s.id
       ${whereClause}
       ORDER BY ${orderBy}`,
      params
    );

    // Уникальные города и категории для фильтров на фронте
    const citiesRaw = await queryRows(
      `SELECT DISTINCT city FROM suppliers WHERE city IS NOT NULL AND city != '' ORDER BY city`
    );
    const categoriesRaw = await queryRows(
      `SELECT DISTINCT jsonb_array_elements_text(categories) as cat
       FROM suppliers
       WHERE categories IS NOT NULL AND categories != '[]'::jsonb
       ORDER BY cat`
    );

    return NextResponse.json({
      data: suppliers,
      filters: {
        cities: citiesRaw.map((r: any) => r.city),
        categories: categoriesRaw.map((r: any) => r.cat),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
