import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/server-auth';
import { queryRows, queryOne, query } from '@/lib/db';

const KITCHEN_ROLES = ['owner', 'chef', 'cook'];
const EDIT_ROLES = ['owner', 'chef'];

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!KITCHEN_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const detailId = searchParams.get('id');

    // If ?id=X is provided, return recipe with ingredients
    if (detailId) {
      const recipe = await queryOne<any>(
        'SELECT * FROM recipes WHERE id = $1 AND kitchen_id = $2',
        [detailId, user.kitchen_id]
      );
      if (!recipe) {
        return NextResponse.json({ error: 'Рецепт не найден' }, { status: 404 });
      }

      const ingredients = await queryRows(
        'SELECT * FROM recipe_ingredients WHERE recipe_id = $1 ORDER BY id',
        [detailId]
      );
      return NextResponse.json({ ...recipe, ingredients });
    }

    // Default: return all recipes for this kitchen
    const recipes = await queryRows(
      'SELECT * FROM recipes WHERE kitchen_id = $1 ORDER BY id DESC',
      [user.kitchen_id]
    );
    return NextResponse.json(recipes);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!EDIT_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { name, category, cuisine, cost, price, cook_time, margin, image_url, weight } = await req.json();
    const cat = category || cuisine || '';
    const m = margin || (price && cost ? (((price - cost) / price) * 100).toFixed(1) : 0);

    // Try with weight column first, fallback without it
    try {
      const result = await queryOne<{ id: number }>(
        'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url, weight, kitchen_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',
        [name, cat, cost, price, cook_time || 25, m, image_url || '', weight || '', user.kitchen_id]
      );
      return NextResponse.json({ id: result?.id }, { status: 201 });
    } catch {
      const result = await queryOne<{ id: number }>(
        'INSERT INTO recipes (name, category, cost, price, cook_time, margin, image_url, kitchen_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
        [name, cat, cost, price, cook_time || 25, m, image_url || '', user.kitchen_id]
      );
      return NextResponse.json({ id: result?.id }, { status: 201 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!EDIT_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const body = await req.json();
    const { id, name, category, price, cost, cook_time, weight, image_url } = body;
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    // Build dynamic SET clause
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (name !== undefined)      { sets.push(`name = $${idx++}`);      vals.push(name); }
    if (category !== undefined)   { sets.push(`category = $${idx++}`);  vals.push(category); }
    if (cook_time !== undefined)  { sets.push(`cook_time = $${idx++}`); vals.push(cook_time); }
    if (weight !== undefined)     { sets.push(`weight = $${idx++}`);    vals.push(weight); }
    if (image_url !== undefined)  { sets.push(`image_url = $${idx++}`); vals.push(image_url); }
    if (price !== undefined)      { sets.push(`price = $${idx++}`);     vals.push(price); }
    if (cost !== undefined)       { sets.push(`cost = $${idx++}`);      vals.push(cost); }

    if (sets.length > 0) {
      vals.push(id);
      vals.push(user.kitchen_id);
      await query(
        `UPDATE recipes SET ${sets.join(', ')} WHERE id = $${idx} AND kitchen_id = $${idx + 1}`,
        vals
      );
    }

    // Recalculate margin if price or cost changed
    if (price !== undefined || cost !== undefined) {
      const r = await queryOne<any>(
        'SELECT price, cost FROM recipes WHERE id = $1 AND kitchen_id = $2',
        [id, user.kitchen_id]
      );
      if (r && r.price > 0) {
        const newMargin = (((r.price - r.cost) / r.price) * 100).toFixed(1);
        await query(
          'UPDATE recipes SET margin = $1 WHERE id = $2 AND kitchen_id = $3',
          [newMargin, id, user.kitchen_id]
        );
      }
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

export async function DELETE(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }
    if (!EDIT_ROLES.includes(user.role)) {
      return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
    }

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }

    const result = await query(
      'DELETE FROM recipes WHERE id = $1 AND kitchen_id = $2',
      [id, user.kitchen_id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: 'Не найдено' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
