import { requireSession } from '@/lib/session';
import { CreateHubForm } from '@/components/hub/create-hub-form';

export const metadata = { title: 'Create a Hub' };
export const dynamic = 'force-dynamic';

export default async function NewHubPage() {
  await requireSession('/hubs/new');

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <div className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
        <h1 className="text-page font-semibold">Create a Hub</h1>
        <p className="mt-2 text-meta text-muted">
          Name it, add a description, and you are in. Hubs are private by default; make one
          public to list it in Search. You can change these settings later.
        </p>
        <div className="mt-6 rounded-md border border-line/35 bg-surface p-5">
          <CreateHubForm />
        </div>
      </div>
    </div>
  );
}
