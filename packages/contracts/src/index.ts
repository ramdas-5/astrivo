import { z } from 'zod';

/* ────────────────────────────────────────────────────────────────────────────
 * Shared primitives
 * ──────────────────────────────────────────────────────────────────────────── */

export const uuidSchema = z.string().uuid();

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(32, 'Username must be 32 characters or fewer.')
  .regex(
    /^[a-zA-Z0-9_](?:[a-zA-Z0-9_.-]*[a-zA-Z0-9_])?$/,
    'Use letters, numbers, underscores, dots or hyphens; start and end with a letter, number or underscore.',
  );

export const emailSchema = z
  .string()
  .trim()
  .min(3, 'Enter your email address.')
  .max(254, 'Email address is too long.')
  .email('Enter a valid email address.');

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(200, 'Password is too long.');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a display name.')
  .max(60, 'Display name must be 60 characters or fewer.');

export const messageBodySchema = z
  .string()
  .min(1, 'Write a message first.')
  .max(4000, 'Messages are limited to 4000 characters.');

export const paginationSchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/* ────────────────────────────────────────────────────────────────────────────
 * Auth & account
 * ──────────────────────────────────────────────────────────────────────────── */

export const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  displayName: displayNameSchema,
  password: passwordSchema,
});

/** Sign-in accepts either the account email or the username. */
export const loginIdentifierSchema = z
  .string()
  .trim()
  .min(3, 'Enter your email or username.')
  .max(254, 'That login is too long.')
  .superRefine((value, ctx) => {
    const valid = value.includes('@')
      ? emailSchema.safeParse(value).success
      : usernameSchema.safeParse(value).success;
    if (!valid) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter a valid email address or username.',
      });
    }
  });

export const loginSchema = z.object({
  /** Email or username. The field keeps its original name for API compatibility. */
  email: loginIdentifierSchema,
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const updateProfileSchema = z.object({
  displayName: displayNameSchema.optional(),
  bio: z.string().trim().max(280, 'Bio must be 280 characters or fewer.').optional(),
  pronouns: z.string().trim().max(40).optional(),
  location: z.string().trim().max(80).optional(),
  links: z.array(z.string().url('Enter a valid URL.').max(300)).max(4).optional(),
});

export const updatePreferencesSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  reducedMotion: z.boolean().optional(),
  messageDensity: z.enum(['comfortable', 'compact']).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: passwordSchema,
});

/* ────────────────────────────────────────────────────────────────────────────
 * Hubs, rooms, invites, members
 * ──────────────────────────────────────────────────────────────────────────── */

export const hubVisibilitySchema = z.enum(['private', 'public']);
export type HubVisibility = z.infer<typeof hubVisibilitySchema>;

export const createHubSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Hub name must be at least 2 characters.')
    .max(60, 'Hub name must be 60 characters or fewer.'),
  description: z.string().trim().max(280, 'Description must be 280 characters or fewer.').optional(),
  visibility: hubVisibilitySchema.default('private'),
});

/** Optional search term for discovery (Hubs by name, people by username/display name). */
export const searchQuerySchema = z
  .string()
  .trim()
  .max(80, 'Search terms must be 80 characters or fewer.')
  .optional();

export const searchScopeSchema = z.enum(['all', 'hubs', 'users']).default('all');
export type SearchScope = z.infer<typeof searchScopeSchema>;

export const updateHubSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(280).nullable().optional(),
  visibility: hubVisibilitySchema.optional(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Name the category.').max(40),
});

export const createRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name the room.')
    .max(48, 'Room names must be 48 characters or fewer.')
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9 _-]*$/, 'Use letters, numbers, spaces, hyphens or underscores.'),
  kind: z.enum(['text', 'voice']),
  categoryId: uuidSchema.nullable().optional(),
  topic: z.string().trim().max(160).optional(),
});

export const updateRoomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(48)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9 _-]*$/)
    .optional(),
  topic: z.string().trim().max(160).nullable().optional(),
  categoryId: uuidSchema.nullable().optional(),
  sortIndex: z.number().int().min(0).max(9999).optional(),
});

export const createInviteSchema = z.object({
  maxUses: z.number().int().min(1).max(100).default(10),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

/* ────────────────────────────────────────────────────────────────────────────
 * Roles
 * ──────────────────────────────────────────────────────────────────────────── */

export const permissionNameSchema = z.string().min(1).max(64);

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Name the role.').max(32),
  permissions: z.array(permissionNameSchema).max(100),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(32).optional(),
  permissions: z.array(permissionNameSchema).max(100).optional(),
});

export const assignRolesSchema = z.object({
  roleIds: z.array(uuidSchema).min(1).max(10),
});

/* ────────────────────────────────────────────────────────────────────────────
 * Messaging
 * ──────────────────────────────────────────────────────────────────────────── */

export const clientNonceSchema = z.string().uuid();

export const createMessageSchema = z.object({
  clientNonce: clientNonceSchema,
  body: messageBodySchema,
});

export const editMessageSchema = z.object({
  body: messageBodySchema,
});

/* ────────────────────────────────────────────────────────────────────────────
 * Voice / media
 * ──────────────────────────────────────────────────────────────────────────── */

export const mediaTokenSchema = z.object({
  roomId: uuidSchema,
  publishMicrophone: z.boolean().default(true),
  publishCamera: z.boolean().default(false),
  publishScreen: z.boolean().default(false),
});

/* ────────────────────────────────────────────────────────────────────────────
 * Realtime protocol
 * ──────────────────────────────────────────────────────────────────────────── */

export const clientEnvelopeSchema = z.object({
  v: z.literal(1),
  event: z.string().min(1).max(64),
  requestId: z.string().min(1).max(64),
  occurredAt: z.string().max(40).optional(),
  payload: z.unknown(),
});

export const socketCommandSchema = z.discriminatedUnion('event', [
  z.object({ event: z.literal('room:subscribe'), payload: z.object({ roomId: uuidSchema }) }),
  z.object({ event: z.literal('room:unsubscribe'), payload: z.object({ roomId: uuidSchema }) }),
  z.object({
    event: z.literal('message:create'),
    payload: z.object({
      roomId: uuidSchema,
      clientNonce: clientNonceSchema,
      body: messageBodySchema,
    }),
  }),
  z.object({
    event: z.literal('message:edit'),
    payload: z.object({ messageId: uuidSchema, body: messageBodySchema }),
  }),
  z.object({
    event: z.literal('message:delete'),
    payload: z.object({ messageId: uuidSchema }),
  }),
  z.object({
    event: z.literal('typing:set'),
    payload: z.object({ roomId: uuidSchema, active: z.boolean() }),
  }),
  z.object({
    event: z.literal('read:update'),
    payload: z.object({ roomId: uuidSchema, messageSeq: z.number().int().min(0) }),
  }),
]);

export type SocketCommand = z.infer<typeof socketCommandSchema>;

export const SERVER_EVENTS = [
  'message:created',
  'message:updated',
  'message:deleted',
  'typing:changed',
  'read:updated',
  'room:updated',
  'member:updated',
  'permission:invalidated',
  'subscription:revoked',
  'realtime:warning',
] as const;

export type ServerEventName = (typeof SERVER_EVENTS)[number];

/* ────────────────────────────────────────────────────────────────────────────
 * DTOs shared with the client
 * ──────────────────────────────────────────────────────────────────────────── */

export interface AuthorDto {
  id: string;
  username: string;
  displayName: string;
  color: string;
}

export interface MessageDto {
  id: string;
  seq: number;
  roomId: string;
  author: AuthorDto;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
}

export interface HubSummaryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconKey: string;
  visibility: HubVisibility;
  memberCount: number;
  isOwner: boolean;
  roleName: string | null;
}

export interface HubDirectoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconKey: string;
  visibility: HubVisibility;
  memberCount: number;
  isMember: boolean;
  isOwner: boolean;
}

export interface UserSummaryDto {
  id: string;
  username: string;
  displayName: string;
  color: string;
  bio: string | null;
}

export interface PublicProfileDto extends UserSummaryDto {
  pronouns: string | null;
  location: string | null;
  links: string[];
  joinedAt: string;
}

export interface SearchResultsDto {
  query: string;
  scope: SearchScope;
  hubs: HubDirectoryDto[];
  users: UserSummaryDto[];
}

export interface JoinHubResultDto {
  hubId: string;
  hubName: string;
  alreadyMember: boolean;
}

export interface RoomDto {
  id: string;
  hubId: string;
  categoryId: string | null;
  kind: 'text' | 'voice';
  name: string;
  topic: string | null;
  sortIndex: number;
  unreadCount?: number;
  lastMessageAt?: string | null;
}

export interface CategoryDto {
  id: string;
  name: string;
  sortIndex: number;
  rooms: RoomDto[];
}

export interface VoiceParticipantDto {
  userId: string;
  displayName: string;
  username: string;
  color: string;
  joinedAt: string;
}

export interface MemberDto {
  userId: string;
  username: string;
  displayName: string;
  color: string;
  roleName: string;
  roleId: string;
  rolePriority: number;
  joinedAt: string;
  isOwner: boolean;
}

export interface InviteDto {
  id: string;
  createdAt: string;
  expiresAt: string;
  maxUses: number;
  usedCount: number;
  revokedAt: string | null;
  createdByName: string;
}

export interface MeDto {
  id: string;
  email: string;
  username: string;
  displayName: string;
  color: string;
  bio: string | null;
  pronouns: string | null;
  location: string | null;
  links: string[];
  preferences: {
    theme: 'dark' | 'light' | 'system';
    reducedMotion: boolean;
    messageDensity: 'comfortable' | 'compact';
  };
}

export interface MediaGrantDto {
  url: string;
  token: string;
  roomName: string;
  expiresAt: string;
  grants: {
    microphone: boolean;
    camera: boolean;
    screen: boolean;
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * API envelopes & error model
 * ──────────────────────────────────────────────────────────────────────────── */

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'MEDIA_NOT_CONFIGURED',
  'SERVICE_UNAVAILABLE',
  'INTERNAL',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiSuccess<T> {
  data: T;
  meta: { requestId: string };
}

export interface ApiFailure {
  error: {
    code: ErrorCode;
    message: string;
    requestId: string;
    details: Record<string, string[]> | null;
  };
}

export const DEFAULT_COLORS = [
  '#D4B08F',
  '#B5E2BC',
  '#FFD09A',
  '#FFB4A3',
  '#C9B8F0',
  '#9FD3E8',
  '#E8B4C8',
  '#C7D89A',
] as const;

export function colorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return DEFAULT_COLORS[hash % DEFAULT_COLORS.length] ?? DEFAULT_COLORS[0];
}
