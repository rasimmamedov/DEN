import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { randomBytes, scryptSync } from 'crypto';

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function generateToken(): string {
  return randomBytes(32).toString('hex');
}

// POST /api/courier/register — публичная регистрация курьера
export async function POST(req: NextRequest) {
  try {
    const { name, email, password, phone } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Поля name, email и password обязательны' },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Пароль должен быть не менее 6 символов' },
        { status: 400 }
      );
    }

    // Проверяем уникальность email
    const existing = await queryOne<any>(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    if (existing) {
      return NextResponse.json(
        { error: 'Пользователь с таким email уже существует' },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);

    // Создаём пользователя с ролью courier
    // phone сохраняем в permissions как JSON (расширяемо)
    const userRow = await queryOne<any>(
      `INSERT INTO users (name, email, password_hash, role, permissions)
       VALUES ($1, $2, $3, 'courier', $4)
       RETURNING id, name, email, role`,
      [name, email.toLowerCase(), passwordHash, JSON.stringify({ phone: phone || '' })]
    );

    // Создаём сессию
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [userRow!.id, token, expiresAt]
    );

    const response = NextResponse.json({
      data: {
        user: userRow,
        session_token: token,
      },
    }, { status: 201 });

    response.headers.set(
      'Set-Cookie',
      `session_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 60 * 60}`
    );

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
