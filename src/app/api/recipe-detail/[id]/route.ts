import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne, query } from '@/lib/db';

const KITCHEN_ROLES = ['owner', 'chef', 'cook'];
const EDIT_ROLES = ['owner', 'chef'];

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!KITCHEN_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { id } = await params;

    const recipe = await queryOne<any>(
      'SELECT * FROM recipes WHERE id = $1 AND kitchen_id = $2',
      [id, user.kitchen_id]
    );
    if (!recipe) {
      return NextResponse.json({ error: 'Рецепт не найден' }, { status: 404 });
    }

    const ingredients = await queryRows(
      'SELECT * FROM recipe_ingredients WHERE recipe_id = $1 ORDER BY id',
      [id]
    );
    return NextResponse.json({ ...recipe, ingredients });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!EDIT_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { price, cost } = body;

    if (price !== undefined) {
      const recipe = await queryOne<any>(
        'SELECT cost FROM recipes WHERE id = $1 AND kitchen_id = $2',
        [id, user.kitchen_id]
      );
      if (!recipe) {
        return NextResponse.json({ error: 'Не найдено' }, { status: 404 });
      }
      const newMargin = recipe.cost ? (((price - recipe.cost) / price) * 100).toFixed(1) : 0;
      await query(
        'UPDATE recipes SET price = $1, margin = $2 WHERE id = $3 AND kitchen_id = $4',
        [price, newMargin, id, user.kitchen_id]
      );
    }

    if (cost !== undefined) {
      const recipe = await queryOne<any>(
        'SELECT price FROM recipes WHERE id = $1 AND kitchen_id = $2',
        [id, user.kitchen_id]
      );
      if (!recipe) {
        return NextResponse.json({ error: 'Не найдено' }, { status: 404 });
      }
      const newMargin = recipe.price ? (((recipe.price - cost) / recipe.price) * 100).toFixed(1) : 0;
      await query(
        'UPDATE recipes SET cost = $1, margin = $2 WHERE id = $3 AND kitchen_id = $4',
        [cost, newMargin, id, user.kitchen_id]
      );
    }

    const updated = await queryOne<any>(
      'SELECT * FROM recipes WHERE id = $1 AND kitchen_id = $2',
      [id, user.kitchen_id]
    );
    if (!updated) {
      return NextResponse.json({ error: 'Не найдено' }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
