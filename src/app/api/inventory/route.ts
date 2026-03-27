import { NextRequest, NextResponse } from 'next/server';
import { getInventory, createInventoryItem } from '../_store';

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get('status') || undefined;
  const items = await getInventory(status);
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result = await createInventoryItem(body);
  return NextResponse.json(result);
}
