import { desc } from 'drizzle-orm';
import { isDevEmailMode } from '@astrivo/core';
import { emailOutbox } from '@astrivo/database';
import { db, defineRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Development-only outbox for verification and password reset links.
 * Disabled outside EMAIL_DEV_MODE; never exposes SMTP credentials.
 */
export const GET = defineRoute(async () => {
  if (!isDevEmailMode()) {
    return { enabled: false, messages: [] };
  }
  const rows = await db()
    .select({
      id: emailOutbox.id,
      toEmail: emailOutbox.toEmail,
      subject: emailOutbox.subject,
      bodyText: emailOutbox.bodyText,
      status: emailOutbox.status,
      createdAt: emailOutbox.createdAt,
    })
    .from(emailOutbox)
    .orderBy(desc(emailOutbox.createdAt))
    .limit(20);

  return {
    enabled: true,
    messages: rows.map((row) => ({
      id: row.id,
      toEmail: row.toEmail,
      subject: row.subject,
      bodyText: row.bodyText,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    })),
  };
});
