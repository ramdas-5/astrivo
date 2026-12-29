import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { rooms, users, voiceParticipation, voiceSessions, type Database } from '@astrivo/database';
import type { MediaGrantDto, VoiceParticipantDto } from '@astrivo/contracts';
import { hasPermission } from '@astrivo/permissions';
import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { livekitConfig } from '../env';
import { AppError, conflict, forbidden } from '../errors';
import { getRoomAccess, requireRoomPermission, type RoomAccess } from '../access';

export interface MediaTokenInput {
  roomId: string;
  publishMicrophone: boolean;
  publishCamera: boolean;
  publishScreen: boolean;
}

export function mediaConfigured(): boolean {
  return livekitConfig() !== null;
}

const TOKEN_TTL_SECONDS = 15 * 60;

/**
 * Issues a least-privilege LiveKit join token.
 *
 * Every request re-checks membership, room permission and bans; the
 * client can neither request nor receive more publish rights than its role
 * holds. When LiveKit is not configured this fails explicitly instead of
 * pretending a call is available.
 */
export async function issueMediaToken(
  db: Database,
  userId: string,
  input: MediaTokenInput,
): Promise<MediaGrantDto> {
  const config = livekitConfig();
  if (!config) {
    throw new AppError(
      'MEDIA_NOT_CONFIGURED',
      'Voice and video are not configured on this server. Ask an administrator to set the LiveKit environment variables.',
      503,
    );
  }

  const access = await getRoomAccess(db, input.roomId, userId);
  requireRoomPermission(access, 'voice.connect', 'You cannot join this voice room.');
  if (access.room.kind !== 'voice') {
    throw conflict('That room is not a voice room.');
  }
  if (access.hub.isBanned) throw forbidden('You are banned from this Hub.');

  const context = { overrides: access.overrides };
  const canSpeak = hasPermission('voice.speak', access.hub.subject, context);
  const canCamera = hasPermission('video.publish', access.hub.subject, context);
  const canScreen = hasPermission('screen.publish', access.hub.subject, context);

  const grants = {
    microphone: input.publishMicrophone && canSpeak,
    camera: input.publishCamera && canCamera,
    screen: input.publishScreen && canScreen,
  };

  const sources: TrackSource[] = [];
  if (grants.microphone) sources.push(TrackSource.MICROPHONE);
  if (grants.camera) sources.push(TrackSource.CAMERA);
  if (grants.screen) sources.push(TrackSource.SCREEN_SHARE);

  const roomName = `h:${access.room.hubId}:voice:${access.room.id}`;

  // Display name and the current voice session are independent reads.
  const [[author], [ongoing]] = await Promise.all([
    db
      .select({ displayName: users.displayName })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
    db
      .select({ id: voiceSessions.id })
      .from(voiceSessions)
      .where(and(eq(voiceSessions.roomId, access.room.id), isNull(voiceSessions.endedAt)))
      .orderBy(desc(voiceSessions.startedAt))
      .limit(1),
  ]);

  const token = new AccessToken(config.apiKey, config.apiSecret, {
    identity: userId,
    name: author?.displayName ?? 'Astrivo member',
    ttl: TOKEN_TTL_SECONDS,
    metadata: JSON.stringify({ hubId: access.room.hubId, roomId: access.room.id }),
  });
  token.addGrant({
    roomJoin: true,
    room: roomName,
    canSubscribe: true,
    canPublish: sources.length > 0,
    canPublishSources: sources,
    canPublishData: false,
  });

  const jwt = await token.toJwt();

  let sessionId = ongoing?.id ?? null;
  if (!sessionId) {
    const [created] = await db
      .insert(voiceSessions)
      .values({
        roomId: access.room.id,
        mediaRoomName: roomName,
      })
      .returning({ id: voiceSessions.id });
    sessionId = created?.id ?? null;
  }

  if (sessionId) {
    const [existing] = await db
      .select({ id: voiceParticipation.id })
      .from(voiceParticipation)
      .where(
        and(
          eq(voiceParticipation.sessionId, sessionId),
          eq(voiceParticipation.userId, userId),
          isNull(voiceParticipation.leftAt),
        ),
      )
      .limit(1);
    if (!existing) {
      await db.insert(voiceParticipation).values({ sessionId, userId });
    }
  }

  return {
    url: config.url,
    token: jwt,
    roomName,
    expiresAt: new Date(Date.now() + TOKEN_TTL_SECONDS * 1000).toISOString(),
    grants,
  };
}

async function closeSessionIfEmpty(db: Database, sessionId: string): Promise<void> {
  const [active] = await db
    .select({ id: voiceParticipation.id })
    .from(voiceParticipation)
    .where(and(eq(voiceParticipation.sessionId, sessionId), isNull(voiceParticipation.leftAt)))
    .limit(1);
  if (!active) {
    await db
      .update(voiceSessions)
      .set({ endedAt: new Date() })
      .where(eq(voiceSessions.id, sessionId));
  }
}

/** Explicitly leave a voice room; the media service removes the participant. */
export async function endMediaParticipation(
  db: Database,
  userId: string,
  roomId: string,
): Promise<void> {
  const access = await getRoomAccess(db, roomId, userId);
  requireRoomPermission(access, 'room.view');

  const rows = await db
    .select({ participationId: voiceParticipation.id, sessionId: voiceParticipation.sessionId })
    .from(voiceParticipation)
    .innerJoin(voiceSessions, eq(voiceSessions.id, voiceParticipation.sessionId))
    .where(
      and(
        eq(voiceSessions.roomId, roomId),
        eq(voiceParticipation.userId, userId),
        isNull(voiceParticipation.leftAt),
      ),
    );

  const config = livekitConfig();
  if (config) {
    const client = new RoomServiceClient(config.url, config.apiKey, config.apiSecret);
    for (const row of rows) {
      const [session] = await db
        .select({ mediaRoomName: voiceSessions.mediaRoomName })
        .from(voiceSessions)
        .where(eq(voiceSessions.id, row.sessionId))
        .limit(1);
      if (!session) continue;
      try {
        await client.removeParticipant(session.mediaRoomName, userId);
      } catch {
        // The participant may already have disconnected; the database record
        // is still closed so no ghost presence is reported.
      }
    }
  }

  for (const row of rows) {
    await db
      .update(voiceParticipation)
      .set({ leftAt: new Date() })
      .where(eq(voiceParticipation.id, row.participationId));
    await closeSessionIfEmpty(db, row.sessionId);
  }
}

/**
 * Moderation hook: remove a kicked/banned member from every active voice room
 * in the Hub. Without LiveKit configured this only closes local participation.
 */
export async function removeUserFromVoice(
  db: Database,
  hubId: string,
  userId: string,
): Promise<void> {
  const rows = await db
    .select({
      participationId: voiceParticipation.id,
      sessionId: voiceParticipation.sessionId,
      mediaRoomName: voiceSessions.mediaRoomName,
    })
    .from(voiceParticipation)
    .innerJoin(voiceSessions, eq(voiceSessions.id, voiceParticipation.sessionId))
    .innerJoin(rooms, eq(rooms.id, voiceSessions.roomId))
    .where(
      and(
        eq(rooms.hubId, hubId),
        eq(voiceParticipation.userId, userId),
        isNull(voiceParticipation.leftAt),
      ),
    );

  if (rows.length === 0) return;

  const config = livekitConfig();
  if (config) {
    const client = new RoomServiceClient(config.url, config.apiKey, config.apiSecret);
    for (const roomName of new Set(rows.map((row) => row.mediaRoomName))) {
      try {
        await client.removeParticipant(roomName, userId);
      } catch {
        // Best effort: the authorisation record is still closed below.
      }
    }
  }

  for (const row of rows) {
    await db
      .update(voiceParticipation)
      .set({ leftAt: new Date() })
      .where(eq(voiceParticipation.id, row.participationId));
    await closeSessionIfEmpty(db, row.sessionId);
  }
}

/** Who is currently recorded as present in a voice room (authorized viewers). */
export async function listVoiceParticipants(
  db: Database,
  roomId: string,
  viewerId: string,
  accessInput?: RoomAccess | null,
): Promise<VoiceParticipantDto[]> {
  const access = accessInput ?? (await getRoomAccess(db, roomId, viewerId));
  requireRoomPermission(access, 'room.view');

  const rows = await db
    .select({
      userId: voiceParticipation.userId,
      displayName: users.displayName,
      username: users.username,
      color: users.avatarColor,
      joinedAt: voiceParticipation.joinedAt,
    })
    .from(voiceParticipation)
    .innerJoin(voiceSessions, eq(voiceSessions.id, voiceParticipation.sessionId))
    .innerJoin(users, eq(users.id, voiceParticipation.userId))
    .where(
      and(
        eq(voiceSessions.roomId, roomId),
        isNull(voiceSessions.endedAt),
        isNull(voiceParticipation.leftAt),
      ),
    );

  return rows.map((row) => ({
    ...row,
    joinedAt: row.joinedAt.toISOString(),
  }));
}
