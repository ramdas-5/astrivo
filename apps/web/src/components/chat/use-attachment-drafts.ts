'use client';

import { useCallback, useState } from 'react';
import type { AttachmentDto } from '@astrivo/contracts';
import {
  ATTACHMENT_MAX_PER_MESSAGE,
  uploadAttachmentFile,
  validateAttachmentFile,
} from '@/lib/attachments';

export function useAttachmentDrafts() {
  const [attachments, setAttachments] = useState<AttachmentDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      setError(null);

      const currentCount = attachments.length;
      if (currentCount >= ATTACHMENT_MAX_PER_MESSAGE) {
        setError(`You can attach up to ${ATTACHMENT_MAX_PER_MESSAGE} files to one message.`);
        return;
      }
      const room = ATTACHMENT_MAX_PER_MESSAGE - currentCount;
      const accepted = files.slice(0, room);
      if (files.length > room) {
        setError(`You can attach up to ${ATTACHMENT_MAX_PER_MESSAGE} files to one message.`);
      }

      for (const file of accepted) {
        const invalid = validateAttachmentFile(file);
        if (invalid) {
          setError(invalid);
          continue;
        }
        setUploading(true);
        try {
          const uploaded = await uploadAttachmentFile(file);
          setAttachments((current) =>
            current.length >= ATTACHMENT_MAX_PER_MESSAGE ? current : [...current, uploaded],
          );
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : 'The upload failed. Try again.');
        } finally {
          setUploading(false);
        }
      }
    },
    [attachments.length],
  );

  const remove = useCallback((id: string) => {
    setAttachments((current) => current.filter((attachment) => attachment.id !== id));
  }, []);

  const clear = useCallback(() => {
    setAttachments([]);
    setError(null);
  }, []);

  return { attachments, uploading, error, setError, addFiles, remove, clear };
}
