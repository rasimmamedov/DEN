import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import crypto from 'crypto';

async function ensureSuperAdminTable() {
  await query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
  await query(`
    CREATE TABLE IF NOT EXISTS super_admins (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name VARCHAR(255) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS super_admin_sessions (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER NOT NULL REFERENCES super_admins(id),
      token VARCHAR(255) UNIQUE NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `);
  const existing = await queryOne('SELECT id FROM super_admins LIMIT 1');
  if (!existing) {
    await query(
      `INSERT INTO super_admins (email, password_hash, name)
       VALUES ('admin@digitaleating.com', crypt('admin123', gen_salt('bf')), 'Super Admin')
       ON CONFLICT (email) DO NOTHING`
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSuperAdminTable();
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Введите email и пароль' }, { status: 400 });
    }

    const admin = await queryOne<any>(
      `SELECT id, name, email FROM super_admins
       WHERE email = $1 AND password_hash = crypt($2, password_hash)`,
      [email, password]
    );

    if (!admin) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await query(
      'INSERT INTO super_admin_sessions (admin_id, token, expires_at) VALUES ($1, $2, $3)',
      [admin.id, token, expiresAt]
    );

    const response = NextResponse.json({
      admin: { name: admin.name, email: admin.email },
    });

    response.cookies.set('sa_token', token, {
      httpOnly: true,
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
      sameSite: 'lax',
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
