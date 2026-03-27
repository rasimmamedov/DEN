import { NextRequest } from 'next/server';
import { query } from '@/lib/db';

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const [key, ...rest] = pair.split('=');
    cookies[key.trim()] = rest.join('=').trim();
  });
  return cookies;
}

export async function getAuthUser(req: NextRequest) {
  const cookies = parseCookies(req.headers.get('cookie'));
  const token = cookies['session_token'];
  if (!token) return null;
  const { rows } = await query(
    `SELECT u.id, u.name, u.email, u.role, u.kitchen_id, u.onboarding_completed,
            u.permissions, k.name as kitchen_name
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     LEFT JOIN kitchen k ON u.kitchen_id = k.id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token]
  );
  return rows[0] || null;
}
