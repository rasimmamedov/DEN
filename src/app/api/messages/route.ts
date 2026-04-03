import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne, query } from '@/lib/db';

// GET /api/messages — история сообщений с конкретным собеседником
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    const partnerId = req.nextUrl.searchParams.get('partner_id');
    if (!partnerId) {
      return NextResponse.json({ error: 'Параметр partner_id обязателен' }, { status: 400 });
    }

    // Загружаем сообщения между текущим пользователем и собеседником
    const messages = await queryRows(
      `SELECT *
       FROM messages
       WHERE (sender_id = $1 AND receiver_id = $2)
          OR (sender_id = $2 AND receiver_id = $1)
       ORDER BY created_at ASC
       LIMIT 100`,
      [user.id, partnerId]
    );

    // Помечаем входящие как прочитанные
    await query(
      `UPDATE messages
       SET read = true
       WHERE sender_id = $1
         AND receiver_id = $2
         AND read = false`,
      [partnerId, user.id]
    );

    return NextResponse.json({ data: messages });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST /api/messages — отправить сообщение
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    const body = await req.json();
    const { receiverId, text } = body;

    if (!receiverId || !text || !text.trim()) {
      return NextResponse.json(
        { error: 'Поля receiverId и text обязательны' },
        { status: 400 }
      );
    }

    // Проверяем что получатель существует
    const receiver = await queryOne<any>(
      'SELECT id, role, kitchen_id FROM users WHERE id = $1',
      [receiverId]
    );
    if (!receiver) {
      return NextResponse.json({ error: 'Получатель не найден' }, { status: 404 });
    }

    // Определяем контекст чата (kitchen_id и supplier_id)
    let kitchenId: number | null = null;
    let supplierId: number | null = null;

    if (user.role === 'supplier') {
      // Поставщик пишет кухне
      const profile = await queryOne<any>(
        'SELECT supplier_id FROM supplier_profiles WHERE user_id = $1',
        [user.id]
      );
      supplierId = profile?.supplier_id || null;
      kitchenId = receiver.kitchen_id;
    } else if (receiver.role === 'supplier') {
      // Кухня пишет поставщику
      const profile = await queryOne<any>(
        'SELECT supplier_id FROM supplier_profiles WHERE user_id = $1',
        [receiverId]
      );
      supplierId = profile?.supplier_id || null;
      kitchenId = user.kitchen_id;
    } else {
      kitchenId = user.kitchen_id;
    }

    const newMessage = await queryOne<any>(
      `INSERT INTO messages (sender_id, receiver_id, kitchen_id, supplier_id, text, read)
       VALUES ($1, $2, $3, $4, $5, false)
       RETURNING *`,
      [user.id, receiverId, kitchenId, supplierId, text.trim()]
    );

    return NextResponse.json({ data: newMessage }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
