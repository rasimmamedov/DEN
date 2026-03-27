import { NextRequest, NextResponse } from 'next/server';
import { getIncidents, updateIncident } from '../_store';

export async function GET() {
  const incidents = await getIncidents();
  return NextResponse.json(incidents);
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, ...updates } = body;
  const result = await updateIncident(id, updates);
  return NextResponse.json(result);
}
