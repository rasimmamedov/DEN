import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryOne } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    const result = await queryOne<{ max_num: string }>(
      'SELECT order_number as max_num FROM orders WHERE kitchen_id = $1 ORDER BY id DESC LIMIT 1',
      [user.kitchen_id]
    );

    if (result?.max_num) {
      const match = result.max_num.match(/\d+/);
      const num = match ? parseInt(match[0]) + 1 : 1;
      return NextResponse.json({ next: `D-${String(num).padStart(3, '0')}` });
    }

    return NextResponse.json({ next: 'D-001' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
