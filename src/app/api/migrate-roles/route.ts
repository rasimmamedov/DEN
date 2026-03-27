import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function POST() {
  try {
    // Add permissions column
    await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}'`);
    // Migrate admin → chef
    const { rowCount } = await query(`UPDATE users SET role = 'chef' WHERE role = 'admin'`);
    await query(`UPDATE invite_codes SET role = 'chef' WHERE role = 'admin'`);
    return NextResponse.json({ success: true, migrated: rowCount });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
