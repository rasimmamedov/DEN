import { NextResponse } from 'next/server';
import { getAnalytics } from '../_store';

export async function GET() {
  const data = await getAnalytics();
  return NextResponse.json(data);
}
