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
    const token = cookies['sa_token'];
    if (token) {
      await query('DELETE FROM super_admin_sessions WHERE token = $1', [token]);
    }
    const response = NextResponse.json({ success: true });
    response.cookies.set('sa_token', '', { httpOnly: true, path: '/', maxAge: 0 });
    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
