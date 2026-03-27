import { NextResponse } from 'next/server';
import { getCatalogRecipes } from '../../_store';

export async function GET() {
  const recipes = await getCatalogRecipes();
  return NextResponse.json(recipes);
}
