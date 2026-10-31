import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { SYSTEM_ROLE_TEMPLATES } from '@astrivo/permissions';
import { hashPassword, hashToken } from '@astrivo/security';
import './load-env';
import { createPool } from './index';
import * as schema from './schema';

const DEMO_PASSWORD = 'AstrivoDemo!2026';

interface DemoUser {
  key: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
}

const DEMO_USERS: DemoUser[] = [
  {
    key: 'alex',
    email: 'alex@demo.astrivo.invalid',
    username: 'alex-demo',
    displayName: 'Alex Rivera',
    bio: 'Runs Study Circle. Ask me about exam prep sessions.',
  },
  {
    key: 'mira',
    email: 'mira@demo.astrivo.invalid',
    username: 'mira-demo',
    displayName: 'Mira Chen',
    bio: 'Frontend developer, Code Forge regular.',
  },
  {
    key: 'devon',
    email: 'devon@demo.astrivo.invalid',
    username: 'devon-demo',
    displayName: 'Devon Park',
    bio: 'Builds tools and breaks them responsibly.',
  },
  {
    key: 'sam',
    email: 'sam@demo.astrivo.invalid',
    username: 'sam-demo',
    displayName: 'Sam Okafor',
    bio: 'Night Shift host. Always up for a voice call.',
  },
  {
    key: 'mod',
    email: 'moderator@demo.astrivo.invalid',
    username: 'moderator-demo',
    displayName: 'Rowan Vale',
    bio: 'Keeps the study rooms calm and kind.',
  },
];

interface SeedHub {
  slug: string;
  name: string;
  description: string;
  visibility: 'private' | 'public';
  ownerKey: string;
  members: Array<{ key: string; role: 'admin' | 'moderator' | 'member' }>;
}

const HUBS: SeedHub[] = [
  {
    slug: 'study-circle',
    name: 'Study Circle',
    description: 'A quiet place to prepare for exams together.',
    visibility: 'private',
    ownerKey: 'alex',
    members: [
      { key: 'mod', role: 'moderator' },
      { key: 'mira', role: 'member' },
      { key: 'sam', role: 'member' },
    ],
  },
  {
    slug: 'code-forge',
    name: 'Code Forge',
    description: 'Developers helping developers ship better software.',
    visibility: 'public',
    ownerKey: 'devon',
    members: [
      { key: 'alex', role: 'member' },
      { key: 'mira', role: 'admin' },
      { key: 'sam', role: 'member' },
    ],
  },
  {
    slug: 'night-shift',
    name: 'Night Shift',
    description: 'Late-night gaming and conversation.',
    visibility: 'public',
    ownerKey: 'sam',
    members: [
      { key: 'alex', role: 'member' },
      { key: 'devon', role: 'member' },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('[seed] Refusing to seed a production environment.');
    process.exitCode = 1;
    return;
  }

  const pool = createPool();
  const db = drizzle(pool, { schema });

  try {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const userIds = new Map<string, string>();

    for (const demo of DEMO_USERS) {
      const [existing] = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.emailNormalized, demo.email))
        .limit(1);

      if (existing) {
        userIds.set(demo.key, existing.id);
        continue;
      }

      const [created] = await db
        .insert(schema.users)
        .values({
          email: demo.email,
          emailNormalized: demo.email,
          username: demo.username,
          usernameNormalized: demo.username,
          displayName: demo.displayName,
          passwordHash,
          avatarColor: ['#D4B08F', '#B5E2BC', '#FFD09A', '#FFB4A3', '#C9B8F0'][
            userIds.size % 5
          ]!,
          emailVerifiedAt: new Date(),
        })
        .returning({ id: schema.users.id });
      if (!created) throw new Error(`Failed to create ${demo.username}`);
      userIds.set(demo.key, created.id);
      await db.insert(schema.userProfiles).values({ userId: created.id, bio: demo.bio });
      await db.insert(schema.userPreferences).values({ userId: created.id });
    }

    for (const hub of HUBS) {
      const ownerId = userIds.get(hub.ownerKey);
      if (!ownerId) throw new Error(`Missing owner ${hub.ownerKey}`);

      const [existing] = await db
        .select({ id: schema.hubs.id })
        .from(schema.hubs)
        .where(eq(schema.hubs.slug, hub.slug))
        .limit(1);
      if (existing) {
        console.log(`[seed] Hub ${hub.name} already present`);
        continue;
      }

      await createHubFixture(hub, ownerId, userIds);
      console.log(`[seed] Created Hub ${hub.name}`);
    }

    const study = await db
      .select({ id: schema.hubs.id })
      .from(schema.hubs)
      .where(eq(schema.hubs.slug, 'study-circle'))
      .limit(1);

    if (study[0]) {
      await seedInvites(study[0].id, userIds.get('alex')!);
    }

    const forge = await db
      .select({ id: schema.hubs.id })
      .from(schema.hubs)
      .where(eq(schema.hubs.slug, 'code-forge'))
      .limit(1);

    if (forge[0]) {
      await seedMessages(forge[0].id, userIds);
    }

    console.log('\n[seed] Development fixtures ready.');
    console.log(`[seed] Sign in with any demo account and password: ${DEMO_PASSWORD}`);
    for (const demo of DEMO_USERS) console.log(`  - ${demo.email} (${demo.username})`);
    console.log('[seed] Invite codes are printed only on first creation; see README for fixture links.');
  } finally {
    await pool.end();
  }
}

async function createHubFixture(hub: SeedHub, ownerId: string, userIds: Map<string, string>) {
  const pool = createPool();
  const db = drizzle(pool, { schema });
  try {
    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.hubs)
        .values({
          ownerId,
          name: hub.name,
          slug: hub.slug,
          description: hub.description,
          visibility: hub.visibility,
        })
        .returning({ id: schema.hubs.id });
      if (!created) throw new Error('Failed to create fixture Hub');
      const hubId = created.id;

      await tx.insert(schema.hubMembers).values({ hubId, userId: ownerId });

      const roleIds = new Map<string, string>();
      for (const template of SYSTEM_ROLE_TEMPLATES) {
        const [role] = await tx
          .insert(schema.hubRoles)
          .values({
            hubId,
            key: template.key,
            name: template.name,
            priority: template.priority,
            isSystem: true,
            color: template.color,
          })
          .returning({ id: schema.hubRoles.id });
        if (!role) continue;
        roleIds.set(template.key, role.id);
        if (template.permissions.length > 0) {
          await tx.insert(schema.rolePermissions).values(
            template.permissions.map((permission) => ({
              roleId: role.id,
              permissionKey: permission,
              effect: 'allow' as const,
            })),
          );
        }
      }

      const ownerRole = roleIds.get('owner');
      if (ownerRole) {
        await tx.insert(schema.memberRoles).values({ hubId, userId: ownerId, roleId: ownerRole });
      }

      for (const member of hub.members) {
        const memberId = userIds.get(member.key);
        if (!memberId) continue;
        await tx.insert(schema.hubMembers).values({ hubId, userId: memberId });
        const roleId = roleIds.get(member.role);
        if (roleId) {
          await tx.insert(schema.memberRoles).values({ hubId, userId: memberId, roleId });
        }
      }

      const [textCategory] = await tx
        .insert(schema.categories)
        .values({ hubId, name: 'Text rooms', sortIndex: 0 })
        .returning({ id: schema.categories.id });
      const [voiceCategory] = await tx
        .insert(schema.categories)
        .values({ hubId, name: 'Voice rooms', sortIndex: 1 })
        .returning({ id: schema.categories.id });

      const roomSpecs =
        hub.slug === 'study-circle'
          ? [
              { name: 'start-here', kind: 'text' as const, topic: 'Read this first' },
              { name: 'general', kind: 'text' as const, topic: 'Say hello' },
              { name: 'questions', kind: 'text' as const, topic: 'Ask anything' },
              { name: 'resources', kind: 'text' as const, topic: 'Shared study material' },
              { name: 'moderators', kind: 'text' as const, topic: 'Private staff room' },
              { name: 'Quiet study', kind: 'voice' as const, topic: 'Focus together' },
              { name: 'Group discussion', kind: 'voice' as const, topic: 'Talk it through' },
            ]
          : hub.slug === 'code-forge'
            ? [
                { name: 'general', kind: 'text' as const, topic: 'What are you building?' },
                { name: 'frontend', kind: 'text' as const, topic: 'UI, accessibility, performance' },
                { name: 'backend', kind: 'text' as const, topic: 'APIs and data' },
                { name: 'help', kind: 'text' as const, topic: 'Ask for a second pair of eyes' },
                { name: 'Pair programming', kind: 'voice' as const, topic: 'Share a screen' },
                { name: 'Debug lounge', kind: 'voice' as const, topic: 'Talk through the bug' },
              ]
            : [
                { name: 'lounge', kind: 'text' as const, topic: 'Hang out' },
                { name: 'events', kind: 'text' as const, topic: 'Plan the next session' },
                { name: 'Squad voice', kind: 'voice' as const, topic: 'Jump in' },
                { name: 'Casual hangout', kind: 'voice' as const, topic: 'No agenda' },
              ];

      let index = 0;
      const roomIds = new Map<string, string>();
      for (const spec of roomSpecs) {
        const [room] = await tx
          .insert(schema.rooms)
          .values({
            hubId,
            categoryId: spec.kind === 'text' ? textCategory?.id ?? null : voiceCategory?.id ?? null,
            kind: spec.kind,
            name: spec.name,
            topic: spec.topic,
            sortIndex: index,
          })
          .returning({ id: schema.rooms.id });
        if (room) roomIds.set(spec.name, room.id);
        index += 1;
      }

      const moderatorsRoom = roomIds.get('moderators');
      const memberRole = roleIds.get('member');
      if (moderatorsRoom && memberRole) {
        await tx.insert(schema.roomPermissionOverrides).values({
          roomId: moderatorsRoom,
          subjectType: 'role',
          subjectId: memberRole,
          permissionKey: 'room.view',
          effect: 'deny',
        });
      }
    });
  } finally {
    await pool.end();
  }
}

async function seedInvites(hubId: string, creatorId: string) {
  const pool = createPool();
  const db = drizzle(pool, { schema });
  try {
    const validCode = 'astrivo-study-valid';
    const [existing] = await db
      .select({ id: schema.invites.id })
      .from(schema.invites)
      .where(eq(schema.invites.hubId, hubId))
      .limit(1);
    if (existing) return;

    const now = Date.now();
    await db.insert(schema.invites).values([
      {
        hubId,
        creatorId,
        tokenHash: hashToken(validCode),
        expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000),
        maxUses: 10,
      },
      {
        hubId,
        creatorId,
        tokenHash: hashToken('astrivo-study-expired'),
        expiresAt: new Date(now - 24 * 60 * 60 * 1000),
        maxUses: 10,
      },
      {
        hubId,
        creatorId,
        tokenHash: hashToken('astrivo-study-revoked'),
        expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000),
        maxUses: 10,
        revokedAt: new Date(now - 60 * 60 * 1000),
      },
    ]);
    console.log('[seed] Invites: astrivo-study-valid, astrivo-study-expired, astrivo-study-revoked');
  } finally {
    await pool.end();
  }
}

async function seedMessages(hubId: string, userIds: Map<string, string>) {
  const pool = createPool();
  const db = drizzle(pool, { schema });
  try {
    const [general] = await db
      .select({ id: schema.rooms.id })
      .from(schema.rooms)
      .where(and(eq(schema.rooms.hubId, hubId), eq(schema.rooms.name, 'general')))
      .limit(1);
    if (!general) return;

    const [existing] = await db
      .select({ id: schema.messages.id })
      .from(schema.messages)
      .where(eq(schema.messages.roomId, general.id))
      .limit(1);
    if (existing) return;

    const alex = userIds.get('alex')!;
    const mira = userIds.get('mira')!;
    const devon = userIds.get('devon')!;

    const fixtures = [
      {
        author: devon,
        nonce: '00000000-0000-4000-8000-000000000001',
        body: 'Welcome to Code Forge. Share what you are working on this week.',
      },
      {
        author: mira,
        nonce: '00000000-0000-4000-8000-000000000002',
        body: 'I am tightening up keyboard navigation in our settings screens. Focus rings are the easy part; focus *order* is where it gets interesting.',
      },
      {
        author: alex,
        nonce: '00000000-0000-4000-8000-000000000003',
        body: 'Has anyone tried optimistic UI without lying about delivery state? Persist first, show pending, ack after the database commit.',
      },
    ];

    const ids: string[] = [];
    for (const fixture of fixtures) {
      const [row] = await db
        .insert(schema.messages)
        .values({
          roomId: general.id,
          authorId: fixture.author,
          clientNonce: fixture.nonce,
          body: fixture.body,
        })
        .onConflictDoNothing()
        .returning({ id: schema.messages.id });
      if (row) ids.push(row.id);
    }

    if (ids.length === 3) {
      await db.insert(schema.messages).values({
        roomId: general.id,
        authorId: mira,
        clientNonce: '00000000-0000-4000-8000-000000000004',
        body: 'Agreed. “Sending…” until the server confirms is the honest pattern.',
        replyToId: ids[2]!,
      });
      await db.insert(schema.messageReactions).values([
        { messageId: ids[1]!, userId: alex, reactionKey: '🎯' },
        { messageId: ids[1]!, userId: devon, reactionKey: '🎯' },
        { messageId: ids[2]!, userId: mira, reactionKey: '✅' },
      ]);
    }

    console.log('[seed] Added sample messages and reactions to Code Forge #general');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('[seed] failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
