import { NextRequest, NextResponse } from 'next/server';
import { getSupplierOrders, createSupplierOrder } from '../_store';

export async function GET() {
  const orders = await getSupplierOrders();
  return NextResponse.json(orders);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { supplier, items } = body;

  if (!supplier || !items) {
    return NextResponse.json({ error: 'supplier and items are required' }, { status: 400 });
  }

  const order = await createSupplierOrder(body);
  return NextResponse.json(order, { status: 201 });
}
