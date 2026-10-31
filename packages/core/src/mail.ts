import { eq } from 'drizzle-orm';
import { emailOutbox, type Database } from '@astrivo/database';
import { isDevEmailMode, isProduction } from './env';
import { logger } from './logger';

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

export interface EmailResult {
  id: string;
  delivered: boolean;
  /** Present only in development outbox mode so setup can be completed locally. */
  devPreview: boolean;
}

/**
 * Durable email outbox.
 *
 * - In development (EMAIL_DEV_MODE=true) messages stay pending and are readable
 *   at /dev/mailbox. Nothing is auto-verified.
 * - With SMTP_URL configured the message is sent and marked sent/failed.
 * - Otherwise the message is marked failed with an explicit reason; no fake
 *   "check your inbox" success is reported.
 */
export async function queueEmail(db: Database, email: OutgoingEmail): Promise<EmailResult> {
  const [row] = await db
    .insert(emailOutbox)
    .values({
      toEmail: email.to,
      subject: email.subject,
      bodyText: email.text,
      status: 'pending',
    })
    .returning({ id: emailOutbox.id });

  if (!row) throw new Error('Failed to queue email');

  if (isDevEmailMode()) {
    return { id: row.id, delivered: false, devPreview: true };
  }

  const smtpUrl = process.env.SMTP_URL?.trim();
  if (!smtpUrl) {
    await db
      .update(emailOutbox)
      .set({ status: 'failed', error: 'No SMTP transport configured' })
      .where(eq(emailOutbox.id, row.id));
    if (isProduction()) {
      logger.error('email.transport_missing', { emailId: row.id });
    }
    return { id: row.id, delivered: false, devPreview: false };
  }

  try {
    const nodemailer = await import('nodemailer');
    const transport = nodemailer.createTransport(smtpUrl);
    await transport.sendMail({
      from: process.env.EMAIL_FROM ?? 'Astrivo <noreply@astrivo.local>',
      to: email.to,
      subject: email.subject,
      text: email.text,
    });
    await db
      .update(emailOutbox)
      .set({ status: 'sent', sentAt: new Date() })
      .where(eq(emailOutbox.id, row.id));
    return { id: row.id, delivered: true, devPreview: false };
  } catch (error) {
    const reason = error instanceof Error ? error.message.slice(0, 300) : 'Unknown transport error';
    await db
      .update(emailOutbox)
      .set({ status: 'failed', error: reason })
      .where(eq(emailOutbox.id, row.id));
    logger.error('email.send_failed', { emailId: row.id, reason });
    return { id: row.id, delivered: false, devPreview: false };
  }
}
