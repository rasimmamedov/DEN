import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import crypto from 'crypto';

// GET /api/auth/join-by-invite?token=xxx — validate invite token, return invite info
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');
    if (!token) {
      return NextResponse.json({ error: 'Токен не указан' }, { status: 400 });
    }

    const invite = await queryOne<any>(
      `SELECT i.id, i.email, i.role, i.expires_at, i.used_at,
              k.name as kitchen_name
       FROM invitations i
       JOIN kitchen k ON i.kitchen_id = k.id
       WHERE i.token = $1`,
      [token]
    );

    if (!invite) {
      return NextResponse.json({ error: 'Приглашение не найдено' }, { status: 404 });
    }
    if (invite.used_at) {
      return NextResponse.json({ error: 'Приглашение уже использовано' }, { status: 400 });
    }
    if (new Date(invite.expires_at) < new Date()) {
      return NextResponse.json({ error: 'Приглашение истекло' }, { status: 400 });
    }

    return NextResponse.json({
      email: invite.email,
      role: invite.role,
      kitchen_name: invite.kitchen_name,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/auth/join-by-invite — register using invite token
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, name, password } = body;

    if (!token || !name || !password) {
      return NextResponse.json({ error: 'Заполните все поля' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Пароль минимум 6 символов' }, { status: 400 });
    }

    const invite = await queryOne<any>(
      `SELECT i.id, i.email, i.role, i.kitchen_id, i.expires_at, i.used_at
       FROM invitations i
       WHERE i.token = $1`,
      [token]
    );

    if (!invite) {
      return NextResponse.json({ error: 'Приглашение не найдено' }, { status: 404 });
    }
    if (invite.used_at) {
      return NextResponse.json({ error: 'Приглашение уже использовано' }, { status: 400 });
    }
    if (new Date(invite.expires_at) < new Date()) {
      return NextResponse.json({ error: 'Приглашение истекло' }, { status: 400 });
    }

    // Check if email already taken
    const existingUser = await queryOne('SELECT id FROM users WHERE email = $1', [invite.email]);
    if (existingUser) {
      return NextResponse.json({ error: 'Пользователь с таким email уже зарегистрирован' }, { status: 400 });
    }

    // Hash password using pgcrypto
    const newUser = await queryOne<any>(
      `INSERT INTO users (name, email, password_hash, role, kitchen_id, onboarding_completed)
       VALUES ($1, $2, crypt($3, gen_salt('bf')), $4, $5, true)
       RETURNING id, name, email, role, kitchen_id`,
      [name, invite.email, password, invite.role, invite.kitchen_id]
    );

    // Mark invitation as used
    await query(
      'UPDATE invitations SET used_at = now(), used_by = $1 WHERE id = $2',
      [newUser.id, invite.id]
    );

    // Create session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    await query(
      'INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, $3)',
      [newUser.id, sessionToken, expiresAt]
    );

    // Get kitchen name
    const kitchen = await queryOne<any>('SELECT name FROM kitchen WHERE id = $1', [newUser.kitchen_id]);

    const response = NextResponse.json({
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        kitchen_id: newUser.kitchen_id,
        kitchen_name: kitchen?.name || null,
        onboarding_completed: true,
        permissions: {},
      },
    });

    response.cookies.set('session_token', sessionToken, {
      httpOnly: true,
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
      sameSite: 'lax',
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
