import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne, queryRows } from '@/lib/db';

const DAY_NAMES = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const DAY_ORDER = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function getMockData() {
  return {
    weeklyForecast: [
      { day: 'Пн', expectedOrders: 3, expectedRevenue: 45000 },
      { day: 'Вт', expectedOrders: 2, expectedRevenue: 32000 },
      { day: 'Ср', expectedOrders: 4, expectedRevenue: 58000 },
      { day: 'Чт', expectedOrders: 3, expectedRevenue: 42000 },
      { day: 'Пт', expectedOrders: 5, expectedRevenue: 78000 },
      { day: 'Сб', expectedOrders: 2, expectedRevenue: 35000 },
      { day: 'Вс', expectedOrders: 1, expectedRevenue: 30000 },
    ],
    topProducts: [
      { name: 'Говядина', expectedQty: 120, unit: 'кг', trend: 'up' as const },
      { name: 'Курица', expectedQty: 80, unit: 'кг', trend: 'stable' as const },
      { name: 'Масло подсолнечное', expectedQty: 40, unit: 'л', trend: 'down' as const },
      { name: 'Мука', expectedQty: 60, unit: 'кг', trend: 'up' as const },
      { name: 'Овощи сезонные', expectedQty: 50, unit: 'кг', trend: 'stable' as const },
    ],
    summary: {
      totalExpectedOrders: 18,
      totalExpectedRevenue: 280000,
      growthPercent: 12,
    },
  };
}

/**
 * Parse items TEXT string like "Говяжий фарш 15 кг, Рибай стейк 5 кг"
 * into array of { name, qty, unit }.
 */
function parseItemsText(items: string): { name: string; qty: number; unit: string }[] {
  if (!items) return [];
  return items.split(',').map(part => {
    const trimmed = part.trim();
    // Match pattern: "Product Name QTY UNIT" e.g. "Говяжий фарш 15 кг"
    const match = trimmed.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(кг|л|шт|уп|г)$/i);
    if (match) {
      return {
        name: match[1].trim(),
        qty: parseFloat(match[2].replace(',', '.')),
        unit: match[3].toLowerCase(),
      };
    }
    // Fallback: treat the whole string as a product with qty=1
    return { name: trimmed, qty: 1, unit: 'шт' };
  });
}

// GET /api/supplier/forecasts — прогноз заказов для поставщика
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'supplier') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    // Получаем профиль поставщика
    const profile = await queryOne<any>(
      `SELECT s.name as supplier_name, sp.supplier_id
       FROM supplier_profiles sp
       JOIN suppliers s ON sp.supplier_id = s.id
       WHERE sp.user_id = $1`,
      [user.id]
    );
    if (!profile) {
      return NextResponse.json({ error: 'Профиль поставщика не найден' }, { status: 404 });
    }

    // Проверяем количество заказов за 28 дней
    const countResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '28 days'`,
      [profile.supplier_name]
    );

    const orderCount = countResult?.count ?? 0;

    // Если < 3 заказов — отдаём моковые данные
    if (orderCount < 3) {
      return NextResponse.json({ data: getMockData() });
    }

    // ─── 1. Прогноз по дням недели (последние 28 дней) ───

    const dowStats = await queryRows<{
      dow: number;
      avg_orders: number;
      avg_revenue: number;
    }>(
      `SELECT
         EXTRACT(DOW FROM created_at)::int as dow,
         ROUND(COUNT(*)::numeric / 4, 1)::float as avg_orders,
         0::float as avg_revenue
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '28 days'
       GROUP BY EXTRACT(DOW FROM created_at)
       ORDER BY dow`,
      [profile.supplier_name]
    );

    // Собираем все заказы за 28 дней для подсчёта средней выручки по дню недели
    const recentOrders = await queryRows<{
      dow: number;
      items: string;
    }>(
      `SELECT
         EXTRACT(DOW FROM created_at)::int as dow,
         items
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '28 days'`,
      [profile.supplier_name]
    );

    // Считаем суммарную стоимость товаров по дням недели
    const revenueByDow: Record<number, { total: number; weeks: Set<string> }> = {};
    for (const order of recentOrders) {
      if (!revenueByDow[order.dow]) {
        revenueByDow[order.dow] = { total: 0, weeks: new Set() };
      }
      const parsed = parseItemsText(order.items);
      // Приблизительная стоимость: qty * 1500 (средняя цена за единицу)
      const orderValue = parsed.reduce((sum, p) => sum + p.qty * 1500, 0);
      revenueByDow[order.dow].total += orderValue;
    }

    // Формируем weeklyForecast: Пн-Вс
    const dowMap: Record<number, { avgOrders: number }> = {};
    for (const row of dowStats) {
      dowMap[row.dow] = { avgOrders: row.avg_orders };
    }

    // DOW в PostgreSQL: 0=Вс, 1=Пн, 2=Вт, ..., 6=Сб
    const pgDowOrder = [1, 2, 3, 4, 5, 6, 0]; // Пн..Вс

    const weeklyForecast = pgDowOrder.map((dow, idx) => {
      const stat = dowMap[dow];
      const revData = revenueByDow[dow];
      const avgOrders = stat ? Math.round(stat.avgOrders) : 0;
      const avgRevenue = revData ? Math.round(revData.total / 4) : 0;
      return {
        day: DAY_ORDER[idx],
        expectedOrders: avgOrders,
        expectedRevenue: avgRevenue,
      };
    });

    // ─── 2. Топ продуктов с трендом ─────────────────────

    // Последние 4 недели (текущий период)
    const currentOrders = await queryRows<{ items: string }>(
      `SELECT items
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '28 days'`,
      [profile.supplier_name]
    );

    // Предыдущие 4 недели (для сравнения)
    const prevOrders = await queryRows<{ items: string }>(
      `SELECT items
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '56 days'
         AND created_at < now() - interval '28 days'`,
      [profile.supplier_name]
    );

    // Агрегация по продуктам: текущий период
    const currentProducts: Record<string, { qty: number; unit: string }> = {};
    for (const order of currentOrders) {
      for (const item of parseItemsText(order.items)) {
        if (!currentProducts[item.name]) {
          currentProducts[item.name] = { qty: 0, unit: item.unit };
        }
        currentProducts[item.name].qty += item.qty;
      }
    }

    // Агрегация по продуктам: предыдущий период
    const prevProducts: Record<string, { qty: number }> = {};
    for (const order of prevOrders) {
      for (const item of parseItemsText(order.items)) {
        if (!prevProducts[item.name]) {
          prevProducts[item.name] = { qty: 0 };
        }
        prevProducts[item.name].qty += item.qty;
      }
    }

    // Формируем топ продуктов с трендом
    const topProducts = Object.entries(currentProducts)
      .sort((a, b) => b[1].qty - a[1].qty)
      .slice(0, 10)
      .map(([name, data]) => {
        const prevQty = prevProducts[name]?.qty ?? 0;
        let trend: 'up' | 'down' | 'stable' = 'stable';
        if (prevQty > 0) {
          const change = (data.qty - prevQty) / prevQty;
          if (change > 0.1) trend = 'up';
          else if (change < -0.1) trend = 'down';
        } else if (data.qty > 0) {
          trend = 'up';
        }
        // Недельный прогноз = месячный / 4
        return {
          name,
          expectedQty: Math.round(data.qty / 4),
          unit: data.unit,
          trend,
        };
      });

    // ─── 3. Сводка ──────────────────────────────────────

    const totalExpectedOrders = weeklyForecast.reduce((s, d) => s + d.expectedOrders, 0);
    const totalExpectedRevenue = weeklyForecast.reduce((s, d) => s + d.expectedRevenue, 0);

    // Рост относительно прошлой недели
    const lastWeekResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '14 days'
         AND created_at < now() - interval '7 days'`,
      [profile.supplier_name]
    );
    const thisWeekResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*)::int as count
       FROM supplier_orders
       WHERE supplier = $1
         AND created_at >= now() - interval '7 days'`,
      [profile.supplier_name]
    );

    const lastWeekCount = lastWeekResult?.count ?? 0;
    const thisWeekCount = thisWeekResult?.count ?? 0;
    const growthPercent = lastWeekCount > 0
      ? Math.round(((thisWeekCount - lastWeekCount) / lastWeekCount) * 100)
      : 0;

    return NextResponse.json({
      data: {
        weeklyForecast,
        topProducts,
        summary: {
          totalExpectedOrders,
          totalExpectedRevenue,
          growthPercent,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
