import { NextRequest, NextResponse } from 'next/server';
import { query, queryRows, queryOne } from '@/lib/db';
import crypto from 'crypto';

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const [key, ...rest] = pair.split('=');
    cookies[key.trim()] = rest.join('=').trim();
  });
  return cookies;
}

async function getAuthUser(req: NextRequest) {
  const cookies = parseCookies(req.headers.get('cookie'));
  const token = cookies['session_token'];
  if (!token) return null;
  return queryOne<any>(
    `SELECT u.id, u.name, u.email, u.role, u.kitchen_id, u.permissions,
            k.name as kitchen_name
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     LEFT JOIN kitchen k ON u.kitchen_id = k.id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token]
  );
}

// Ensure invitations table exists
async function ensureInvitationsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS invitations (
      id SERIAL PRIMARY KEY,
      token VARCHAR(64) UNIQUE NOT NULL,
      email VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'cook',
      kitchen_id INTEGER NOT NULL REFERENCES kitchen(id),
      created_by INTEGER NOT NULL REFERENCES users(id),
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      used_by INTEGER REFERENCES users(id),
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `);
}

// GET /api/team/invite — list invitations for this kitchen
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user || !user.kitchen_id) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });
    }
    await ensureInvitationsTable();
    const rows = await queryRows(
      `SELECT i.id, i.token, i.email, i.role, i.expires_at, i.used_at, i.used_by,
              i.created_at, u.name as created_by_name, u2.name as used_by_name
       FROM invitations i
       JOIN users u ON i.created_by = u.id
       LEFT JOIN users u2 ON i.used_by = u2.id
       WHERE i.kitchen_id = $1
       ORDER BY i.created_at DESC`,
      [user.kitchen_id]
    );
    return NextResponse.json(rows);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/team/invite — create an invitation link
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user || !user.kitchen_id) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });
    }
    await ensureInvitationsTable();

    const body = await req.json();
    const { email, role } = body;

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Укажите корректный email' }, { status: 400 });
    }
    if (!['cook', 'chef'].includes(role)) {
      return NextResponse.json({ error: 'Недопустимая роль' }, { status: 400 });
    }

    // Check if user already exists in this kitchen
    const existing = await queryOne(
      'SELECT id FROM users WHERE email = $1 AND kitchen_id = $2',
      [email.toLowerCase(), user.kitchen_id]
    );
    if (existing) {
      return NextResponse.json({ error: 'Сотрудник с таким email уже в команде' }, { status: 400 });
    }

    // Generate unique token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const result = await queryOne(
      `INSERT INTO invitations (token, email, role, kitchen_id, created_by, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, token, email, role, expires_at, created_at`,
      [token, email.toLowerCase(), role, user.kitchen_id, user.id, expiresAt]
    );

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE /api/team/invite — cancel invitation
export async function DELETE(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user || !user.kitchen_id) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const inviteId = searchParams.get('id');
    if (!inviteId) {
      return NextResponse.json({ error: 'id required' }, { status: 400 });
    }
    await query(
      'DELETE FROM invitations WHERE id = $1 AND kitchen_id = $2 AND used_at IS NULL',
      [inviteId, user.kitchen_id]
    );
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
