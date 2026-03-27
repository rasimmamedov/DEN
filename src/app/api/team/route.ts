import { NextRequest, NextResponse } from 'next/server';
import { query, queryRows, queryOne } from '@/lib/db';

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach(pair => {
    const [key, ...rest] = pair.split('=');
    cookies[key.trim()] = rest.join('=').trim();
  });
  return cookies;
}

async function getAuthUser(req: NextRequest) {
  const cookies = parseCookies(req.headers.get('cookie'));
  const token = cookies['session_token'];
  if (!token) return null;
  return queryOne<any>(
    `SELECT u.id, u.name, u.email, u.role, u.kitchen_id, u.permissions,
            k.name as kitchen_name
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     LEFT JOIN kitchen k ON u.kitchen_id = k.id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token]
  );
}

// GET /api/team — list team members
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user || !user.kitchen_id) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (user.role !== 'owner' && user.role !== 'chef') {
      return NextResponse.json({ error: 'Нет доступа' }, { status: 403 });
    }
    const rows = await queryRows(
      'SELECT id, name, email, role, permissions, created_at FROM users WHERE kitchen_id = $1 ORDER BY created_at',
      [user.kitchen_id]
    );
    return NextResponse.json(rows);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// PATCH /api/team — update user permissions or role
export async function PATCH(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user || user.role !== 'owner') {
      return NextResponse.json({ error: 'Только владелец может менять права' }, { status: 403 });
    }
    const body = await req.json();
    const { targetId, permissions, role } = body;

    if (!targetId) {
      return NextResponse.json({ error: 'targetId required' }, { status: 400 });
    }

    // Verify target is in same kitchen and not owner
    const target = await queryOne<any>(
      'SELECT id, role FROM users WHERE id = $1 AND kitchen_id = $2',
      [targetId, user.kitchen_id]
    );
    if (!target) {
      return NextResponse.json({ error: 'Пользователь не найден' }, { status: 404 });
    }

    // Update permissions
    if (permissions !== undefined) {
      await query('UPDATE users SET permissions = $1 WHERE id = $2', [JSON.stringify(permissions), targetId]);
    }

    // Update role
    if (role !== undefined) {
      if (target.id === user.id) {
        return NextResponse.json({ error: 'Нельзя изменить свою роль' }, { status: 400 });
      }
      if (!['cook', 'chef'].includes(role)) {
        return NextResponse.json({ error: 'Недопустимая роль' }, { status: 400 });
      }
      await query('UPDATE users SET role = $1 WHERE id = $2', [role, targetId]);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE /api/team — remove member
export async function DELETE(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user || user.role !== 'owner') {
      return NextResponse.json({ error: 'Только владелец может удалять сотрудников' }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const targetId = searchParams.get('id');
    if (!targetId) {
      return NextResponse.json({ error: 'id required' }, { status: 400 });
    }
    if (parseInt(targetId) === user.id) {
      return NextResponse.json({ error: 'Нельзя удалить себя' }, { status: 400 });
    }
    await query('DELETE FROM users WHERE id = $1 AND kitchen_id = $2 AND role != $3', [targetId, user.kitchen_id, 'owner']);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
