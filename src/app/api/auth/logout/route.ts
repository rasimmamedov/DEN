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

export async function POST(req: NextRequest) {
  try {
    const cookies = parseCookies(req.headers.get('cookie'));
    const token = cookies['session_token'];
    if (token) {
      await query('DELETE FROM sessions WHERE token = $1', [token]);
    }
    const response = NextResponse.json({ success: true });
    response.headers.set('Set-Cookie', 'session_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
