import { describe, expect, it } from 'vitest';
import {
  createConversationMessageSchema,
  createMessageSchema,
  isAllowedAttachmentMime,
  sendFriendRequestSchema,
  ATTACHMENT_MAX_PER_MESSAGE,
} from '@astrivo/contracts';
import {
  inspectAttachmentContent,
  normalizeAttachmentIds,
  sanitizeAttachmentFilename,
} from '@astrivo/core';
import {
  friendshipPairKey,
  friendshipStatusForViewer,
} from '@astrivo/core';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const GIF_MAGIC = Buffer.from('GIF89a', 'ascii');
const PDF_MAGIC = Buffer.from('%PDF-1.7', 'ascii');
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

describe('Friend request and friendship helpers', () => {
  it('builds the same canonical pair key regardless of who searches whom', () => {
    expect(friendshipPairKey('user-b', 'user-a')).toBe('user-a:user-b');
    expect(friendshipPairKey('user-a', 'user-b')).toBe('user-a:user-b');
    expect(friendshipPairKey('same', 'same')).toBe('same:same');
  });

  it('maps friendship rows to viewer-scoped statuses', () => {
    const accepted = { requesterId: 'alex', recipientId: 'mira', status: 'accepted' as const };
    expect(friendshipStatusForViewer(accepted, 'alex')).toBe('friends');
    expect(friendshipStatusForViewer(accepted, 'mira')).toBe('friends');

    const pending = { requesterId: 'alex', recipientId: 'mira', status: 'pending' as const };
    expect(friendshipStatusForViewer(pending, 'alex')).toBe('outgoing');
    expect(friendshipStatusForViewer(pending, 'mira')).toBe('incoming');

    const declined = { requesterId: 'alex', recipientId: 'mira', status: 'declined' as const };
    expect(friendshipStatusForViewer(declined, 'alex')).toBe('none');
    expect(friendshipStatusForViewer(declined, 'mira')).toBe('none');
    expect(friendshipStatusForViewer(null, 'alex')).toBe('none');
  });
});

describe('Attachment upload validation', () => {
  it('accepts whitelisted images and documents with matching magic bytes', () => {
    expect(inspectAttachmentContent(PNG_MAGIC, 'image/png', 'photo.png')).toBe('image/png');
    expect(inspectAttachmentContent(JPEG_MAGIC, 'image/jpeg', 'photo.jpg')).toBe('image/jpeg');
    expect(inspectAttachmentContent(GIF_MAGIC, 'image/gif', 'anim.gif')).toBe('image/gif');
    expect(
      inspectAttachmentContent(
        Buffer.concat([
          Buffer.from('RIFF', 'ascii'),
          Buffer.from([0, 0, 0, 0]),
          Buffer.from('WEBP', 'ascii'),
          Buffer.from([0]),
        ]),
        'image/webp',
        'photo.webp',
      ),
    ).toBe('image/webp');
    expect(inspectAttachmentContent(PDF_MAGIC, 'application/pdf', 'notes.pdf')).toBe(
      'application/pdf',
    );
    expect(inspectAttachmentContent(ZIP_MAGIC, 'application/zip', 'bundle.zip')).toBe(
      'application/zip',
    );
  });

  it('accepts UTF-8 text and CSV files but rejects binary data pretending to be text', () => {
    expect(inspectAttachmentContent(Buffer.from('hello world\n', 'utf8'), 'text/plain', 'a.txt')).toBe(
      'text/plain',
    );
    expect(
      inspectAttachmentContent(Buffer.from('a,b\n1,2\n', 'utf8'), 'text/csv', 'sheet.csv'),
    ).toBe('text/csv');
    expect(() =>
      inspectAttachmentContent(Buffer.from([0x00, 0x01, 0x02]), 'text/plain', 'bad.txt'),
    ).toThrow();
  });

  it('rejects active content, unsupported MIME types and mismatched bytes', () => {
    expect(() =>
      inspectAttachmentContent(Buffer.from('<html><script>alert(1)</script></html>'), 'text/html', 'x.html'),
    ).toThrow();
    expect(() =>
      inspectAttachmentContent(Buffer.from('<svg onload="alert(1)"></svg>'), 'image/svg+xml', 'x.svg'),
    ).toThrow();
    expect(() =>
      inspectAttachmentContent(Buffer.from('MZ fake executable'), 'application/octet-stream', 'x.exe'),
    ).toThrow();
    expect(() => inspectAttachmentContent(PNG_MAGIC, 'image/jpeg', 'lies.jpg')).toThrow();
    expect(() => inspectAttachmentContent(Buffer.alloc(0), 'image/png', 'empty.png')).toThrow();
    expect(isAllowedAttachmentMime('text/html')).toBe(false);
    expect(isAllowedAttachmentMime('image/png')).toBe(true);
  });

  it('sanitizes filenames and enforces the per-message attachment count', () => {
    expect(sanitizeAttachmentFilename('C:\\Users\\demo\\photo.png')).toBe('photo.png');
    expect(sanitizeAttachmentFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeAttachmentFilename('..')).toBe('attachment');
    expect(sanitizeAttachmentFilename('bad\u0000name.txt')).toBe('badname.txt');

    const id = '11111111-1111-4111-8111-111111111111';
    expect(normalizeAttachmentIds([id, id])).toEqual([id]);
    expect(normalizeAttachmentIds([])).toEqual([]);
    expect(() => normalizeAttachmentIds(['not-a-uuid'])).toThrow();
    expect(() =>
      normalizeAttachmentIds(
        Array.from({ length: ATTACHMENT_MAX_PER_MESSAGE + 1 }, (_, index) =>
          `11111111-1111-4111-8111-${String(index + 1).padStart(12, '0')}`,
        ),
      ),
    ).toThrow();
  });
});

describe('Social message contracts', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const nonce = '22222222-2222-4222-8222-222222222222';

  it('allows attachment-only messages but rejects empty ones', () => {
    expect(
      createMessageSchema.safeParse({ clientNonce: nonce, body: '', attachmentIds: [id] }).success,
    ).toBe(true);
    expect(createMessageSchema.safeParse({ clientNonce: nonce, body: 'hello' }).success).toBe(true);
    expect(createMessageSchema.safeParse({ clientNonce: nonce, body: '   ' }).success).toBe(false);
    expect(
      createConversationMessageSchema.safeParse({ clientNonce: nonce, body: '', attachmentIds: [id] })
        .success,
    ).toBe(true);
    expect(
      createConversationMessageSchema.safeParse({ clientNonce: nonce, body: '' }).success,
    ).toBe(false);
  });

  it('validates friend-request usernames using the shared username rules', () => {
    expect(sendFriendRequestSchema.safeParse({ username: 'mira-demo' }).success).toBe(true);
    expect(sendFriendRequestSchema.safeParse({ username: 'x' }).success).toBe(false);
    expect(sendFriendRequestSchema.safeParse({ username: 'bad user' }).success).toBe(false);
  });
});
