import { ATTACHMENT_MAX_BYTES } from '@astrivo/contracts';
import { uploadAttachment } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit } from '@/lib/http';
import { AppError } from '@astrivo/core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`attachment-upload:${user.id}`, 30, 60_000);

  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(contentLength) && contentLength > ATTACHMENT_MAX_BYTES + 64 * 1024) {
    throw new AppError(
      'PAYLOAD_TOO_LARGE',
      `Files are limited to ${Math.floor(ATTACHMENT_MAX_BYTES / (1024 * 1024))} MB.`,
      413,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Choose a file to upload.', 400);
  }

  const entries = form.getAll('file');
  if (entries.length !== 1) {
    throw new AppError('VALIDATION_ERROR', 'Choose one file to upload.', 400);
  }
  const file = entries[0];
  if (!(file instanceof File)) {
    throw new AppError('VALIDATION_ERROR', 'Choose a file to upload.', 400);
  }
  if (file.size > ATTACHMENT_MAX_BYTES) {
    throw new AppError(
      'PAYLOAD_TOO_LARGE',
      `Files are limited to ${Math.floor(ATTACHMENT_MAX_BYTES / (1024 * 1024))} MB.`,
      413,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const attachment = await uploadAttachment(db(), user.id, {
    buffer,
    filename: file.name,
    mimeType: file.type,
  });
  return { attachment };
});
