import { NextResponse } from 'next/server';
import { getDishes } from '../../_store';

export async function GET() {
  const dishes = await getDishes();
  return NextResponse.json(dishes);
}
