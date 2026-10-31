import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  hashToken,
  hashIp,
  safeEqual,
} from '@astrivo/security';

describe('Authentication & Cryptographic Security', () => {
  it('hashes passwords with scrypt and verifies valid passwords', async () => {
    const password = 'SuperSecretPassword!2026';
    const hash = await hashPassword(password);

    expect(hash).toMatch(/^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);

    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  it('rejects incorrect passwords cleanly', async () => {
    const password = 'CorrectPassword_Astrivo';
    const hash = await hashPassword(password);

    const wrongPassword = 'WrongPassword_Astrivo';
    const isValid = await verifyPassword(wrongPassword, hash);
    expect(isValid).toBe(false);
  });

  it('rejects malformed hashes safely without throwing unhandled errors', async () => {
    expect(await verifyPassword('password', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('password', 'scrypt$bad$parameters$here')).toBe(false);
    expect(await verifyPassword('password', '')).toBe(false);
  });

  it('generates high-entropy tokens and produces consistent sha256 hashes', () => {
    const token1 = generateToken(32);
    const token2 = generateToken(32);

    expect(token1).not.toBe(token2);
    expect(token1.length).toBeGreaterThanOrEqual(40);

    const hash1a = hashToken(token1);
    const hash1b = hashToken(token1);
    const hash2 = hashToken(token2);

    expect(hash1a).toBe(hash1b);
    expect(hash1a).not.toBe(hash2);
    expect(hash1a.length).toBe(64); // SHA-256 hex string length
  });

  it('anonymizes IP addresses for privacy preservation', () => {
    const ip = '192.168.1.100';
    const salt = 'astrivo-secret-salt-2026';

    const anonymized1 = hashIp(ip, salt);
    const anonymized2 = hashIp(ip, salt);
    const differentIp = hashIp('192.168.1.101', salt);

    expect(anonymized1).toBe(anonymized2);
    expect(anonymized1).not.toBe(differentIp);
    expect(anonymized1).not.toContain('192.168');
  });

  it('performs timing-safe string equality comparisons', () => {
    expect(safeEqual('secret-token-12345', 'secret-token-12345')).toBe(true);
    expect(safeEqual('secret-token-12345', 'secret-token-wrong')).toBe(false);
    expect(safeEqual('short', 'longer-string')).toBe(false);
  });
});
