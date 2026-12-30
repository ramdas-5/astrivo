import { NextResponse } from 'next/server';
import { getAttachmentContent, attachmentKind } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function contentDisposition(kind: 'image' | 'file', filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  const type = kind === 'image' ? 'inline' : 'attachment';
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export const GET = defineProtectedRoute<{ attachmentId: string }>(
  async (_request, { user, params }) => {
    const content = await getAttachmentContent(db(), params.attachmentId, user.id);
    const kind = attachmentKind(content.mimeType);
    return new NextResponse(new Uint8Array(content.data), {
      status: 200,
      headers: {
        'content-type': content.mimeType,
        'content-length': String(content.data.length),
        'content-disposition': contentDisposition(kind, content.filename),
        'x-content-type-options': 'nosniff',
        'cross-origin-resource-policy': 'same-origin',
        'cache-control': 'private, no-store',
        'content-security-policy': "default-src 'none'; sandbox",
      },
    });
  },
);
