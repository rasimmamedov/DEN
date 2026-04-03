import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows } from '@/lib/db';

// Экранирование значений для CSV (кавычки, запятые, переносы строк)
function escapeCsv(value: any): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: Record<string, any>[], keys: string[]): string {
  const lines: string[] = [headers.map(escapeCsv).join(',')];
  for (const row of rows) {
    lines.push(keys.map(k => escapeCsv(row[k])).join(','));
  }
  return '\ufeff' + lines.join('\r\n'); // BOM для корректного UTF-8 в Excel
}

// GET /api/reports/export — экспорт отчётов в CSV
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner') {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const type = req.nextUrl.searchParams.get('type');
    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');

    if (!type || !['revenue', 'orders', 'inventory'].includes(type)) {
      return NextResponse.json(
        { error: 'Параметр type обязателен. Допустимые: revenue, orders, inventory' },
        { status: 400 }
      );
    }

    let csv = '';
    let filename = '';

    if (type === 'revenue') {
      // Выручка: дата, номер заказа, сумма, статус
      let sql = `
        SELECT
          to_char(created_at, 'YYYY-MM-DD HH24:MI') as date,
          order_number,
          total,
          status
        FROM orders
        WHERE kitchen_id = $1`;
      const params: any[] = [user.kitchen_id];

      if (from) {
        params.push(from);
        sql += ` AND created_at >= $${params.length}::date`;
      }
      if (to) {
        params.push(to);
        sql += ` AND created_at < ($${params.length}::date + interval '1 day')`;
      }
      sql += ` ORDER BY created_at DESC`;

      const rows = await queryRows(sql, params);
      csv = toCsv(
        ['Дата', 'Номер заказа', 'Сумма', 'Статус'],
        rows,
        ['date', 'order_number', 'total', 'status']
      );
      filename = 'revenue_report.csv';

    } else if (type === 'orders') {
      // Детальный список заказов с позициями
      let sql = `
        SELECT
          to_char(o.created_at, 'YYYY-MM-DD HH24:MI') as date,
          o.order_number,
          o.table_info,
          item->>'name' as dish_name,
          COALESCE(item->>'quantity', '1') as quantity,
          COALESCE(item->>'price', '0') as price,
          o.total as order_total,
          o.status,
          COALESCE(o.delivery_address, '') as delivery_address
        FROM orders o,
          jsonb_array_elements(o.items) as item
        WHERE o.kitchen_id = $1`;
      const params: any[] = [user.kitchen_id];

      if (from) {
        params.push(from);
        sql += ` AND o.created_at >= $${params.length}::date`;
      }
      if (to) {
        params.push(to);
        sql += ` AND o.created_at < ($${params.length}::date + interval '1 day')`;
      }
      sql += ` ORDER BY o.created_at DESC`;

      const rows = await queryRows(sql, params);
      csv = toCsv(
        ['Дата', 'Номер', 'Стол/Тип', 'Блюдо', 'Кол-во', 'Цена', 'Итого заказа', 'Статус', 'Адрес доставки'],
        rows,
        ['date', 'order_number', 'table_info', 'dish_name', 'quantity', 'price', 'order_total', 'status', 'delivery_address']
      );
      filename = 'orders_report.csv';

    } else if (type === 'inventory') {
      // Текущие остатки на складе
      const rows = await queryRows(
        `SELECT
           name,
           zone,
           amount,
           unit,
           min_stock,
           days_left,
           status,
           supplier
         FROM inventory
         WHERE kitchen_id = $1 OR kitchen_id IS NULL
         ORDER BY zone, name`,
        [user.kitchen_id]
      );
      csv = toCsv(
        ['Название', 'Зона', 'Кол-во', 'Ед.', 'Мин. запас', 'Дней осталось', 'Статус', 'Поставщик'],
        rows,
        ['name', 'zone', 'amount', 'unit', 'min_stock', 'days_left', 'status', 'supplier']
      );
      filename = 'inventory_report.csv';
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
