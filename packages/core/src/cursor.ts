/**
 * Opaque, URL-safe keyset cursors. Cursors encode only an ordering sequence,
 * never authorisation material and never a raw row identifier.
 */
export function encodeCursor(seq: number): string {
  return Buffer.from(`v1:${seq}`, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): number | null {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const [version, value] = raw.split(':');
    if (version !== 'v1' || !value) return null;
    const seq = Number(value);
    return Number.isSafeInteger(seq) && seq >= 0 ? seq : null;
  } catch {
    return null;
  }
}
