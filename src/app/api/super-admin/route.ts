import { NextRequest, NextResponse } from 'next/server';
import { query, queryRows, queryOne } from '@/lib/db';

// Ensure superadmin table and default user exist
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
  // Create default superadmin if none exist
  const existing = await queryOne('SELECT id FROM super_admins LIMIT 1');
  if (!existing) {
    await query(
      `INSERT INTO super_admins (email, password_hash, name)
       VALUES ('admin@digitaleating.com', crypt('admin123', gen_salt('bf')), 'Super Admin')
       ON CONFLICT (email) DO NOTHING`
    );
  }
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const [key, ...rest] = pair.split('=');
    cookies[key.trim()] = rest.join('=').trim();
  });
  return cookies;
}

async function getSuperAdmin(req: NextRequest) {
  const cookies = parseCookies(req.headers.get('cookie'));
  const token = cookies['sa_token'];
  if (!token) return null;
  return queryOne<any>(
    `SELECT sa.id, sa.name, sa.email
     FROM super_admin_sessions sas
     JOIN super_admins sa ON sas.admin_id = sa.id
     WHERE sas.token = $1 AND sas.expires_at > now()`,
    [token]
  );
}

// GET /api/super-admin — get dashboard data
export async function GET(req: NextRequest) {
  try {
    await ensureSuperAdminTable();
    const admin = await getSuperAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    // Get all kitchens with stats
    const kitchens = await queryRows(`
      SELECT k.id, k.name, k.created_at,
             COUNT(DISTINCT u.id) as user_count,
             (SELECT u2.name FROM users u2 WHERE u2.kitchen_id = k.id AND u2.role = 'owner' LIMIT 1) as owner_name,
             (SELECT u2.email FROM users u2 WHERE u2.kitchen_id = k.id AND u2.role = 'owner' LIMIT 1) as owner_email
      FROM kitchen k
      LEFT JOIN users u ON u.kitchen_id = k.id
      GROUP BY k.id
      ORDER BY k.created_at DESC
    `);

    const totalUsers = await queryOne<any>('SELECT COUNT(*) as count FROM users');
    const totalRecipes = await queryOne<any>('SELECT COUNT(*) as count FROM recipes');

    return NextResponse.json({
      admin: { name: admin.name, email: admin.email },
      kitchens,
      stats: {
        total_kitchens: kitchens.length,
        total_users: parseInt(totalUsers?.count || '0'),
        total_recipes: parseInt(totalRecipes?.count || '0'),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
