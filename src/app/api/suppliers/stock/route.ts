import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// GET /api/suppliers/stock — поиск поставщиков по ингредиенту
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const ingredient = req.nextUrl.searchParams.get('ingredient');
    if (!ingredient) {
      return NextResponse.json({ error: 'Параметр ingredient обязателен' }, { status: 400 });
    }

    // Ищем поставщиков двумя способами:
    // 1) Категории из suppliers.categories JSONB содержат слово из ингредиента
    // 2) В supplier_orders.items ранее фигурировал похожий товар
    const suppliers = await queryRows(
      `SELECT DISTINCT ON (s.id)
         s.id,
         s.name,
         s.city,
         s.delivery_days,
         s.categories,
         COALESCE(sp.rating, 0)::float as rating,
         CASE WHEN s.delivery_days <= 3 THEN true ELSE false END as in_stock
       FROM suppliers s
       LEFT JOIN supplier_profiles sp ON sp.supplier_id = s.id
       WHERE EXISTS (
         -- Категории поставщика пересекаются с ингредиентом
         SELECT 1 FROM jsonb_array_elements_text(s.categories) cat
         WHERE $1 ILIKE '%' || cat || '%'
            OR cat ILIKE '%' || $1 || '%'
       )
       OR EXISTS (
         -- Ранее поставлял похожий товар
         SELECT 1 FROM supplier_orders so
         WHERE so.supplier = s.name
           AND so.items ILIKE '%' || $1 || '%'
       )
       ORDER BY s.id, COALESCE(sp.rating, 0) DESC`,
      [ingredient]
    );

    // Если не нашли подходящих — вернуть всех поставщиков как fallback
    if (suppliers.length === 0) {
      const allSuppliers = await queryRows(
        `SELECT
           s.id,
           s.name,
           s.city,
           s.delivery_days,
           s.categories,
           COALESCE(sp.rating, 0)::float as rating,
           CASE WHEN s.delivery_days <= 3 THEN true ELSE false END as in_stock
         FROM suppliers s
         LEFT JOIN supplier_profiles sp ON sp.supplier_id = s.id
         ORDER BY COALESCE(sp.rating, 0) DESC`
      );
      return NextResponse.json({ data: allSuppliers });
    }

    return NextResponse.json({ data: suppliers });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
