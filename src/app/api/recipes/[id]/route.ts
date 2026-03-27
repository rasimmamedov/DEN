import { NextRequest, NextResponse } from 'next/server';
import { queryRows, queryOne, query } from '@/lib/db';
import { deleteRecipe } from '../../_store';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const recipe = await queryOne<any>('SELECT * FROM recipes WHERE id = $1', [id]);
    if (!recipe) return NextResponse.json({ error: 'Рецепт не найден' }, { status: 404 });

    const ingredients = await queryRows('SELECT * FROM recipe_ingredients WHERE recipe_id = $1 ORDER BY id', [id]);
    return NextResponse.json({ ...recipe, ingredients });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await req.json();
    const { price, cost } = body;

    if (price !== undefined) {
      const recipe = await queryOne<any>('SELECT cost FROM recipes WHERE id = $1', [id]);
      const newMargin = recipe?.cost ? (((price - recipe.cost) / price) * 100).toFixed(1) : 0;
      await query('UPDATE recipes SET price = $1, margin = $2 WHERE id = $3', [price, newMargin, id]);
    }

    if (cost !== undefined) {
      const recipe = await queryOne<any>('SELECT price FROM recipes WHERE id = $1', [id]);
      const newMargin = recipe?.price ? (((recipe.price - cost) / recipe.price) * 100).toFixed(1) : 0;
      await query('UPDATE recipes SET cost = $1, margin = $2 WHERE id = $3', [cost, newMargin, id]);
    }

    const updated = await queryOne<any>('SELECT * FROM recipes WHERE id = $1', [id]);
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await deleteRecipe(id);
  return NextResponse.json(result);
}
