import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { randomBytes, scryptSync } from 'crypto';

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function generateToken(): string {
  return randomBytes(32).toString('hex');
}

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, kitchen_name } = await req.json();
    if (!name || !email || !password || !kitchen_name) {
      return NextResponse.json({ error: 'Все поля обязательны' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Пароль должен быть не менее 6 символов' }, { status: 400 });
    }

    const { rows: existing } = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.length > 0) {
      return NextResponse.json({ error: 'Пользователь с таким email уже существует' }, { status: 409 });
    }

    const password_hash = hashPassword(password);

    const { rows: kitchenRows } = await query(
      'INSERT INTO kitchen (name) VALUES ($1) RETURNING id',
      [kitchen_name]
    );
    const kitchenId = kitchenRows[0].id;

    const { rows } = await query(
      'INSERT INTO users (name, email, password_hash, role, kitchen_id) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, kitchen_id, onboarding_completed',
      [name, email.toLowerCase(), password_hash, 'owner', kitchenId]
    );
    const user = { ...rows[0], kitchen_name };

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [user.id, token, expiresAt]
    );

    const response = NextResponse.json({ user }, { status: 201 });
    response.headers.set('Set-Cookie', `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`);
    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
