import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getAuthUser } from '@/lib/server-auth';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });

    const { id } = await params;
    const body = await req.json();
    const { name, camera_id, camera_url, scale_id, scale_unit, is_active } = body;

    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (name !== undefined) { sets.push(`name = $${idx++}`); vals.push(name); }
    if (camera_id !== undefined) { sets.push(`camera_id = $${idx++}`); vals.push(camera_id); }
    if (camera_url !== undefined) { sets.push(`camera_url = $${idx++}`); vals.push(camera_url); }
    if (scale_id !== undefined) { sets.push(`scale_id = $${idx++}`); vals.push(scale_id); }
    if (scale_unit !== undefined) { sets.push(`scale_unit = $${idx++}`); vals.push(scale_unit); }
    if (is_active !== undefined) { sets.push(`is_active = $${idx++}`); vals.push(is_active); }

    if (sets.length === 0) return NextResponse.json({ error: 'Нет данных для обновления' }, { status: 400 });

    vals.push(id);
    vals.push(user.kitchen_id);
    await query(
      `UPDATE storage_zones SET ${sets.join(', ')} WHERE id = $${idx++} AND kitchen_id = $${idx}`,
      vals
    );
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
