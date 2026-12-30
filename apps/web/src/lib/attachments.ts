import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_PER_MESSAGE,
  type AttachmentDto,
} from '@astrivo/contracts';
import { apiFetch } from '@/lib/api-client';

export const ATTACHMENT_SIZE_LABEL = `${Math.floor(ATTACHMENT_MAX_BYTES / (1024 * 1024))} MB`;

export function attachmentTypeLabel(): string {
  return 'Images (PNG, JPEG, WebP, GIF), PDF, text/CSV, or ZIP';
}

export function validateAttachmentFile(file: File): string | null {
  if (file.size === 0) return 'That file is empty.';
  if (file.size > ATTACHMENT_MAX_BYTES) {
    return `Files are limited to ${ATTACHMENT_SIZE_LABEL}.`;
  }
  const mime = file.type.toLowerCase();
  const extension = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
  const allowedExtension = ['.txt', '.csv', '.zip', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif'];
  if (mime && mime !== 'application/octet-stream') {
    if (!(ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime)) {
      return `That file type is not supported. Attach ${attachmentTypeLabel()}.`;
    }
  } else if (!allowedExtension.includes(extension)) {
    return `That file type is not supported. Attach ${attachmentTypeLabel()}.`;
  }
  return null;
}

export async function uploadAttachmentFile(file: File): Promise<AttachmentDto> {
  const form = new FormData();
  form.append('file', file, file.name);
  const data = await apiFetch<{ attachment: AttachmentDto }>('/attachments', {
    method: 'POST',
    body: form,
  });
  return data.attachment;
}

export { ATTACHMENT_MAX_PER_MESSAGE };

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
