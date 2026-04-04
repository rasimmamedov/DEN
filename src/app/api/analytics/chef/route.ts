import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne } from '@/lib/db';

// GET /api/analytics/chef — аналитика блюд для шеф-повара
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    // Топ блюд по продажам из JSONB items в orders
    const topDishesRaw = await queryRows(
      `SELECT
         item->>'name' as name,
         COUNT(*)::int as orders_count,
         SUM((item->>'price')::int * COALESCE((item->>'quantity')::int, 1))::int as revenue
       FROM orders o,
         jsonb_array_elements(o.items) as item
       WHERE o.kitchen_id = $1
       GROUP BY item->>'name'
       ORDER BY orders_count DESC
       LIMIT 10`,
      [user.kitchen_id]
    );

    // Калькуляция себестоимости рецептов
    const recipesRaw = await queryRows(
      `SELECT
         r.id,
         r.name,
         r.cost,
         r.price,
         r.margin,
         (
           SELECT COALESCE(SUM(ri.cost * ri.amount), 0)
           FROM recipe_ingredients ri
           WHERE ri.recipe_id = r.id
         )::int as ingredient_cost
       FROM recipes r
       WHERE r.kitchen_id = $1
       ORDER BY r.name`,
      [user.kitchen_id]
    );

    // Средняя маржа по всем рецептам
    const marginResult = await queryOne<any>(
      `SELECT COALESCE(AVG(margin), 0) as avg_margin
       FROM recipes
       WHERE kitchen_id = $1
         AND margin IS NOT NULL`,
      [user.kitchen_id]
    );

    // Маппинг маржи рецептов по имени для top_dishes
    const recipeMarginMap: Record<string, number> = {};
    for (const r of recipesRaw) {
      recipeMarginMap[r.name] = parseFloat(r.margin ?? '0');
    }

    // top_dishes: формат фронтенда { name, orders, revenue, margin }
    const top_dishes = topDishesRaw.map(d => ({
      name: d.name,
      orders: d.orders_count,
      revenue: d.revenue,
      margin: recipeMarginMap[d.name] ?? 0,
    }));

    // cost_dishes: формат фронтенда { name, cost, price, margin_pct }
    const cost_dishes = recipesRaw.map(r => ({
      name: r.name,
      cost: r.ingredient_cost || r.cost || 0,
      price: r.price || 0,
      margin_pct: parseFloat(parseFloat(r.margin ?? '0').toFixed(1)),
    }));

    // margin_distribution: прибыль на единицу по каждому рецепту
    const margin_distribution = recipesRaw
      .filter(r => r.price && r.margin)
      .map(r => ({
        name: r.name,
        value: Math.round((parseFloat(r.margin ?? '0') * (r.price || 0)) / 100),
      }));

    const average_margin = parseFloat(parseFloat(marginResult?.avg_margin ?? '0').toFixed(1));

    // --- Новые поля аналитики ---

    // 1) waste_stats — статистика инцидентов типа "waste" (списания/потери)
    // incidents не имеет поля amount, адаптируем: считаем кол-во инцидентов по title
    const waste_stats = await queryRows(
      `SELECT
         title as name,
         COUNT(*)::int as total_wasted,
         severity
       FROM incidents
       WHERE kitchen_id = $1
         AND type = 'waste'
       GROUP BY title, severity
       ORDER BY total_wasted DESC
       LIMIT 10`,
      [user.kitchen_id]
    );

    // 2) inventory_alerts — продукты с низким остатком (amount <= min_stock)
    const inventory_alerts = await queryRows(
      `SELECT
         name,
         amount,
         unit,
         min_stock
       FROM inventory
       WHERE kitchen_id = $1
         AND min_stock > 0
         AND amount <= min_stock
       ORDER BY (amount / NULLIF(min_stock, 0)) ASC
       LIMIT 10`,
      [user.kitchen_id]
    );

    // 3) recipe_suggestions — рецепты с маржой < 20% (можно улучшить)
    const recipe_suggestions = await queryRows(
      `SELECT
         name,
         cost,
         price,
         margin
       FROM recipes
       WHERE kitchen_id = $1
         AND margin IS NOT NULL
         AND margin < 20
       ORDER BY margin ASC`,
      [user.kitchen_id]
    );

    // 4) daily_orders_trend — заказы по дням за последние 14 дней
    const daily_orders_trend = await queryRows(
      `SELECT
         DATE(created_at) as date,
         COUNT(*)::int as orders,
         COALESCE(SUM(total), 0)::int as revenue
       FROM orders
       WHERE kitchen_id = $1
         AND created_at >= NOW() - INTERVAL '14 days'
       GROUP BY DATE(created_at)
       ORDER BY date`,
      [user.kitchen_id]
    );

    // 5) category_breakdown — выручка по категориям блюд
    const category_breakdown = await queryRows(
      `SELECT
         COALESCE(r.category, 'Без категории') as category,
         COUNT(*)::int as count,
         SUM(
           (item->>'price')::int * COALESCE((item->>'quantity')::int, 1)
         )::int as revenue
       FROM orders o
       CROSS JOIN LATERAL jsonb_array_elements(o.items) as item
       LEFT JOIN recipes r
         ON r.name = item->>'name'
         AND r.kitchen_id = o.kitchen_id
       WHERE o.kitchen_id = $1
       GROUP BY r.category
       ORDER BY revenue DESC`,
      [user.kitchen_id]
    );

    return NextResponse.json({
      average_margin,
      top_dishes,
      cost_dishes,
      margin_distribution,
      waste_stats,
      inventory_alerts,
      recipe_suggestions,
      daily_orders_trend,
      category_breakdown,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
