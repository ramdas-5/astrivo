import { describe, it, expect } from 'vitest';
import {
  usernameSchema,
  emailSchema,
  passwordSchema,
  createHubSchema,
  createRoomSchema,
  createInviteSchema,
  createMessageSchema,
  createReportSchema,
  reactionSchema,
  clientNonceSchema,
  loginIdentifierSchema,
  loginSchema,
} from '@astrivo/contracts';

describe('Contracts & Schema Validation', () => {
  describe('usernameSchema', () => {
    it('accepts valid usernames', () => {
      expect(usernameSchema.safeParse('alex').success).toBe(true);
      expect(usernameSchema.safeParse('john_doe').success).toBe(true);
      expect(usernameSchema.safeParse('user.name-123').success).toBe(true);
    });

    it('rejects too short or too long usernames', () => {
      expect(usernameSchema.safeParse('al').success).toBe(false);
      expect(usernameSchema.safeParse('a'.repeat(33)).success).toBe(false);
    });

    it('rejects invalid characters and leading/trailing separators', () => {
      expect(usernameSchema.safeParse('-invalid').success).toBe(false);
      expect(usernameSchema.safeParse('.invalid').success).toBe(false);
      expect(usernameSchema.safeParse('invalid-').success).toBe(false);
      expect(usernameSchema.safeParse('invalid name').success).toBe(false);
      expect(usernameSchema.safeParse('invalid@name').success).toBe(false);
    });
  });

  describe('emailSchema & passwordSchema', () => {
    it('validates email addresses properly', () => {
      expect(emailSchema.safeParse('test@astrivo.local').success).toBe(true);
      expect(emailSchema.safeParse('invalid-email').success).toBe(false);
      expect(emailSchema.safeParse('   ').success).toBe(false);
    });

    it('enforces minimum 10 characters for passwords', () => {
      expect(passwordSchema.safeParse('short').success).toBe(false);
      expect(passwordSchema.safeParse('123456789').success).toBe(false);
      expect(passwordSchema.safeParse('correct-horse-battery-staple').success).toBe(true);
    });
  });

  describe('loginSchema', () => {
    it('accepts an email address or a username as the login identifier', () => {
      expect(loginIdentifierSchema.safeParse('alex@demo.astrivo.invalid').success).toBe(true);
      expect(loginIdentifierSchema.safeParse('alex-demo').success).toBe(true);
      expect(loginIdentifierSchema.safeParse('  Alex_Demo  ').success).toBe(true);
    });

    it('rejects values that are neither a valid email nor a valid username', () => {
      expect(loginIdentifierSchema.safeParse('ab').success).toBe(false);
      expect(loginIdentifierSchema.safeParse('invalid name').success).toBe(false);
      expect(loginIdentifierSchema.safeParse('broken@').success).toBe(false);
      expect(loginIdentifierSchema.safeParse('@broken').success).toBe(false);
    });

    it('still requires a password', () => {
      expect(loginSchema.safeParse({ email: 'alex-demo', password: '' }).success).toBe(false);
      expect(loginSchema.safeParse({ email: 'alex-demo', password: 'secret-pass' }).success).toBe(
        true,
      );
    });
  });

  describe('createHubSchema & createRoomSchema', () => {
    it('validates hub creation parameters', () => {
      expect(
        createHubSchema.safeParse({
          name: 'General Discussion',
          description: 'A cozy corner for talks',
          visibility: 'private',
        }).success,
      ).toBe(true);

      // Name too short
      expect(
        createHubSchema.safeParse({
          name: 'A',
        }).success,
      ).toBe(false);
    });

    it('validates room creation parameters', () => {
      expect(
        createRoomSchema.safeParse({
          name: 'lobby',
          kind: 'text',
          topic: 'Welcome to Astrivo',
        }).success,
      ).toBe(true);

      expect(
        createRoomSchema.safeParse({
          name: 'General Voice',
          kind: 'voice',
        }).success,
      ).toBe(true);

      // Invalid kind
      expect(
        createRoomSchema.safeParse({
          name: 'lobby',
          kind: 'invalid-kind',
        }).success,
      ).toBe(false);
    });
  });

  describe('createMessageSchema & clientNonceSchema', () => {
    it('validates client nonce and message bodies', () => {
      const validNonce = '123e4567-e89b-12d3-a456-426614174000';
      expect(clientNonceSchema.safeParse(validNonce).success).toBe(true);
      expect(clientNonceSchema.safeParse('not-a-uuid').success).toBe(false);

      expect(
        createMessageSchema.safeParse({
          clientNonce: validNonce,
          body: 'Hello world!',
        }).success,
      ).toBe(true);

      // Empty body
      expect(
        createMessageSchema.safeParse({
          clientNonce: validNonce,
          body: '',
        }).success,
      ).toBe(false);

      // Body over 4000 chars
      expect(
        createMessageSchema.safeParse({
          clientNonce: validNonce,
          body: 'x'.repeat(4001),
        }).success,
      ).toBe(false);
    });
  });

  describe('createInviteSchema', () => {
    it('enforces usage and expiry boundaries', () => {
      expect(createInviteSchema.safeParse({ maxUses: 10, expiresInDays: 7 }).success).toBe(true);
      expect(createInviteSchema.safeParse({ maxUses: 0 }).success).toBe(false);
      expect(createInviteSchema.safeParse({ maxUses: 101 }).success).toBe(false);
      expect(createInviteSchema.safeParse({ expiresInDays: 31 }).success).toBe(false);
    });
  });

  describe('createReportSchema & reactionSchema', () => {
    it('validates report targets and reasons', () => {
      const validTarget = '123e4567-e89b-12d3-a456-426614174000';
      const validHub = '223e4567-e89b-12d3-a456-426614174000';
      expect(
        createReportSchema.safeParse({
          hubId: validHub,
          targetType: 'message',
          targetId: validTarget,
          reason: 'spam',
          details: 'Repeated promotional links',
        }).success,
      ).toBe(true);

      expect(
        createReportSchema.safeParse({
          hubId: validHub,
          targetType: 'invalid',
          targetId: validTarget,
          reason: 'spam',
        }).success,
      ).toBe(false);
    });

    it('validates reaction toggle', () => {
      expect(reactionSchema.safeParse({ key: 'heart', enabled: true }).success).toBe(true);
      expect(reactionSchema.safeParse({ key: '', enabled: true }).success).toBe(false);
    });
  });
});
