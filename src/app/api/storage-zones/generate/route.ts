import { NextRequest, NextResponse } from 'next/server';
import { query, queryRows } from '@/lib/db';
import { getAuthUser } from '@/lib/server-auth';

const DEFAULT_ZONES = [
  { name: 'Зона приёмки', color: '#FEE2E2', border_color: '#EF4444', sort_order: 0 },
  { name: 'Сухое хранение', color: '#FEF3C7', border_color: '#F59E0B', sort_order: 1 },
  { name: 'Холодильник', color: '#DBEAFE', border_color: '#3B82F6', sort_order: 2 },
  { name: 'Рабочая зона', color: '#D1FAE5', border_color: '#10B981', sort_order: 3 },
  { name: 'Морозильник', color: '#EDE9FE', border_color: '#8B5CF6', sort_order: 4 },
];

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });

    const kitchenId = user.kitchen_id;
    if (!kitchenId) return NextResponse.json({ error: 'Кухня не найдена' }, { status: 400 });

    // Check if zones already exist
    const existing = await queryRows('SELECT id FROM storage_zones WHERE kitchen_id = $1', [kitchenId]);
    if (existing.length > 0) {
      const zones = await queryRows(
        'SELECT * FROM storage_zones WHERE kitchen_id = $1 ORDER BY sort_order',
        [kitchenId]
      );
      return NextResponse.json({ zones, generated: false });
    }

    // Generate default zones
    for (const zone of DEFAULT_ZONES) {
      await query(
        'INSERT INTO storage_zones (kitchen_id, name, color, border_color, sort_order) VALUES ($1, $2, $3, $4, $5)',
        [kitchenId, zone.name, zone.color, zone.border_color, zone.sort_order]
      );
    }

    await query('UPDATE kitchen SET planogram_loaded = true WHERE id = $1', [kitchenId]);

    const zones = await queryRows(
      'SELECT * FROM storage_zones WHERE kitchen_id = $1 ORDER BY sort_order',
      [kitchenId]
    );
    return NextResponse.json({ zones, generated: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
