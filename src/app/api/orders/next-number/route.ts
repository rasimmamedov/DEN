import { NextResponse } from 'next/server';
import { getNextOrderNumber } from '../../_store';

export async function GET() {
  const result = await getNextOrderNumber();
  return NextResponse.json(result);
}
