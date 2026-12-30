'use client';

import { FileText, Paperclip, X } from 'lucide-react';
import type { AttachmentDto } from '@astrivo/contracts';
import { formatBytes } from '@/lib/attachments';
import { cn } from '@/lib/utils';

export function MessageAttachments({ attachments }: { attachments?: AttachmentDto[] }) {
  if (!attachments || attachments.length === 0) return null;
  const images = attachments.filter((attachment) => attachment.kind === 'image');
  const files = attachments.filter((attachment) => attachment.kind !== 'image');

  return (
    <div className="mt-2 flex flex-col gap-2">
      {images.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {images.map((attachment) => (
            <li key={attachment.id}>
              <a
                href={attachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block overflow-hidden rounded-sm border border-line/40 bg-canvas transition-colors hover:border-accent/50 focus-visible:border-focus"
                aria-label={`Open image ${attachment.filename}`}
              >
                <img
                  src={attachment.url}
                  alt={attachment.filename}
                  loading="lazy"
                  className="max-h-64 max-w-full object-contain sm:max-w-sm"
                />
              </a>
              <p className="mt-1 max-w-[16rem] truncate text-caption text-muted">
                {attachment.filename} · {formatBytes(attachment.size)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {files.map((attachment) => (
            <li key={attachment.id}>
              <a
                href={attachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-2 rounded-sm border border-line/40 bg-surface px-2.5 py-1.5 text-caption text-ink-secondary transition-colors hover:border-accent/40 hover:text-ink"
              >
                <FileText className="size-4 shrink-0 text-accent" aria-hidden="true" />
                <span className="max-w-[14rem] truncate font-medium text-ink">
                  {attachment.filename}
                </span>
                <span className="shrink-0 text-muted">{formatBytes(attachment.size)}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function DraftAttachments({
  attachments,
  onRemove,
  disabled,
}: {
  attachments: AttachmentDto[];
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  if (attachments.length === 0) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-2" aria-label="Attachments ready to send">
      {attachments.map((attachment) => (
        <li
          key={attachment.id}
          className="flex max-w-full items-center gap-2 rounded-sm border border-accent/30 bg-accent/10 px-2 py-1 text-caption text-ink"
        >
          {attachment.kind === 'image' ? (
            <img
              src={attachment.url}
              alt=""
              className="size-8 rounded-xs border border-line/30 object-cover"
            />
          ) : (
            <Paperclip className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
          )}
          <span className="max-w-[12rem] truncate">{attachment.filename}</span>
          <span className="shrink-0 text-muted">{formatBytes(attachment.size)}</span>
          <button
            type="button"
            onClick={() => onRemove(attachment.id)}
            disabled={disabled}
            aria-label={`Remove ${attachment.filename}`}
            className={cn(
              'grid size-6 place-items-center rounded-xs text-muted hover:bg-surface hover:text-ink disabled:opacity-50',
            )}
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
