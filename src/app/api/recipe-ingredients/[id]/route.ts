import { NextRequest, NextResponse } from 'next/server';
import { queryOne, queryRows, query } from '@/lib/db';

async function recalcRecipeCost(recipeId: number) {
  const ingredients = await queryRows<any>('SELECT cost FROM recipe_ingredients WHERE recipe_id = $1', [recipeId]);
  const totalCost = ingredients.reduce((sum: number, ing: any) => sum + (ing.cost || 0), 0);
  const recipe = await queryOne<any>('SELECT price FROM recipes WHERE id = $1', [recipeId]);
  const newMargin = recipe?.price && recipe.price > 0
    ? (((recipe.price - totalCost) / recipe.price) * 100).toFixed(1)
    : 0;
  await query('UPDATE recipes SET cost = $1, margin = $2 WHERE id = $3', [Math.round(totalCost), newMargin, recipeId]);
  return { cost: Math.round(totalCost), margin: Number(newMargin) };
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const body = await req.json();
    const { name, amount, unit, cost } = body;

    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;
    if (name !== undefined)   { sets.push(`name = $${idx++}`);   vals.push(name); }
    if (amount !== undefined) { sets.push(`amount = $${idx++}`); vals.push(amount); }
    if (unit !== undefined)   { sets.push(`unit = $${idx++}`);   vals.push(unit); }
    if (cost !== undefined)   { sets.push(`cost = $${idx++}`);   vals.push(cost); }

    if (sets.length === 0) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

    vals.push(id);
    await query(`UPDATE recipe_ingredients SET ${sets.join(', ')} WHERE id = $${idx}`, vals);

    const ingredient = await queryOne<any>('SELECT * FROM recipe_ingredients WHERE id = $1', [id]);
    if (!ingredient) return NextResponse.json({ error: 'Ингредиент не найден' }, { status: 404 });

    const recipeUpdate = await recalcRecipeCost(ingredient.recipe_id);
    return NextResponse.json({ ingredient, recipe: recipeUpdate });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const ingredient = await queryOne<any>('SELECT recipe_id FROM recipe_ingredients WHERE id = $1', [id]);
    if (!ingredient) return NextResponse.json({ error: 'Не найден' }, { status: 404 });

    await query('DELETE FROM recipe_ingredients WHERE id = $1', [id]);
    const recipeUpdate = await recalcRecipeCost(ingredient.recipe_id);
    return NextResponse.json({ deleted: true, recipe: recipeUpdate });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
