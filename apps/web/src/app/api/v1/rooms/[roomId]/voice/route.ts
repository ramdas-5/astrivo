import { listVoiceParticipants } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ roomId: string }>(async (_request, { user, params }) => {
  return listVoiceParticipants(db(), params.roomId, user.id);
});
