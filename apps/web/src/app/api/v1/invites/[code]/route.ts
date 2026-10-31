import { previewInvite } from '@astrivo/core';
import { db, defineRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineRoute<{ code: string }>(async (_request, { params }) => {
  return previewInvite(db(), params.code);
});
