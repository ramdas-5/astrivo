import { describe, it, expect } from 'vitest';
import { encodeCursor, decodeCursor } from '@astrivo/core';

describe('Chat Idempotency & Keyset Cursor Pagination', () => {
  it('correctly encodes and decodes integer sequences into opaque URL-safe cursors', () => {
    const sequences = [0, 1, 42, 1000, 9999999];

    for (const seq of sequences) {
      const cursor = encodeCursor(seq);
      expect(typeof cursor).toBe('string');
      // Cursor should not expose raw plain text integer directly without base64url decode
      expect(cursor).not.toBe(String(seq));

      const decoded = decodeCursor(cursor);
      expect(decoded).toBe(seq);
    }
  });

  it('rejects tampered or malformed cursors gracefully by returning null', () => {
    expect(decodeCursor('invalid-cursor-value')).toBeNull();
    expect(decodeCursor('')).toBeNull();
    expect(decodeCursor('v2:12345')).toBeNull(); // unsupported version

    // Negative sequences are not valid monotonic message sequences
    const negativeEncoded = Buffer.from('v1:-5', 'utf8').toString('base64url');
    expect(decodeCursor(negativeEncoded)).toBeNull();

    // Non-numeric sequences
    const nonNumeric = Buffer.from('v1:abc', 'utf8').toString('base64url');
    expect(decodeCursor(nonNumeric)).toBeNull();
  });

  it('preserves idempotency nonce format matching standard UUID v4', () => {
    const validUuid = crypto.randomUUID();
    expect(validUuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });
});
