import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const { rows } = await query(
      `SELECT ic.role, ic.expires_at, k.name as kitchen_name
       FROM invite_codes ic
       JOIN kitchen k ON ic.kitchen_id = k.id
       WHERE ic.code = $1 AND ic.used_by IS NULL AND ic.expires_at > now()`,
      [code.toUpperCase()]
    );
    if (rows.length === 0) {
      return NextResponse.json({ valid: false, error: 'Код недействителен или истёк' }, { status: 404 });
    }
    return NextResponse.json({
      valid: true,
      role: rows[0].role,
      kitchen_name: rows[0].kitchen_name,
      expires_at: rows[0].expires_at,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
