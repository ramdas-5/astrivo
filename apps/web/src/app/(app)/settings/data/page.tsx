import { DataPanel } from './data-panel';

export const metadata = {
  title: 'Your Data & Account Deletion · Astrivo',
};

export default function SettingsDataPage() {
  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Your Data & Privacy</h2>
        <p className="text-meta text-muted">
          Under our privacy-by-design policy, you have full sovereignty over your account data.
          Export your history or request complete account deletion.
        </p>
      </div>

      <DataPanel />
    </div>
  );
}
