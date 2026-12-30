import { createHash } from 'node:crypto';
import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm';
import {
  attachments,
  conversationMessages,
  messages,
  type Database,
} from '@astrivo/database';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_PER_MESSAGE,
  isAllowedAttachmentMime,
  uuidSchema,
  type AllowedAttachmentMimeType,
  type AttachmentDto,
} from '@astrivo/contracts';
import { notFound, payloadTooLarge, validation } from '../errors';
import { getRoomAccess, requireRoomPermission } from '../access';
import { assertConversationAccess } from './conversation-access';

export interface AttachmentMetadata {
  id: string;
  uploaderId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  messageId: string | null;
  conversationMessageId: string | null;
  createdAt: Date;
}

export function attachmentKind(mimeType: string): 'image' | 'file' {
  return mimeType.startsWith('image/') ? 'image' : 'file';
}

export function attachmentToDto(row: {
  id: string;
  filename: string;
  mimeType: string;
  byteSize: number;
}): AttachmentDto {
  return {
    id: row.id,
    filename: row.filename,
    mimeType: row.mimeType,
    size: Number(row.byteSize),
    kind: attachmentKind(row.mimeType),
    url: `/api/v1/attachments/${row.id}`,
  };
}

export function sanitizeAttachmentFilename(input: string): string {
  const base = input.replace(/\\/g, '/').split('/').pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  if (!cleaned || cleaned === '.' || cleaned === '..') return 'attachment';
  return cleaned;
}

function startsWithBytes(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  return bytes.every((value, index) => buffer[index] === value);
}

function isZipMagic(buffer: Buffer): boolean {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) return false;
  const third = buffer[2];
  const fourth = buffer[3];
  return (
    (third === 0x03 && fourth === 0x04) ||
    (third === 0x05 && fourth === 0x06) ||
    (third === 0x07 && fourth === 0x08)
  );
}

function isWebpMagic(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function isPdfMagic(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function detectBinaryMagic(buffer: Buffer): AllowedAttachmentMimeType | null {
  if (startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png';
  }
  if (startsWithBytes(buffer, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (buffer.length >= 6) {
    const gif = buffer.subarray(0, 6).toString('ascii');
    if (gif === 'GIF87a' || gif === 'GIF89a') return 'image/gif';
  }
  if (isWebpMagic(buffer)) return 'image/webp';
  if (isPdfMagic(buffer)) return 'application/pdf';
  if (isZipMagic(buffer)) return 'application/zip';
  return null;
}

/**
 * Validates an uploaded file against the closed MIME whitelist and its magic
 * bytes. Active content (HTML, SVG, scripts, executables) is never accepted.
 */
export function inspectAttachmentContent(
  buffer: Buffer,
  declaredMime: string | null | undefined,
  filename: string,
): AllowedAttachmentMimeType {
  if (buffer.length === 0) throw validation('The file is empty.');
  const declaredRaw = (declaredMime ?? '').toLowerCase().split(';')[0]?.trim() ?? '';
  if (
    declaredRaw &&
    declaredRaw !== 'application/octet-stream' &&
    declaredRaw !== 'image/jpg' &&
    !isAllowedAttachmentMime(declaredRaw)
  ) {
    throw validation(
      'That file type is not supported. Attach an image, PDF, text/CSV file, or ZIP archive.',
    );
  }

  let detected = detectBinaryMagic(buffer);
  if (!detected) {
    const extension = filename.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
    const textualDeclared = declaredRaw === 'text/plain' || declaredRaw === 'text/csv';
    const textualExtension = ['.txt', '.csv', '.md', '.log'].includes(extension);
    const unspecified = !declaredRaw || declaredRaw === 'application/octet-stream';
    if (textualDeclared || (textualExtension && unspecified)) {
      if (buffer.includes(0x00)) {
        throw validation(
          'That file type is not supported. Attach an image, PDF, text/CSV file, or ZIP archive.',
        );
      }
      try {
        // Reject invalid UTF-8 so binary files cannot masquerade as text.
        new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      } catch {
        throw validation(
          'That file type is not supported. Attach an image, PDF, text/CSV file, or ZIP archive.',
        );
      }
      detected = declaredRaw === 'text/csv' || extension === '.csv' ? 'text/csv' : 'text/plain';
    }
  }

  if (!detected || !(ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(detected)) {
    throw validation(
      'That file type is not supported. Attach an image, PDF, text/CSV file, or ZIP archive.',
    );
  }

  if (declaredRaw && declaredRaw !== 'application/octet-stream') {
    const declared = declaredRaw === 'image/jpg' ? 'image/jpeg' : declaredRaw;
    const detectedIsText = detected === 'text/plain' || detected === 'text/csv';
    if (detectedIsText) {
      if (declared !== 'text/plain' && declared !== 'text/csv') {
        throw validation('The file content does not match its type.');
      }
      detected = declared;
    } else if (declared !== detected) {
      throw validation('The file content does not match its type.');
    }
  }

  return detected;
}

export function normalizeAttachmentIds(ids: string[] | undefined | null): string[] {
  if (!ids || ids.length === 0) return [];
  const unique = [...new Set(ids)];
  if (unique.length > ATTACHMENT_MAX_PER_MESSAGE) {
    throw validation(`You can attach up to ${ATTACHMENT_MAX_PER_MESSAGE} files to one message.`);
  }
  for (const id of unique) {
    if (!uuidSchema.safeParse(id).success) {
      throw validation('One or more attachments are invalid.');
    }
  }
  return unique;
}

export async function uploadAttachment(
  db: Database,
  userId: string,
  input: { buffer: Buffer; filename: string; mimeType: string | null | undefined },
): Promise<AttachmentDto> {
  if (input.buffer.length === 0) throw validation('The file is empty.');
  if (input.buffer.length > ATTACHMENT_MAX_BYTES) {
    throw payloadTooLarge(
      `Files are limited to ${Math.floor(ATTACHMENT_MAX_BYTES / (1024 * 1024))} MB.`,
    );
  }

  const filename = sanitizeAttachmentFilename(input.filename);
  const mimeType = inspectAttachmentContent(input.buffer, input.mimeType, filename);
  const sha256 = createHash('sha256').update(input.buffer).digest('hex');

  const [row] = await db
    .insert(attachments)
    .values({
      uploaderId: userId,
      filename,
      mimeType,
      byteSize: input.buffer.length,
      sha256,
      data: input.buffer,
    })
    .returning({
      id: attachments.id,
      filename: attachments.filename,
      mimeType: attachments.mimeType,
      byteSize: attachments.byteSize,
    });
  if (!row) throw new Error('Failed to store attachment');
  return attachmentToDto(row);
}

async function claimAttachments(
  db: Database,
  input: {
    userId: string;
    ids: string[];
    target: { messageId: string } | { conversationMessageId: string };
  },
): Promise<void> {
  if (input.ids.length === 0) return;

  if ('messageId' in input.target) {
    const rows = await db
      .update(attachments)
      .set({ messageId: input.target.messageId })
      .where(
        and(
          inArray(attachments.id, input.ids),
          eq(attachments.uploaderId, input.userId),
          or(
            eq(attachments.messageId, input.target.messageId),
            and(isNull(attachments.messageId), isNull(attachments.conversationMessageId)),
          ),
        ),
      )
      .returning({ id: attachments.id });
    if (rows.length !== input.ids.length) {
      throw validation('One or more attachments are unavailable or already in use.');
    }
    return;
  }

  const rows = await db
    .update(attachments)
    .set({ conversationMessageId: input.target.conversationMessageId })
    .where(
      and(
        inArray(attachments.id, input.ids),
        eq(attachments.uploaderId, input.userId),
        or(
          eq(attachments.conversationMessageId, input.target.conversationMessageId),
          and(isNull(attachments.messageId), isNull(attachments.conversationMessageId)),
        ),
      ),
    )
    .returning({ id: attachments.id });
  if (rows.length !== input.ids.length) {
    throw validation('One or more attachments are unavailable or already in use.');
  }
}

export async function claimHubMessageAttachments(
  db: Database,
  userId: string,
  ids: string[],
  messageId: string,
): Promise<void> {
  await claimAttachments(db, { userId, ids, target: { messageId } });
}

export async function claimConversationMessageAttachments(
  db: Database,
  userId: string,
  ids: string[],
  conversationMessageId: string,
): Promise<void> {
  await claimAttachments(db, { userId, ids, target: { conversationMessageId } });
}

async function loadAttachmentRows(
  db: Database,
  target: { column: 'message_id' | 'conversation_message_id'; ids: string[] },
): Promise<Map<string, AttachmentDto[]>> {
  const map = new Map<string, AttachmentDto[]>();
  if (target.ids.length === 0) return map;

  const rows =
    target.column === 'message_id'
      ? await db
          .select({
            id: attachments.id,
            messageId: attachments.messageId,
            filename: attachments.filename,
            mimeType: attachments.mimeType,
            byteSize: attachments.byteSize,
          })
          .from(attachments)
          .where(inArray(attachments.messageId, target.ids))
          .orderBy(asc(attachments.createdAt), asc(attachments.id))
      : await db
          .select({
            id: attachments.id,
            conversationMessageId: attachments.conversationMessageId,
            filename: attachments.filename,
            mimeType: attachments.mimeType,
            byteSize: attachments.byteSize,
          })
          .from(attachments)
          .where(inArray(attachments.conversationMessageId, target.ids))
          .orderBy(asc(attachments.createdAt), asc(attachments.id));

  for (const row of rows) {
    const key =
      'messageId' in row
        ? (row.messageId as string | null)
        : (row as { conversationMessageId: string | null }).conversationMessageId;
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(attachmentToDto(row));
    map.set(key, list);
  }
  return map;
}

export async function loadAttachmentsForHubMessages(
  db: Database,
  messageIds: string[],
): Promise<Map<string, AttachmentDto[]>> {
  return loadAttachmentRows(db, { column: 'message_id', ids: [...new Set(messageIds)] });
}

export async function loadAttachmentsForConversationMessages(
  db: Database,
  messageIds: string[],
): Promise<Map<string, AttachmentDto[]>> {
  return loadAttachmentRows(db, {
    column: 'conversation_message_id',
    ids: [...new Set(messageIds)],
  });
}

export interface AttachmentContent {
  id: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  data: Buffer;
}

/**
 * Resolves an attachment only after authorizing the viewer against the Hub
 * room or direct conversation the attachment belongs to. Unlinked uploads are
 * visible only to their uploader.
 */
export async function getAttachmentContent(
  db: Database,
  attachmentId: string,
  viewerId: string,
): Promise<AttachmentContent> {
  if (!uuidSchema.safeParse(attachmentId).success) {
    throw notFound('That attachment could not be found.');
  }

  const [meta] = await db
    .select({
      id: attachments.id,
      uploaderId: attachments.uploaderId,
      filename: attachments.filename,
      mimeType: attachments.mimeType,
      byteSize: attachments.byteSize,
      messageId: attachments.messageId,
      conversationMessageId: attachments.conversationMessageId,
    })
    .from(attachments)
    .where(eq(attachments.id, attachmentId))
    .limit(1);
  if (!meta) throw notFound('That attachment could not be found.');

  if (meta.messageId) {
    const [message] = await db
      .select({ roomId: messages.roomId, deletedAt: messages.deletedAt })
      .from(messages)
      .where(eq(messages.id, meta.messageId))
      .limit(1);
    if (!message || message.deletedAt) throw notFound('That attachment could not be found.');
    const access = await getRoomAccess(db, message.roomId, viewerId);
    requireRoomPermission(access, 'message.read', "You don't have access to this attachment.");
  } else if (meta.conversationMessageId) {
    const [message] = await db
      .select({
        conversationId: conversationMessages.conversationId,
        deletedAt: conversationMessages.deletedAt,
      })
      .from(conversationMessages)
      .where(eq(conversationMessages.id, meta.conversationMessageId))
      .limit(1);
    if (!message || message.deletedAt) {
      throw notFound('That attachment could not be found.');
    }
    await assertConversationAccess(db, message.conversationId, viewerId);
  } else if (meta.uploaderId !== viewerId) {
    throw notFound('That attachment could not be found.');
  }

  const [content] = await db
    .select({ data: attachments.data })
    .from(attachments)
    .where(eq(attachments.id, attachmentId))
    .limit(1);
  if (!content) throw notFound('That attachment could not be found.');

  return {
    id: meta.id,
    filename: meta.filename,
    mimeType: meta.mimeType,
    byteSize: Number(meta.byteSize),
    data: content.data,
  };
}
