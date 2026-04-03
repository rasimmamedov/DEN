import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne } from '@/lib/db';

// GET /api/messages/contacts — список контактов для чата
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    let contacts: any[] = [];

    if (user.role === 'supplier') {
      // Поставщик видит кухни, с которыми есть заказы
      const profile = await queryOne<any>(
        `SELECT s.name as supplier_name
         FROM supplier_profiles sp
         JOIN suppliers s ON sp.supplier_id = s.id
         WHERE sp.user_id = $1`,
        [user.id]
      );

      if (!profile) {
        return NextResponse.json({ data: [] });
      }

      // Кухни с заказами у этого поставщика + владельцы кухонь как контакты
      contacts = await queryRows(
        `SELECT DISTINCT
           u.id,
           u.name,
           u.role,
           (
             SELECT text FROM messages
             WHERE (sender_id = u.id AND receiver_id = $1)
                OR (sender_id = $1 AND receiver_id = u.id)
             ORDER BY created_at DESC LIMIT 1
           ) as last_message,
           (
             SELECT COUNT(*)::int FROM messages
             WHERE sender_id = u.id
               AND receiver_id = $1
               AND read = false
           ) as unread_count
         FROM supplier_orders so
         JOIN kitchen k ON k.id = so.kitchen_id
         JOIN users u ON u.kitchen_id = k.id AND u.role = 'owner'
         WHERE so.supplier = $2
         ORDER BY unread_count DESC, u.name`,
        [user.id, profile.supplier_name]
      );

    } else if (user.role === 'owner' || user.role === 'chef') {
      // Владелец/шеф видит поставщиков, у которых заказывали
      contacts = await queryRows(
        `SELECT DISTINCT
           u.id,
           u.name,
           u.role,
           sp.company_name,
           (
             SELECT text FROM messages
             WHERE (sender_id = u.id AND receiver_id = $1)
                OR (sender_id = $1 AND receiver_id = u.id)
             ORDER BY created_at DESC LIMIT 1
           ) as last_message,
           (
             SELECT COUNT(*)::int FROM messages
             WHERE sender_id = u.id
               AND receiver_id = $1
               AND read = false
           ) as unread_count
         FROM supplier_orders so
         JOIN suppliers s ON s.name = so.supplier
         JOIN supplier_profiles sp ON sp.supplier_id = s.id
         JOIN users u ON u.id = sp.user_id
         WHERE so.kitchen_id = $2
         ORDER BY unread_count DESC, u.name`,
        [user.id, user.kitchen_id]
      );

    } else {
      // Курьеры и повара: контакты из существующих переписок
      contacts = await queryRows(
        `SELECT
           u.id,
           u.name,
           u.role,
           (
             SELECT text FROM messages
             WHERE (sender_id = u.id AND receiver_id = $1)
                OR (sender_id = $1 AND receiver_id = u.id)
             ORDER BY created_at DESC LIMIT 1
           ) as last_message,
           (
             SELECT COUNT(*)::int FROM messages
             WHERE sender_id = u.id
               AND receiver_id = $1
               AND read = false
           ) as unread_count
         FROM users u
         WHERE u.id IN (
           SELECT DISTINCT sender_id FROM messages WHERE receiver_id = $1
           UNION
           SELECT DISTINCT receiver_id FROM messages WHERE sender_id = $1
         )
         ORDER BY unread_count DESC, u.name`,
        [user.id]
      );
    }

    return NextResponse.json({ data: contacts });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
