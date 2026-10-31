import { getMe } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { CreateHubForm } from '@/components/hub/create-hub-form';

export const metadata = { title: 'Create a Hub' };
export const dynamic = 'force-dynamic';

export default async function NewHubPage() {
  const session = await requireSession('/hubs/new');
  const me = await getMe(getDb(), session.user.id);

  return (
    <div className="scroll-contained flex-1">
      <div className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
        <h1 className="text-page font-semibold">Create a Hub</h1>
        <p className="mt-2 text-meta text-muted">
          Name it, decide who can find it, and you are in. You can change these settings later.
        </p>
        <div className="mt-6 rounded-md border border-line/35 bg-surface p-5">
          <CreateHubForm emailVerified={me.emailVerified} />
        </div>
      </div>
    </div>
  );
}
