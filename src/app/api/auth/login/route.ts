import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const hashBuffer = Buffer.from(hash, 'hex');
  const derivedKey = scryptSync(password, salt, 64);
  return timingSafeEqual(hashBuffer, derivedKey);
}

function generateToken(): string {
  return randomBytes(32).toString('hex');
}

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email и пароль обязательны' }, { status: 400 });
    }

    const { rows } = await query(
      `SELECT u.*, k.name as kitchen_name FROM users u
       LEFT JOIN kitchen k ON u.kitchen_id = k.id
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    const user = rows[0];
    if (!verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    const response = NextResponse.json({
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
    response.headers.set('Set-Cookie', `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`);
    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
