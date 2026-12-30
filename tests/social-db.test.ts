import { config } from 'dotenv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  acceptFriendRequest,
  createRoomMessage,
  getAttachmentContent,
  listConversations,
  listFriendsOverview,
  listNotifications,
  markNotificationsSeen,
  removeFriend,
  sendConversationMessage,
  sendFriendRequest,
  startDmConversation,
  uploadAttachment,
} from '@astrivo/core';
import { closeDb, getDb, getPool } from '@astrivo/database';
import { ATTACHMENT_MAX_BYTES } from '@astrivo/contracts';

config({ path: '.env.local' });

/**
 * Opt-in database integration coverage for the social + attachment slice.
 * Run with: ASTRIVO_DB_TESTS=1 pnpm test
 * Creates uniquely named temporary accounts and a temporary Hub, then removes
 * them in afterAll. Safe against the development database only.
 */
const describeDb = process.env.ASTRIVO_DB_TESTS === '1' ? describe : describe.skip;

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('astrivo-test-image'),
]);

describeDb('Friendships, DMs and attachments against PostgreSQL', () => {
  const suffix = Math.random().toString(36).slice(2, 10);
  const usernames = {
    alex: `alex-test-${suffix}`,
    mira: `mira-test-${suffix}`,
    outsider: `outsider-test-${suffix}`,
  };
  const ids: Record<keyof typeof usernames, string> = { alex: '', mira: '', outsider: '' };
  let hubId = '';
  let roomId = '';

  beforeAll(async () => {
    const pool = getPool();
    for (const [key, username] of Object.entries(usernames) as Array<
      [keyof typeof usernames, string]
    >) {
      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO users (username, username_normalized, email, email_normalized, password_hash, display_name, avatar_color, status)
         VALUES ($1, $1, $2, $2, 'not-a-real-hash', $3, '#D4B08F', 'active')
         RETURNING id`,
        [username, `${username}@social-test.astrivo.invalid`, `Test ${key}`],
      );
      ids[key] = inserted.rows[0]!.id;
      await pool.query('INSERT INTO user_profiles (user_id, bio) VALUES ($1, $2)', [
        ids[key],
        `Temporary test account ${key}`,
      ]);
      await pool.query('INSERT INTO user_preferences (user_id) VALUES ($1)', [ids[key]]);
    }

    const hub = await pool.query<{ id: string }>(
      `INSERT INTO hubs (owner_id, name, slug, description, visibility)
       VALUES ($1, $2, $3, 'Temporary integration test Hub', 'private')
       RETURNING id`,
      [ids.alex, `Test Hub ${suffix}`, `test-hub-${suffix}`],
    );
    hubId = hub.rows[0]!.id;
    await pool.query('INSERT INTO hub_members (hub_id, user_id) VALUES ($1, $2)', [
      hubId,
      ids.alex,
    ]);
    const category = await pool.query<{ id: string }>(
      `INSERT INTO categories (hub_id, name, sort_index) VALUES ($1, 'Text rooms', 0) RETURNING id`,
      [hubId],
    );
    const room = await pool.query<{ id: string }>(
      `INSERT INTO rooms (hub_id, category_id, kind, name, topic, sort_index)
       VALUES ($1, $2, 'text', 'general', 'Test room', 0)
       RETURNING id`,
      [hubId, category.rows[0]!.id],
    );
    roomId = room.rows[0]!.id;
  }, 60_000);

  afterAll(async () => {
    const pool = getPool();
    if (hubId) await pool.query('DELETE FROM hubs WHERE id = $1', [hubId]);
    const userIds = Object.values(ids).filter(Boolean);
    if (userIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds]);
    }
    await closeDb();
  }, 60_000);

  it('gates DM creation and sending on an accepted friendship', async () => {
    const db = getDb();

    await expect(startDmConversation(db, ids.alex, ids.mira)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    const request = await sendFriendRequest(db, ids.alex, usernames.mira);
    expect(request.direction).toBe('outgoing');
    expect(request.user.username).toBe(usernames.mira);

    await expect(sendFriendRequest(db, ids.alex, usernames.mira)).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    const miraOverview = await listFriendsOverview(db, ids.mira);
    expect(miraOverview.incoming.map((item) => item.id)).toContain(request.id);
    expect(miraOverview.friends).toHaveLength(0);
    const alexOverview = await listFriendsOverview(db, ids.alex);
    expect(alexOverview.outgoing.map((item) => item.id)).toContain(request.id);

    const miraNotifications = await listNotifications(db, ids.mira);
    expect(miraNotifications.unseenCount).toBeGreaterThanOrEqual(1);
    expect(miraNotifications.notifications.some((item) => item.type === 'friend_request')).toBe(
      true,
    );
    const unseenAfterRead = await markNotificationsSeen(db, ids.mira);
    expect(unseenAfterRead).toBe(0);

    const accepted = await acceptFriendRequest(db, request.id, ids.mira);
    expect(accepted.conversationId).toBeTruthy();

    const alexNotifications = await listNotifications(db, ids.alex);
    expect(
      alexNotifications.notifications.some(
        (item) => item.type === 'friend_accepted' && item.data.conversationId === accepted.conversationId,
      ),
    ).toBe(true);

    const conversations = await listConversations(db, ids.alex);
    expect(conversations.map((item) => item.id)).toContain(accepted.conversationId);
    expect(conversations[0]?.otherUser?.id).toBe(ids.mira);
  }, 60_000);

  it('delivers friend-only messages with validated attachments and revokes access on unfriend', async () => {
    const db = getDb();
    const conversationId = (await startDmConversation(db, ids.alex, ids.mira)).id;

    const attachment = await uploadAttachment(db, ids.alex, {
      buffer: PNG,
      filename: 'test-photo.png',
      mimeType: 'image/png',
    });
    expect(attachment.kind).toBe('image');

    const nonce = crypto.randomUUID();
    const sent = await sendConversationMessage(db, {
      conversationId,
      senderId: ids.alex,
      clientNonce: nonce,
      body: '',
      attachmentIds: [attachment.id],
    });
    expect(sent.created).toBe(true);
    expect(sent.message.attachments).toHaveLength(1);
    expect(sent.message.attachments[0]?.url).toBe(`/api/v1/attachments/${attachment.id}`);

    const duplicate = await sendConversationMessage(db, {
      conversationId,
      senderId: ids.alex,
      clientNonce: nonce,
      body: '',
      attachmentIds: [attachment.id],
    });
    expect(duplicate.created).toBe(false);
    expect(duplicate.message.id).toBe(sent.message.id);

    const asMira = await getAttachmentContent(db, attachment.id, ids.mira);
    expect(asMira.mimeType).toBe('image/png');
    expect(asMira.data.equals(PNG)).toBe(true);

    await expect(getAttachmentContent(db, attachment.id, ids.outsider)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    // Unlinked uploads remain private to the uploader until claimed.
    const unlinked = await uploadAttachment(db, ids.alex, {
      buffer: PNG,
      filename: 'private.png',
      mimeType: 'image/png',
    });
    await expect(getAttachmentContent(db, unlinked.id, ids.mira)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    const ownUnlinked = await getAttachmentContent(db, unlinked.id, ids.alex);
    expect(ownUnlinked.byteSize).toBe(PNG.length);

    await expect(
      uploadAttachment(db, ids.alex, {
        buffer: Buffer.alloc(ATTACHMENT_MAX_BYTES + 1),
        filename: 'huge.png',
        mimeType: 'image/png',
      }),
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });

    const removed = await removeFriend(db, ids.mira, ids.alex);
    expect(removed.friendshipId).toBeTruthy();

    await expect(
      sendConversationMessage(db, {
        conversationId,
        senderId: ids.mira,
        clientNonce: crypto.randomUUID(),
        body: 'after unfriend',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(startDmConversation(db, ids.mira, ids.alex)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    await expect(getAttachmentContent(db, attachment.id, ids.mira)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    const afterRemoval = await listConversations(db, ids.alex);
    expect(afterRemoval.map((item) => item.id)).not.toContain(conversationId);
  }, 60_000);

  it('allows attachments in Hub rooms and enforces room access on download', async () => {
    const db = getDb();
    const attachment = await uploadAttachment(db, ids.alex, {
      buffer: PNG,
      filename: 'hub-note.png',
      mimeType: 'image/png',
    });

    const sent = await createRoomMessage(db, {
      userId: ids.alex,
      roomId,
      clientNonce: crypto.randomUUID(),
      body: '',
      attachmentIds: [attachment.id],
    });
    expect(sent.created).toBe(true);
    expect(sent.message.attachments).toHaveLength(1);

    const own = await getAttachmentContent(db, attachment.id, ids.alex);
    expect(own.data.equals(PNG)).toBe(true);

    await expect(getAttachmentContent(db, attachment.id, ids.outsider)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  }, 60_000);
});
