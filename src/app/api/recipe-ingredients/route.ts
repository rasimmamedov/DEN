import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { recipe_id, name, amount, unit, cost } = body;

    if (!recipe_id || !name) {
      return NextResponse.json({ error: 'recipe_id and name are required' }, { status: 400 });
    }

    const result = await query(
      'INSERT INTO recipe_ingredients (recipe_id, name, amount, unit, cost) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [recipe_id, name, amount || 0, unit || 'г', cost || 0]
    );

    return NextResponse.json({ id: result.rows[0]?.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
