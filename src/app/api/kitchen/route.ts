import { NextRequest, NextResponse } from 'next/server';
import { getKitchen, updateKitchen } from '../_store';
import { query } from '@/lib/db';
import { getAuthUser } from '@/lib/server-auth';

export async function GET() {
  const kitchen = await getKitchen();
  return NextResponse.json(kitchen || {});
}

export async function PUT(req: NextRequest) {
  const body = await req.json();
  const result = await updateKitchen(body);
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser(req);
    const { address, activityType, cuisines, location } = await req.json();

    const kitchenId = user?.kitchen_id;
    if (!kitchenId) {
      return NextResponse.json({ error: 'Кухня не найдена' }, { status: 400 });
    }

    await query(
      'UPDATE kitchen SET address=$1, lat=$2, lng=$3, activity_type=$4, cuisine_types=$5 WHERE id=$6',
      [address, location?.latitude, location?.longitude, activityType, JSON.stringify(cuisines || []), kitchenId]
    );
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
