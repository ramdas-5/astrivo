import { NextResponse } from 'next/server';
import { livekitConfig } from '@astrivo/core';
import { getPool } from '@astrivo/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  let database = 'ok';
  try {
    await getPool().query('select 1');
  } catch {
    database = 'unavailable';
  }

  const ready = database === 'ok';
  return NextResponse.json(
    {
      status: ready ? 'ready' : 'degraded',
      database,
      media: livekitConfig() ? 'configured' : 'not_configured',
      time: new Date().toISOString(),
    },
    { status: ready ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  );
}
