import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  req: NextRequest,
  context: any
) {
  try {
    const id = context.params?.id || (await context.params)?.id;
    return NextResponse.json({ test: true, id });
  } catch (error: any) {
    return NextResponse.json({ error: error.message, stack: error.stack?.substring(0, 500) }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: any
) {
  try {
    const id = context.params?.id || (await context.params)?.id;
    const body = await req.json();
    return NextResponse.json({ test: true, id, body });
  } catch (error: any) {
    return NextResponse.json({ error: error.message, stack: error.stack?.substring(0, 500) }, { status: 500 });
  }
}
