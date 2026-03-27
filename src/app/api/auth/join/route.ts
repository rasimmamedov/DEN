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
    const { name, email, password, invite_code } = await req.json();
    if (!name || !email || !password || !invite_code) {
      return NextResponse.json({ error: 'Все поля обязательны' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Пароль должен быть не менее 6 символов' }, { status: 400 });
    }

    const { rows: existing } = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.length > 0) {
      return NextResponse.json({ error: 'Пользователь с таким email уже существует' }, { status: 409 });
    }

    // Validate invite code
    const { rows: codeRows } = await query(
      `SELECT ic.*, k.name as kitchen_name FROM invite_codes ic
       JOIN kitchen k ON ic.kitchen_id = k.id
       WHERE ic.code = $1 AND ic.used_by IS NULL AND ic.expires_at > now()`,
      [invite_code.toUpperCase()]
    );
    if (codeRows.length === 0) {
      return NextResponse.json({ error: 'Инвайт-код недействителен или истёк' }, { status: 400 });
    }
    const invite = codeRows[0];

    const password_hash = hashPassword(password);

    const { rows } = await query(
      'INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed) VALUES ($1, $2, $3, $4, $5, true) RETURNING id, name, email, role, kitchen_id, onboarding_completed',
      [name, email.toLowerCase(), password_hash, invite.role, invite.kitchen_id]
    );
    const user = { ...rows[0], kitchen_name: invite.kitchen_name };

    // Mark invite as used
    await query(
      'UPDATE invite_codes SET used_by = $1, used_at = now() WHERE id = $2',
      [user.id, invite.id]
    );

    // Create session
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
