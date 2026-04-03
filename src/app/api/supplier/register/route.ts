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

// POST /api/supplier/register — публичная регистрация поставщика
export async function POST(req: NextRequest) {
  try {
    const { name, email, password, companyName, city, categories } = await req.json();

    if (!name || !email || !password || !companyName) {
      return NextResponse.json(
        { error: 'Поля name, email, password и companyName обязательны' },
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

    // Создаём запись в suppliers
    const supplier = await queryOne<any>(
      `INSERT INTO suppliers (name, city, categories)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [companyName, city || '', JSON.stringify(categories || [])]
    );

    // Создаём пользователя с ролью supplier
    const userRow = await queryOne<any>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'supplier')
       RETURNING id, name, email, role`,
      [name, email.toLowerCase(), passwordHash]
    );

    // Создаём профиль поставщика
    await query(
      `INSERT INTO supplier_profiles (user_id, supplier_id, company_name)
       VALUES ($1, $2, $3)`,
      [userRow!.id, supplier!.id, companyName]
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
