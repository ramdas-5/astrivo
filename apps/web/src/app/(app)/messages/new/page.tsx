import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireSession } from '@/lib/session';
import { CreateConversationForm } from './create-conversation-form';

export const metadata = {
  title: 'Start Conversation · Astrivo',
};

export default async function NewConversationPage() {
  await requireSession('/messages/new');

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center gap-3 border-b border-line/30 pb-4">
        <Link
          href="/messages"
          className="grid size-9 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
          aria-label="Back to inbox"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-page font-bold tracking-tight text-ink">New Conversation</h1>
          <p className="text-meta text-muted">
            Start a direct message with a member or invite multiple participants to a private group.
          </p>
        </div>
      </div>

      <CreateConversationForm />
    </div>
  );
}
