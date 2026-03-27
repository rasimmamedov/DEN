import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const [key, ...rest] = pair.split('=');
    cookies[key.trim()] = rest.join('=').trim();
  });
  return cookies;
}

export async function GET(req: NextRequest) {
  try {
    const cookies = parseCookies(req.headers.get('cookie'));
    const token = cookies['session_token'];
    if (!token) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.role, u.kitchen_id, u.onboarding_completed,
              u.permissions, k.name as kitchen_name
       FROM sessions s
       JOIN users u ON s.user_id = u.id
       LEFT JOIN kitchen k ON u.kitchen_id = k.id
       WHERE s.token = $1 AND s.expires_at > now()`,
      [token]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    const user = rows[0];
    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        kitchen_id: user.kitchen_id,
        kitchen_name: user.kitchen_name,
        onboarding_completed: user.onboarding_completed,
        permissions: user.permissions || {},
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
