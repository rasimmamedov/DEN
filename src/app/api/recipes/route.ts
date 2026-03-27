import { NextRequest, NextResponse } from 'next/server';
import { getRecipes, createRecipe, deleteRecipe } from '../_store';
import { queryRows, queryOne, query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const detailId = searchParams.get('id');

  // If ?id=X is provided, return recipe with ingredients
  if (detailId) {
    try {
      const recipe = await queryOne<any>('SELECT * FROM recipes WHERE id = $1', [detailId]);
      if (!recipe) return NextResponse.json({ error: 'Рецепт не найден' }, { status: 404 });

      const ingredients = await queryRows('SELECT * FROM recipe_ingredients WHERE recipe_id = $1 ORDER BY id', [detailId]);
      return NextResponse.json({ ...recipe, ingredients });
    } catch (err: any) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
  }

  // Default: return all recipes
  const recipes = await getRecipes();
  return NextResponse.json(recipes);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result = await createRecipe(body);
  return NextResponse.json(result);
}

export async function PATCH(req: NextRequest) {
  try {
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

    // Handle price/cost with margin recalc
    if (price !== undefined) { sets.push(`price = $${idx++}`); vals.push(price); }
    if (cost !== undefined)  { sets.push(`cost = $${idx++}`);  vals.push(cost); }

    if (sets.length > 0) {
      vals.push(id);
      await query(`UPDATE recipes SET ${sets.join(', ')} WHERE id = $${idx}`, vals);
    }

    // Recalculate margin if price or cost changed
    if (price !== undefined || cost !== undefined) {
      const r = await queryOne<any>('SELECT price, cost FROM recipes WHERE id = $1', [id]);
      if (r && r.price > 0) {
        const newMargin = (((r.price - r.cost) / r.price) * 100).toFixed(1);
        await query('UPDATE recipes SET margin = $1 WHERE id = $2', [newMargin, id]);
      }
    }

    const updated = await queryOne<any>('SELECT * FROM recipes WHERE id = $1', [id]);
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'id is required' }, { status: 400 });
    }
    const result = await deleteRecipe(id);
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
