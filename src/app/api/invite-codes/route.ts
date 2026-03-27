import { NextRequest, NextResponse } from 'next/server';
import { query, queryRows } from '@/lib/db';
import { getAuthUser } from '@/lib/server-auth';
import { randomBytes } from 'crypto';

function generateInviteCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    if (user.role !== 'owner') return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });

    const rows = await queryRows(
      `SELECT ic.*, u_created.name as created_by_name, u_used.name as used_by_name
       FROM invite_codes ic
       LEFT JOIN users u_created ON ic.created_by = u_created.id
       LEFT JOIN users u_used ON ic.used_by = u_used.id
       WHERE ic.kitchen_id = $1
       ORDER BY ic.created_at DESC`,
      [user.kitchen_id]
    );
    return NextResponse.json(rows);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    if (user.role !== 'owner') return NextResponse.json({ error: 'Только владелец может создавать инвайт-коды' }, { status: 403 });
    if (!user.kitchen_id) return NextResponse.json({ error: 'Нет привязанной кухни' }, { status: 400 });

    const { role, expires_hours } = await req.json();
    const validRole = ['cook', 'chef'].includes(role) ? role : 'cook';
    const hours = Math.max(1, Math.min(720, expires_hours || 24));

    const code = generateInviteCode();
    const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);

    const { rows } = await query(
      'INSERT INTO invite_codes (code, kitchen_id, role, created_by, expires_at) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [code, user.kitchen_id, validRole, user.id, expiresAt]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
