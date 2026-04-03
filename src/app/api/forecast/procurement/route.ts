import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// Mock-данные для демо, когда реальных продаж мало
const MOCK_PROCUREMENT = [
  { ingredient: 'Говяжья котлета', currentStock: 25.0, neededPerWeek: 42.0, toBuy: 17.0, unit: 'кг', supplier: 'КазМясо', estimatedCost: 25200 },
  { ingredient: 'Рибай стейк', currentStock: 5.0, neededPerWeek: 12.0, toBuy: 7.0, unit: 'кг', supplier: 'КазМясо', estimatedCost: 65100 },
  { ingredient: 'Креветки тигровые', currentStock: 3.0, neededPerWeek: 6.5, toBuy: 3.5, unit: 'кг', supplier: 'Рыба KZ', estimatedCost: 19600 },
  { ingredient: 'Моцарелла', currentStock: 2.0, neededPerWeek: 8.0, toBuy: 6.0, unit: 'кг', supplier: 'Молочный Двор', estimatedCost: 14400 },
  { ingredient: 'Булочка бриошь', currentStock: 40.0, neededPerWeek: 95.0, toBuy: 55.0, unit: 'шт', supplier: 'Хлебная Лавка', estimatedCost: 10450 },
  { ingredient: 'Рис', currentStock: 3.0, neededPerWeek: 15.0, toBuy: 12.0, unit: 'кг', supplier: 'БакалеяПлюс', estimatedCost: 4800 },
  { ingredient: 'Помидоры', currentStock: 5.0, neededPerWeek: 12.0, toBuy: 7.0, unit: 'кг', supplier: 'Фермерский Сад', estimatedCost: 4550 },
  { ingredient: 'Сыр чеддер', currentStock: 4.0, neededPerWeek: 10.0, toBuy: 6.0, unit: 'кг', supplier: 'Молочный Двор', estimatedCost: 30000 },
];

// GET /api/forecast/procurement — AI-прогноз закупок на неделю
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    // Прогноз расхода ингредиентов на неделю:
    // средние продажи за 4 недели × расход ингредиента на порцию
    // минус текущий остаток на складе
    const items = await queryRows(
      `WITH weekly_sales AS (
         -- Среднее количество продаж каждого блюда за неделю (по данным 4 недель)
         SELECT
           item->>'name' as dish_name,
           ROUND(COUNT(*)::numeric / GREATEST(
             EXTRACT(EPOCH FROM (now() - MIN(o.created_at))) / 604800, 1
           ), 1) as weekly_qty
         FROM orders o,
           jsonb_array_elements(o.items) as item
         WHERE o.kitchen_id = $1
           AND o.created_at >= now() - interval '28 days'
         GROUP BY item->>'name'
       ),
       ingredient_demand AS (
         -- Потребность в ингредиентах: продажи × расход по рецепту
         SELECT
           ri.name as ingredient,
           ri.unit,
           ROUND(SUM(ws.weekly_qty * ri.amount)::numeric, 1) as needed_per_week,
           MAX(ri.cost) as unit_cost
         FROM weekly_sales ws
         JOIN recipes r ON r.name = ws.dish_name AND r.kitchen_id = $1
         JOIN recipe_ingredients ri ON ri.recipe_id = r.id
         GROUP BY ri.name, ri.unit
       )
       SELECT
         id.ingredient,
         COALESCE(inv.amount, 0) as current_stock,
         id.needed_per_week,
         GREATEST(id.needed_per_week - COALESCE(inv.amount, 0), 0) as to_buy,
         id.unit,
         COALESCE(inv.supplier, '') as supplier,
         ROUND(GREATEST(id.needed_per_week - COALESCE(inv.amount, 0), 0) * COALESCE(id.unit_cost, 0))::int as estimated_cost
       FROM ingredient_demand id
       LEFT JOIN inventory inv ON LOWER(inv.name) = LOWER(id.ingredient)
         AND (inv.kitchen_id = $1 OR inv.kitchen_id IS NULL)
       WHERE GREATEST(id.needed_per_week - COALESCE(inv.amount, 0), 0) > 0
       ORDER BY estimated_cost DESC`,
      [user.kitchen_id]
    );

    // Если реальных данных мало — отдаём mock для демо
    const result = items.length >= 3
      ? items.map(i => ({
          ingredient: i.ingredient,
          currentStock: parseFloat(i.current_stock),
          neededPerWeek: parseFloat(i.needed_per_week),
          toBuy: parseFloat(i.to_buy),
          unit: i.unit,
          supplier: i.supplier,
          estimatedCost: i.estimated_cost,
        }))
      : MOCK_PROCUREMENT;

    return NextResponse.json({ data: { items: result } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
