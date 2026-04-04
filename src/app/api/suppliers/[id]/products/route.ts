import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// GET /api/suppliers/[id]/products — каталог товаров поставщика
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

    const { searchParams } = req.nextUrl;
    const categoryFilter = searchParams.get('category');
    const searchFilter = searchParams.get('search');
    const inStockFilter = searchParams.get('in_stock');
    const sortParam = searchParams.get('sort');

    // Собираем уникальные категории (до фильтрации)
    const categoriesRows = await queryRows<{ category: string }>(
      `SELECT DISTINCT category FROM supplier_products
       WHERE supplier_id = $1 ORDER BY category`,
      [supplierId]
    );
    const categories = categoriesRows.map((r) => r.category);

    // Строим запрос с фильтрами
    const conditions: string[] = ['supplier_id = $1'];
    const values: any[] = [supplierId];
    let idx = 2;

    if (categoryFilter) {
      conditions.push(`category = $${idx++}`);
      values.push(categoryFilter);
    }

    if (searchFilter) {
      conditions.push(`name ILIKE $${idx++}`);
      values.push(`%${searchFilter}%`);
    }

    if (inStockFilter !== null) {
      conditions.push(`in_stock = $${idx++}`);
      values.push(inStockFilter === 'true');
    }

    let orderBy = 'name ASC';
    switch (sortParam) {
      case 'price_asc':
        orderBy = 'price ASC';
        break;
      case 'price_desc':
        orderBy = 'price DESC';
        break;
      case 'name':
        orderBy = 'name ASC';
        break;
    }

    const products = await queryRows<any>(
      `SELECT id, supplier_id, name, category, price::float, unit, image_url,
              in_stock, min_order::float, description, created_at
       FROM supplier_products
       WHERE ${conditions.join(' AND ')}
       ORDER BY ${orderBy}`,
      values
    );

    return NextResponse.json({ data: { products, categories } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
