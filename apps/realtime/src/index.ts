import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import {
  clientEnvelopeSchema,
  socketCommandSchema,
} from '@astrivo/contracts';
import {
  createRoomMessage,
  deleteRoomMessage,
  editRoomMessage,
  encodeCursor,
  getConversation,
  getRoomAccess,
  getSessionByToken,
  loadConversationMessageDto,
  loadMessageDtos,
  logger,
  markConversationRead,
  markOutboxPublished,
  markRoomRead,
  requireRoomPermission,
  sendConversationMessage,
  setMessageReaction,
  unpublishedOutbox,
  type AuthUser,
} from '@astrivo/core';
import { getPool, getDb } from '@astrivo/database';
import { allowedOrigins, cookieName, PORT } from './config';

interface PresenceState {
  userId: string;
  state: 'online' | 'away' | 'invisible';
}

interface SocketState {
  user: AuthUser;
  sessionId: string;
  token: string;
  rooms: Set<string>;
  conversations: Set<string>;
  presence: PresenceState['state'];
  eventWindow: { count: number; resetAt: number };
  messageWindow: { count: number; resetAt: number };
}

const presence = new Map<string, PresenceState['state']>();

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (key === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

function envelope(event: string, payload: unknown) {
  return { v: 1 as const, event, occurredAt: new Date().toISOString(), payload };
}

const allowed = allowedOrigins();
const httpServer = createServer((request, response) => {
  if (request.url === '/health/live' || request.url === '/health/ready') {
    const ready = request.url === '/health/ready';
    const send = (status: number, body: Record<string, unknown>) => {
      response.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      });
      response.end(JSON.stringify(body));
    };
    if (!ready) {
      return send(200, { status: 'ok', service: 'astrivo-realtime' });
    }
    getPool()
      .query('select 1')
      .then(() => send(200, { status: 'ready', database: 'ok' }))
      .catch(() => send(503, { status: 'degraded', database: 'unavailable' }));
    return;
  }
  response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  response.end('Not found');
});

const io = new Server(httpServer, {
  path: '/socket.io',
  serveClient: false,
  maxHttpBufferSize: 96_000,
  cors: { origin: allowed, credentials: true },
  transports: ['websocket', 'polling'],
  pingInterval: 25_000,
  pingTimeout: 20_000,
});

io.use(async (socket, next) => {
  try {
    const token = parseCookie(socket.handshake.headers.cookie, cookieName);
    if (!token) return next(new Error('UNAUTHENTICATED'));
    const session = await getSessionByToken(getDb(), token);
    if (!session) return next(new Error('UNAUTHENTICATED'));
    const state: SocketState = {
      user: session.user,
      sessionId: session.sessionId,
      token,
      rooms: new Set(),
      conversations: new Set(),
      presence: 'online',
      eventWindow: { count: 0, resetAt: Date.now() + 10_000 },
      messageWindow: { count: 0, resetAt: Date.now() + 10_000 },
    };
    socket.data.state = state;
    next();
  } catch (error) {
    logger.warn('realtime.auth_failed', {
      error: error instanceof Error ? error.message.slice(0, 120) : 'unknown',
    });
    next(new Error('UNAUTHENTICATED'));
  }
});

function rateLimited(state: SocketState, kind: 'event' | 'message'): boolean {
  const window = kind === 'event' ? state.eventWindow : state.messageWindow;
  const now = Date.now();
  if (now > window.resetAt) {
    window.count = 0;
    window.resetAt = now + 10_000;
  }
  window.count += 1;
  return window.count > (kind === 'event' ? 150 : 25);
}

type Ack = (response: {
  requestId: string;
  ok: boolean;
  data?: unknown;
  error?: { code: string; message: string };
}) => void;

io.on('connection', (socket: Socket) => {
  const state = socket.data.state as SocketState;
  socket.join(`user:${state.user.id}`);
  socket.emit(
    'realtime:ready',
    envelope('realtime:ready', {
      userId: state.user.id,
      displayName: state.user.displayName,
      presence: state.presence,
    }),
  );

  let revalidating = false;
  const revalidation = setInterval(async () => {
    if (revalidating) return;
    revalidating = true;
    try {
      const session = await getSessionByToken(getDb(), state.token);
      if (!session) {
        socket.emit('subscription:revoked', envelope('subscription:revoked', { reason: 'session' }));
        socket.disconnect(true);
        return;
      }
      for (const roomId of [...state.rooms]) {
        const access = await getRoomAccess(getDb(), roomId, state.user.id);
        try {
          requireRoomPermission(access, 'message.read');
        } catch {
          state.rooms.delete(roomId);
          socket.leave(`room:${roomId}`);
          socket.emit(
            'subscription:revoked',
            envelope('subscription:revoked', { roomId, reason: 'permission' }),
          );
        }
      }
      for (const conversationId of [...state.conversations]) {
        try {
          await getConversation(getDb(), conversationId, state.user.id);
        } catch {
          state.conversations.delete(conversationId);
          socket.leave(`conversation:${conversationId}`);
          socket.emit(
            'subscription:revoked',
            envelope('subscription:revoked', { conversationId, reason: 'permission' }),
          );
        }
      }
    } catch (error) {
      logger.warn('realtime.revalidation_failed', {
        error: error instanceof Error ? error.message.slice(0, 120) : 'unknown',
      });
    } finally {
      revalidating = false;
    }
  }, 45_000);

  socket.on('astrivo:event', async (raw: unknown, ack?: Ack) => {
    const respond: Ack =
      typeof ack === 'function'
        ? ack
        : () => {
            /* client did not request an acknowledgement */
          };
    const requestId =
      raw && typeof raw === 'object' && typeof (raw as { requestId?: unknown }).requestId === 'string'
        ? ((raw as { requestId: string }).requestId)
        : 'unknown';

    if (rateLimited(state, 'event')) {
      respond({ requestId, ok: false, error: { code: 'RATE_LIMITED', message: 'Slow down a little.' } });
      return;
    }

    const envelopeParse = clientEnvelopeSchema.safeParse(raw);
    if (!envelopeParse.success) {
      respond({
        requestId,
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'That realtime message could not be understood.' },
      });
      return;
    }
    const parsed = socketCommandSchema.safeParse({
      event: envelopeParse.data.event,
      payload: envelopeParse.data.payload,
    });
    if (!parsed.success) {
      respond({
        requestId,
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: 'That realtime command is not supported.' },
      });
      return;
    }

    const command = parsed.data;
    const db = getDb();

    const fail = (error: unknown) => {
      const failure = error as { code?: string; message?: string };
      respond({
        requestId,
        ok: false,
        error: {
          code: typeof failure.code === 'string' ? failure.code : 'INTERNAL',
          message: typeof failure.message === 'string' ? failure.message : 'The action failed.',
        },
      });
    };

    try {
      switch (command.event) {
        case 'room:subscribe': {
          const access = await getRoomAccess(db, command.payload.roomId, state.user.id);
          requireRoomPermission(access, 'message.read');
          state.rooms.add(command.payload.roomId);
          await socket.join(`room:${command.payload.roomId}`);
          respond({ requestId, ok: true, data: { roomId: command.payload.roomId } });
          return;
        }
        case 'room:unsubscribe': {
          state.rooms.delete(command.payload.roomId);
          await socket.leave(`room:${command.payload.roomId}`);
          respond({ requestId, ok: true, data: { roomId: command.payload.roomId } });
          return;
        }
        case 'message:create': {
          if (rateLimited(state, 'message')) {
            respond({
              requestId,
              ok: false,
              error: { code: 'RATE_LIMITED', message: 'You are sending messages too quickly.' },
            });
            return;
          }
          const result = await createRoomMessage(db, {
            userId: state.user.id,
            roomId: command.payload.roomId,
            clientNonce: command.payload.clientNonce,
            body: command.payload.body,
            replyToId: command.payload.replyToId ?? null,
          });
          io.to(`room:${command.payload.roomId}`).emit(
            'message:created',
            envelope('message:created', result.message),
          );
          if (result.outboxId) await markOutboxPublished(db, result.outboxId);
          respond({
            requestId,
            ok: true,
            data: {
              messageId: result.message.id,
              clientNonce: command.payload.clientNonce,
              serverCursor: encodeCursor(result.message.seq),
              duplicate: !result.created,
              message: result.message,
            },
          });
          return;
        }
        case 'message:edit': {
          const message = await editRoomMessage(db, command.payload.messageId, state.user.id, command.payload.body);
          io.to(`room:${message.roomId}`).emit('message:updated', envelope('message:updated', message));
          respond({ requestId, ok: true, data: { message } });
          return;
        }
        case 'message:delete': {
          const message = await deleteRoomMessage(db, command.payload.messageId, state.user.id);
          io.to(`room:${message.roomId}`).emit('message:deleted', envelope('message:deleted', message));
          respond({ requestId, ok: true, data: { message } });
          return;
        }
        case 'reaction:set': {
          const message = await setMessageReaction(
            db,
            command.payload.messageId,
            state.user.id,
            command.payload.key,
            command.payload.enabled,
          );
          io.to(`room:${message.roomId}`).emit(
            'reaction:changed',
            envelope('reaction:changed', {
              messageId: message.id,
              roomId: message.roomId,
              reactions: message.reactions.map((reaction) => ({
                key: reaction.key,
                count: reaction.count,
              })),
            }),
          );
          respond({ requestId, ok: true, data: { message } });
          return;
        }
        case 'typing:set': {
          const access = await getRoomAccess(db, command.payload.roomId, state.user.id);
          requireRoomPermission(access, 'message.read');
          socket.to(`room:${command.payload.roomId}`).emit(
            'typing:changed',
            envelope('typing:changed', {
              roomId: command.payload.roomId,
              userId: state.user.id,
              displayName: state.user.displayName,
              active: command.payload.active,
            }),
          );
          respond({ requestId, ok: true, data: { accepted: true } });
          return;
        }
        case 'presence:set': {
          state.presence = command.payload.state;
          presence.set(state.user.id, command.payload.state);
          if (command.payload.state !== 'invisible') {
            for (const roomId of state.rooms) {
              io.to(`room:${roomId}`).emit(
                'presence:changed',
                envelope('presence:changed', {
                  userId: state.user.id,
                  state: command.payload.state,
                }),
              );
            }
          }
          respond({ requestId, ok: true, data: { state: command.payload.state } });
          return;
        }
        case 'read:update': {
          await markRoomRead(db, command.payload.roomId, state.user.id, command.payload.messageSeq);
          io.to(`room:${command.payload.roomId}`).emit(
            'read:updated',
            envelope('read:updated', {
              roomId: command.payload.roomId,
              userId: state.user.id,
              messageSeq: command.payload.messageSeq,
            }),
          );
          respond({ requestId, ok: true, data: { applied: true } });
          return;
        }
        case 'conversation:subscribe': {
          await getConversation(db, command.payload.conversationId, state.user.id);
          state.conversations.add(command.payload.conversationId);
          await socket.join(`conversation:${command.payload.conversationId}`);
          respond({ requestId, ok: true, data: { conversationId: command.payload.conversationId } });
          return;
        }
        case 'conversation:unsubscribe': {
          state.conversations.delete(command.payload.conversationId);
          await socket.leave(`conversation:${command.payload.conversationId}`);
          respond({ requestId, ok: true, data: { conversationId: command.payload.conversationId } });
          return;
        }
        case 'dm:create': {
          if (rateLimited(state, 'message')) {
            respond({
              requestId,
              ok: false,
              error: { code: 'RATE_LIMITED', message: 'You are sending messages too quickly.' },
            });
            return;
          }
          const result = await sendConversationMessage(db, {
            conversationId: command.payload.conversationId,
            senderId: state.user.id,
            clientNonce: command.payload.clientNonce,
            body: command.payload.body,
          });
          io.to(`conversation:${command.payload.conversationId}`).emit(
            'dm:created',
            envelope('dm:created', result.message),
          );
          for (const recipient of result.recipientIds) {
            io.to(`user:${recipient}`).emit(
              'notification:created',
              envelope('notification:created', {
                type: 'dm',
                conversationId: command.payload.conversationId,
              }),
            );
          }
          if (result.outboxId) await markOutboxPublished(db, result.outboxId);
          respond({
            requestId,
            ok: true,
            data: {
              messageId: result.message.id,
              clientNonce: command.payload.clientNonce,
              duplicate: !result.created,
              message: result.message,
            },
          });
          return;
        }
        default: {
          respond({
            requestId,
            ok: false,
            error: { code: 'VALIDATION_ERROR', message: 'That realtime command is not supported.' },
          });
        }
      }
    } catch (error) {
      fail(error);
    }
  });

  socket.on('disconnect', () => {
    clearInterval(revalidation);
    const remaining = io.sockets.adapter.rooms.get(`user:${state.user.id}`)?.size ?? 0;
    if (remaining === 0) presence.delete(state.user.id);
    // Closing a socket does not end a voice session: only an explicit leave,
    // moderation removal, or media-service disconnect does that. This avoids
    // dropping calls when a browser tab navigates.
  });
});

/* ── Outbox fan-out: durable post-commit delivery ─────────────────────────── */

let polling = false;

async function fanOutOutbox(): Promise<void> {
  if (polling) return;
  polling = true;
  try {
    const rows = await unpublishedOutbox(getDb(), 50);
    for (const row of rows) {
      try {
        if (row.eventType === 'message:created' || row.eventType === 'message:updated' || row.eventType === 'message:deleted') {
          const payload = row.payload as { messageId?: string; roomId?: string };
          if (!payload.messageId || !payload.roomId) {
            await markOutboxPublished(getDb(), row.id);
            continue;
          }
          const [message] = await loadMessageDtos(getDb(), [payload.messageId], '00000000-0000-0000-0000-000000000000');
          if (message) {
            const eventName =
              row.eventType === 'message:created'
                ? 'message:created'
                : row.eventType === 'message:updated'
                  ? 'message:updated'
                  : 'message:deleted';
            io.to(`room:${payload.roomId}`).emit(eventName, envelope(eventName, message));
          }
        } else if (row.eventType === 'dm:created') {
          const payload = row.payload as { conversationId?: string; messageId?: string };
          if (payload.conversationId && payload.messageId) {
            const message = await loadConversationMessageDto(getDb(), payload.messageId);
            if (message) {
              io.to(`conversation:${payload.conversationId}`).emit(
                'dm:created',
                envelope('dm:created', message),
              );
            }
          }
        }
        await markOutboxPublished(getDb(), row.id);
      } catch (error) {
        logger.warn('realtime.outbox_event_failed', {
          eventType: row.eventType,
          error: error instanceof Error ? error.message.slice(0, 160) : 'unknown',
        });
      }
    }
  } catch (error) {
    logger.error('realtime.outbox_poll_failed', {
      error: error instanceof Error ? error.message.slice(0, 160) : 'unknown',
    });
  } finally {
    polling = false;
  }
}

const poller = setInterval(fanOutOutbox, 900);
poller.unref?.();

/* ── Optional Redis adapter for multi-instance fan-out ────────────────────── */

async function attachRedis(): Promise<void> {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    logger.info('realtime.adapter', { adapter: 'in-memory', note: 'single instance' });
    return;
  }
  try {
    const [{ createAdapter }, { Redis }] = await Promise.all([
      import('@socket.io/redis-adapter'),
      import('ioredis'),
    ]);
    const pub = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
    const sub = pub.duplicate();
    await Promise.all([pub.connect(), sub.connect()]);
    io.adapter(createAdapter(pub, sub));
    logger.info('realtime.adapter', { adapter: 'redis' });
  } catch (error) {
    logger.warn('realtime.redis_unavailable', {
      error: error instanceof Error ? error.message.slice(0, 160) : 'unknown',
    });
  }
}

async function main(): Promise<void> {
  await attachRedis();
  httpServer.listen(PORT, () => {
    logger.info('realtime.listening', { port: PORT, origins: allowed.length });
  });
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logger.info('realtime.shutdown', { signal });
    clearInterval(poller);
    io.close(() => {
      httpServer.close(() => process.exit(0));
    });
  });
}

main().catch((error) => {
  logger.error('realtime.start_failed', {
    error: error instanceof Error ? error.message : 'unknown',
  });
  process.exit(1);
});
