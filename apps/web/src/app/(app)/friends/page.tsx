import { getDb } from '@astrivo/database';
import { listConversations } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { FriendsView } from './friends-view';

export const dynamic = 'force-dynamic';

export default async function FriendsPage() {
  const session = await requireSession('/friends');
  const conversations = await listConversations(getDb(), session.user.id);

  // Extract unique direct members
  const contacts = new Map<string, { id: string; displayName: string; username: string; color: string }>();
  for (const conv of conversations) {
    for (const member of conv.members) {
      if (member.id !== session.user.id && !contacts.has(member.id)) {
        contacts.set(member.id, member);
      }
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Friends & Direct Contacts</h1>
        <p className="text-meta text-muted">
          People you communicate with across the universe. Quickly jump into conversations or view their profiles.
        </p>
      </div>

      <FriendsView initialContacts={[...contacts.values()]} />
    </div>
  );
}
