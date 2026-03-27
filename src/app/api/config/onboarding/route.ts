import { NextResponse } from 'next/server';
import { getOnboardingConfig } from '../../_store';

export async function GET() {
  const config = await getOnboardingConfig();
  return NextResponse.json(config);
}
