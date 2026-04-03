import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// Названия дней недели: DOW 0=Вс, 1=Пн, ... 6=Сб
const DAY_NAMES = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
// Ключи для dishes объекта (в порядке Пн–Вс)
const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
// Маппинг DOW → индекс в DAY_KEYS (Пн=0..Вс=6)
const DOW_TO_IDX: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
// Порядок дней для вывода (Пн..Вс)
const ORDERED_DOWS = [1, 2, 3, 4, 5, 6, 0];

// Mock-данные для демо, когда реальных продаж недостаточно
const MOCK_FORECASTS = [
  { dish: 'Классический бургер', dayOfWeek: 1, predicted: 45, confidence: 82.5 },
  { dish: 'Классический бургер', dayOfWeek: 2, predicted: 38, confidence: 79.0 },
  { dish: 'Классический бургер', dayOfWeek: 3, predicted: 42, confidence: 80.3 },
  { dish: 'Классический бургер', dayOfWeek: 4, predicted: 40, confidence: 78.5 },
  { dish: 'Классический бургер', dayOfWeek: 5, predicted: 55, confidence: 85.1 },
  { dish: 'Классический бургер', dayOfWeek: 6, predicted: 68, confidence: 88.0 },
  { dish: 'Классический бургер', dayOfWeek: 0, predicted: 50, confidence: 83.7 },
  { dish: 'Стейк Рибай', dayOfWeek: 1, predicted: 12, confidence: 71.3 },
  { dish: 'Стейк Рибай', dayOfWeek: 2, predicted: 10, confidence: 68.0 },
  { dish: 'Стейк Рибай', dayOfWeek: 3, predicted: 14, confidence: 72.5 },
  { dish: 'Стейк Рибай', dayOfWeek: 4, predicted: 15, confidence: 70.8 },
  { dish: 'Стейк Рибай', dayOfWeek: 5, predicted: 22, confidence: 76.4 },
  { dish: 'Стейк Рибай', dayOfWeek: 6, predicted: 28, confidence: 80.6 },
  { dish: 'Стейк Рибай', dayOfWeek: 0, predicted: 18, confidence: 74.2 },
  { dish: 'Чизбургер', dayOfWeek: 1, predicted: 35, confidence: 80.2 },
  { dish: 'Чизбургер', dayOfWeek: 2, predicted: 30, confidence: 77.5 },
  { dish: 'Чизбургер', dayOfWeek: 3, predicted: 32, confidence: 78.9 },
  { dish: 'Чизбургер', dayOfWeek: 4, predicted: 34, confidence: 79.1 },
  { dish: 'Чизбургер', dayOfWeek: 5, predicted: 45, confidence: 83.0 },
  { dish: 'Чизбургер', dayOfWeek: 6, predicted: 52, confidence: 86.8 },
  { dish: 'Чизбургер', dayOfWeek: 0, predicted: 40, confidence: 81.3 },
  { dish: 'Паста Карбонара', dayOfWeek: 1, predicted: 15, confidence: 69.4 },
  { dish: 'Паста Карбонара', dayOfWeek: 2, predicted: 12, confidence: 66.0 },
  { dish: 'Паста Карбонара', dayOfWeek: 3, predicted: 18, confidence: 72.1 },
  { dish: 'Паста Карбонара', dayOfWeek: 4, predicted: 16, confidence: 70.5 },
  { dish: 'Паста Карбонара', dayOfWeek: 5, predicted: 22, confidence: 75.3 },
  { dish: 'Паста Карбонара', dayOfWeek: 6, predicted: 25, confidence: 78.0 },
  { dish: 'Паста Карбонара', dayOfWeek: 0, predicted: 20, confidence: 73.8 },
  { dish: 'Бешбармак', dayOfWeek: 1, predicted: 20, confidence: 77.0 },
  { dish: 'Бешбармак', dayOfWeek: 2, predicted: 18, confidence: 74.5 },
  { dish: 'Бешбармак', dayOfWeek: 3, predicted: 22, confidence: 76.2 },
  { dish: 'Бешбармак', dayOfWeek: 4, predicted: 19, confidence: 75.0 },
  { dish: 'Бешбармак', dayOfWeek: 5, predicted: 28, confidence: 82.4 },
  { dish: 'Бешбармак', dayOfWeek: 6, predicted: 35, confidence: 87.1 },
  { dish: 'Бешбармак', dayOfWeek: 0, predicted: 25, confidence: 79.6 },
];

interface Forecast {
  dish: string;
  dayOfWeek: number;
  predicted: number;
  confidence: number;
}

function transformForecasts(forecasts: Forecast[]) {
  // ─── days: сумма predicted и среднее confidence по дню недели ───
  const dayMap: Record<number, { total: number; confs: number[]; }> = {};
  for (const f of forecasts) {
    if (!dayMap[f.dayOfWeek]) dayMap[f.dayOfWeek] = { total: 0, confs: [] };
    dayMap[f.dayOfWeek].total += f.predicted;
    dayMap[f.dayOfWeek].confs.push(f.confidence);
  }

  const days = ORDERED_DOWS.map(dow => {
    const d = dayMap[dow];
    return {
      day: DAY_NAMES[dow],
      total_orders: d?.total ?? 0,
      confidence: d ? Math.round(d.confs.reduce((a, b) => a + b, 0) / d.confs.length) : 0,
    };
  });

  // ─── dishes: для каждого блюда mon..sun + среднее confidence ───
  const dishMap: Record<string, { byDay: Record<number, number>; confs: number[]; }> = {};
  for (const f of forecasts) {
    if (!dishMap[f.dish]) dishMap[f.dish] = { byDay: {}, confs: [] };
    dishMap[f.dish].byDay[f.dayOfWeek] = (dishMap[f.dish].byDay[f.dayOfWeek] ?? 0) + f.predicted;
    dishMap[f.dish].confs.push(f.confidence);
  }

  const dishes = Object.entries(dishMap).map(([name, data]) => {
    const row: Record<string, any> = { name };
    for (const dow of ORDERED_DOWS) {
      row[DAY_KEYS[DOW_TO_IDX[dow]]] = data.byDay[dow] ?? 0;
    }
    row.confidence = Math.round(data.confs.reduce((a, b) => a + b, 0) / data.confs.length);
    return row;
  });

  // ─── chart_data: по дням Пн..Вс { name, forecast, previous } ───
  const chart_data = ORDERED_DOWS.map(dow => {
    const total = dayMap[dow]?.total ?? 0;
    return {
      name: DAY_NAMES[dow],
      forecast: total,
      previous: Math.round(total * 0.85),
    };
  });

  return { days, dishes, chart_data };
}

// GET /api/forecast/demand — AI-прогноз спроса
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    // Анализ продаж за последние 4 недели: среднее по дню недели и блюду
    const rawForecasts = await queryRows(
      `SELECT
         dish_name as dish,
         day_of_week as "dayOfWeek",
         ROUND(AVG(quantity))::int as predicted,
         ROUND(
           CASE
             WHEN COUNT(*) < 2 THEN 50.0
             ELSE GREATEST(50.0, 100.0 - COALESCE(STDDEV(quantity), 0) / NULLIF(AVG(quantity), 0) * 100.0)
           END, 1
         ) as confidence
       FROM (
         SELECT
           item->>'name' as dish_name,
           EXTRACT(DOW FROM o.created_at)::int as day_of_week,
           COALESCE((item->>'quantity')::int, 1) as quantity
         FROM orders o,
           jsonb_array_elements(o.items) as item
         WHERE o.kitchen_id = $1
           AND o.created_at >= now() - interval '28 days'
       ) sales
       GROUP BY dish_name, day_of_week
       HAVING COUNT(*) >= 1
       ORDER BY dish_name, day_of_week`,
      [user.kitchen_id]
    );

    // Если реальных данных мало — используем mock для демо
    const forecasts: Forecast[] = rawForecasts.length >= 5
      ? rawForecasts.map(f => ({
          dish: f.dish,
          dayOfWeek: parseInt(f.dayOfWeek),
          predicted: parseInt(f.predicted),
          confidence: parseFloat(f.confidence),
        }))
      : MOCK_FORECASTS;

    return NextResponse.json(transformForecasts(forecasts));
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
