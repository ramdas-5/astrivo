import { createConversationMessageSchema } from '@astrivo/contracts';
import { listConversationMessages, sendConversationMessage } from '@astrivo/core';
import {
  db,
  defineProtectedRoute,
  enforceRateLimit,
  readJson,
  readSearchParam,
} from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ conversationId: string }>(
  async (request, { user, params }) => {
    const cursor = readSearchParam(request, 'cursor', 200);
    const limitParam = readSearchParam(request, 'limit', 10);
    const limit = limitParam ? Number(limitParam) : 50;
    return listConversationMessages(db(), params.conversationId, user.id, {
      cursor: cursor ?? undefined,
      limit: Number.isFinite(limit) ? limit : 50,
    });
  },
);

export const POST = defineProtectedRoute<{ conversationId: string }>(
  async (request, { user, params }) => {
    enforceRateLimit(`dm-message:${user.id}`, 30, 10_000);
    const input = await readJson(request, createConversationMessageSchema);
    const result = await sendConversationMessage(db(), {
      conversationId: params.conversationId,
      senderId: user.id,
      clientNonce: input.clientNonce,
      body: input.body,
      attachmentIds: input.attachmentIds,
    });
    return {
      message: result.message,
      clientNonce: input.clientNonce,
      duplicate: !result.created,
    };
  },
);
