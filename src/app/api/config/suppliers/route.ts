import { NextResponse } from 'next/server';
import { getSuppliers } from '../../_store';

export async function GET() {
  const suppliers = await getSuppliers();
  return NextResponse.json(suppliers);
}
